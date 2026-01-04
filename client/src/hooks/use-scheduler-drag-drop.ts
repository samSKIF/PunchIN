import { useState, useMemo, useCallback } from "react";
import { DragStartEvent, DragEndEvent, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { useToast } from "@/hooks/use-toast";
import { toMinutes, getEmployeeScheduledHours, isEmployeeAvailableOnDate } from "@/components/scheduler/scheduler-utils";
import { DAYS_OF_WEEK, type ScheduleWithRelations, type DragData, type DropData, type ShiftDragData, type AvailabilityData, type EmployeeWithSkills } from "@/components/scheduler/types";
import type { User } from "@shared/schema";

interface UseSchedulerDragDropParams {
  employees: User[] | undefined;
  employeesWithSkills: EmployeeWithSkills[] | undefined;
  schedules: ScheduleWithRelations[] | undefined;
  availabilityData: AvailabilityData | undefined;
  tenantSettings: { defaultWeeklyHoursLimit: number } | undefined;
  reassignShiftMutation: { mutate: (data: { shiftId: string; userId: string | null }) => void };
  createShiftMutation: { mutate: (data: { locationId: string; date: Date; userId: string; skillRoleId: string; startTime: string; endTime: string }) => void };
  selectedLocationId: string;
}

/**
 * Hook that manages drag-and-drop state and handlers for the scheduler.
 */
export function useSchedulerDragDrop({
  employees,
  employeesWithSkills,
  schedules,
  availabilityData,
  tenantSettings,
  reassignShiftMutation,
  createShiftMutation,
  selectedLocationId,
}: UseSchedulerDragDropParams) {
  const { toast } = useToast();
  const [activeDragData, setActiveDragData] = useState<DragData | null>(null);
  const [activeShiftDragData, setActiveShiftDragData] = useState<ShiftDragData | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const eligibleEmployeeIds = useMemo(() => {
    if (!activeShiftDragData || !employees) return new Set<string>();
    
    const eligible = new Set<string>();
    const shiftSkillRoleId = activeShiftDragData.skillRoleId;
    const shift = activeShiftDragData.shift;
    const shiftStartDate = new Date(shift.startTime);
    const shiftEndDate = new Date(shift.endTime);
    const currentShiftId = activeShiftDragData.shiftId;
    
    const skillsMap = new Map<string, string[]>();
    if (employeesWithSkills) {
      for (const emp of employeesWithSkills) {
        skillsMap.set(emp.id, emp.skillRoleIds || []);
      }
    }
    
    const shiftStartMinutes = shiftStartDate.getHours() * 60 + shiftStartDate.getMinutes();
    let shiftEndMinutes = shiftEndDate.getHours() * 60 + shiftEndDate.getMinutes();
    if (shiftEndDate.getDate() !== shiftStartDate.getDate()) shiftEndMinutes += 24 * 60;
    
    const dayIndex = shiftStartDate.getDay();
    const prevDayIndex = (dayIndex + 6) % 7;
    const dayName = DAYS_OF_WEEK[(dayIndex + 6) % 7];
    const prevDayName = DAYS_OF_WEEK[(prevDayIndex + 6) % 7];
    
    const shiftDurationHours = (shiftEndDate.getTime() - shiftStartDate.getTime()) / (1000 * 60 * 60);
    const companyWeeklyLimit = tenantSettings?.defaultWeeklyHoursLimit || 40;
    
    const fitsInWindow = (
      avail: { isAvailable: boolean; startTime: string | null; endTime: string | null } | undefined,
      isFromPrevDay: boolean
    ): boolean => {
      if (!avail || !avail.isAvailable) return false;
      if (!avail.startTime || !avail.endTime) return true;
      let availStart = toMinutes(avail.startTime);
      let availEnd = toMinutes(avail.endTime);
      const overnight = availEnd <= availStart;
      if (overnight) availEnd += 24 * 60;
      if (isFromPrevDay && overnight) { availStart = 0; availEnd = toMinutes(avail.endTime); }
      return shiftStartMinutes >= availStart && shiftEndMinutes <= availEnd;
    };
    
    for (const emp of employees) {
      const empSkills = skillsMap.get(emp.id) || [];
      if (shiftSkillRoleId && !empSkills.includes(shiftSkillRoleId)) continue;
      const weeklyLimit = emp.useCompanyWeeklyLimit ? companyWeeklyLimit : (emp.maxWeeklyHours || 40);
      const currentHours = getEmployeeScheduledHours(schedules, emp.id, currentShiftId);
      if (currentHours + shiftDurationHours > weeklyLimit) continue;
      if (!availabilityData?.employeeAvailability) { eligible.add(emp.id); continue; }
      const availability = availabilityData.employeeAvailability[emp.id];
      if (!availability || availability.length === 0) { eligible.add(emp.id); continue; }
      const dayAvail = availability.find(a => a.dayOfWeek === dayName);
      const prevDayAvail = availability.find(a => a.dayOfWeek === prevDayName);
      if (fitsInWindow(dayAvail, false)) { eligible.add(emp.id); continue; }
      if (shiftStartMinutes < 12 * 60 && fitsInWindow(prevDayAvail, true)) { eligible.add(emp.id); continue; }
    }
    return eligible;
  }, [activeShiftDragData, employees, employeesWithSkills, availabilityData, schedules, tenantSettings]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const data = event.active.data.current;
    if (data?.type === "shift") {
      setActiveShiftDragData(data as ShiftDragData);
      setActiveDragData(null);
    } else if (data?.employeeId) {
      setActiveDragData(data as DragData);
      setActiveShiftDragData(null);
    }
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { over } = event;
    const wasShiftDrag = !!activeShiftDragData;
    const currentShiftDrag = activeShiftDragData;
    const currentEmployeeDrag = activeDragData;
    
    setActiveDragData(null);
    setActiveShiftDragData(null);
    
    if (!over) return;
    
    const dropData = over.data.current as DropData | undefined;
    if (!dropData) return;
    
    if (wasShiftDrag && currentShiftDrag) {
      handleShiftDrop(currentShiftDrag, dropData);
    } else if (currentEmployeeDrag) {
      handleEmployeeDrop(currentEmployeeDrag, dropData);
    }
  }, [activeShiftDragData, activeDragData, eligibleEmployeeIds, employees, employeesWithSkills, tenantSettings, schedules, availabilityData, selectedLocationId, reassignShiftMutation, createShiftMutation, toast]);

  const handleShiftDrop = (shiftDrag: ShiftDragData, dropData: DropData) => {
    const targetUserId = dropData.userId;
    
    if (targetUserId === shiftDrag.shift.userId) return;
    
    if (targetUserId && !eligibleEmployeeIds.has(targetUserId)) {
      const hasSkill = employeesWithSkills?.find(e => e.id === targetUserId)?.skillRoleIds.includes(shiftDrag.skillRoleId || "");
      const targetEmp = employees?.find(e => e.id === targetUserId);
      
      if (shiftDrag.skillRoleId && !hasSkill) {
        toast({ title: "Missing skill", description: "This employee does not have the required skill for this shift.", variant: "destructive" });
      } else if (targetEmp) {
        const companyLimit = tenantSettings?.defaultWeeklyHoursLimit || 40;
        const weeklyLimit = targetEmp.useCompanyWeeklyLimit ? companyLimit : (targetEmp.maxWeeklyHours || 40);
        const currentHours = getEmployeeScheduledHours(schedules, targetUserId, shiftDrag.shiftId);
        const shiftHours = (new Date(shiftDrag.shift.endTime).getTime() - new Date(shiftDrag.shift.startTime).getTime()) / (1000 * 60 * 60);
        
        if (currentHours + shiftHours > weeklyLimit) {
          toast({ title: "Weekly hours exceeded", description: `This shift would exceed the employee's ${weeklyLimit}h weekly limit.`, variant: "destructive" });
        } else {
          toast({ title: "Employee unavailable", description: "This employee is not available during this shift time.", variant: "destructive" });
        }
      }
      return;
    }
    
    reassignShiftMutation.mutate({ shiftId: shiftDrag.shiftId, userId: targetUserId });
  };

  const handleEmployeeDrop = (dragData: DragData, dropData: DropData) => {
    
    const isAvailable = isEmployeeAvailableOnDate(availabilityData, dragData.employeeId, dropData.date);
    if (!isAvailable) {
      toast({ title: "Employee unavailable", description: "This employee is not available on the selected date.", variant: "destructive" });
      return;
    }
    
    createShiftMutation.mutate({
      locationId: selectedLocationId,
      date: dropData.date,
      userId: dragData.employeeId,
      skillRoleId: dragData.skillRoleId || "__none__",
      startTime: "09:00",
      endTime: "17:00",
    });
  };

  return {
    sensors,
    activeDragData,
    activeShiftDragData,
    eligibleEmployeeIds,
    handleDragStart,
    handleDragEnd,
  };
}
