import { useState, useMemo } from "react";
import { startOfWeek, endOfWeek, addWeeks, subWeeks, format, addDays } from "date-fns";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin-layout";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { DndContext, closestCenter } from "@dnd-kit/core";
import { ShiftModal } from "@/components/scheduler/shift-modal";
import { SchedulerHeader } from "@/components/scheduler/scheduler-header";
import { EmployeeSidebar } from "@/components/scheduler/employee-sidebar";
import { EmployeeScheduleGrid } from "@/components/scheduler/employee-schedule-grid";
import { SkillScheduleGrid } from "@/components/scheduler/skill-schedule-grid";
import { SchedulerDragOverlay } from "@/components/scheduler/scheduler-drag-overlay";
import { useSchedulerData } from "@/hooks/use-scheduler-data";
import { useSchedulerMutations } from "@/hooks/use-scheduler-mutations";
import { useSchedulerDragDrop } from "@/hooks/use-scheduler-drag-drop";
import { 
  type ScheduleWithRelations, 
  type DragData, type DropData, type ViewMode
} from "@/components/scheduler/types";
import {
  groupEmployeesBySkillRole, shiftFormSchema, getEmployeeScheduledHours,
  filterSkillRolesForEmployee, getAvailableEmployeesForModal, type ShiftFormData
} from "@/components/scheduler/scheduler-utils";

export default function SchedulerPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedLocationId, setSelectedLocationId] = useState<string>("");
  const [currentWeekStart, setCurrentWeekStart] = useState(() => 
    startOfWeek(new Date(), { weekStartsOn: 1 })
  );
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<ScheduleWithRelations | null>(null);
  const [selectedCell, setSelectedCell] = useState<{ date: Date; userId: string | null; skillRoleId?: string | null } | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("employee");
  const [shiftTimeMode, setShiftTimeMode] = useState<"template" | "custom">("template");

  const weekEnd = useMemo(() => endOfWeek(currentWeekStart, { weekStartsOn: 1 }), [currentWeekStart]);

  const {
    locations, locationsLoading, employees, employeesWithSkills,
    skillRoles, schedules, schedulesLoading, availabilityData,
    unpublishedCount, shiftTemplates, tenantSettings
  } = useSchedulerData({ selectedLocationId, currentWeekStart });


  const form = useForm<ShiftFormData>({
    resolver: zodResolver(shiftFormSchema),
    defaultValues: {
      userId: "__unassigned__",
      startTime: "09:00",
      endTime: "17:00",
      skillRoleId: "__none__",
      notes: "",
    },
  });

  const watchedStartTime = useWatch({ control: form.control, name: "startTime" });
  const watchedEndTime = useWatch({ control: form.control, name: "endTime" });
  const watchedUserId = useWatch({ control: form.control, name: "userId" });

  const filteredSkillRolesForModal = useMemo(() => 
    filterSkillRolesForEmployee(skillRoles, employeesWithSkills, watchedUserId),
    [watchedUserId, employeesWithSkills, skillRoles]
  );

  const {
    createShiftMutation,
    updateShiftMutation,
    deleteShiftMutation,
    publishMutation,
    reassignShiftMutation,
  } = useSchedulerMutations({
    form,
    selectedLocationId,
    currentWeekStart,
    weekEnd,
    setIsShiftModalOpen,
    setEditingShift: () => setEditingShift(null),
    setSelectedCell: () => setSelectedCell(null),
  });

  const employeesBySkillRole = useMemo(() => 
    groupEmployeesBySkillRole(employeesWithSkills, skillRoles),
    [employeesWithSkills, skillRoles]
  );

  const openShiftModal = (date: Date, userId: string | null, skillRoleId?: string | null, startTime = "09:00", endTime = "17:00") => {
    setSelectedCell({ date, userId, skillRoleId });
    setEditingShift(null);
    form.reset({ userId: userId || "__unassigned__", startTime, endTime, skillRoleId: skillRoleId || "__none__", notes: "" });
    setIsShiftModalOpen(true);
  };

  const { sensors, activeDragData, activeShiftDragData, eligibleEmployeeIds, handleDragStart, handleDragEnd } = useSchedulerDragDrop({
    employees, employeesWithSkills, schedules, availabilityData, tenantSettings, reassignShiftMutation,
    createShiftMutation: {
      mutate: (data: { locationId: string; date: Date; userId: string; skillRoleId: string; startTime: string; endTime: string }) => {
        openShiftModal(data.date, data.userId, data.skillRoleId !== "__none__" ? data.skillRoleId : null, data.startTime, data.endTime);
      },
    },
    selectedLocationId,
  });

  const availableEmployeesForModal = useMemo(() => {
    const targetDate = selectedCell?.date || (editingShift ? new Date(editingShift.startTime) : null);
    return getAvailableEmployeesForModal({
      employees, employeesWithSkills, availabilityData, targetDate,
      startTime: watchedStartTime || "09:00", endTime: watchedEndTime || "17:00",
      skillRoleFilter: selectedCell?.skillRoleId, currentAssigneeId: editingShift?.userId
    });
  }, [employees, selectedCell, editingShift, availabilityData, watchedStartTime, watchedEndTime, employeesWithSkills]);

  const getScheduledHours = (userId: string): number => 
    getEmployeeScheduledHours(schedules, userId);

  const handleCellClick = (date: Date, userId: string | null, skillRoleId?: string | null) => 
    openShiftModal(date, userId, skillRoleId);

  const handleShiftClick = (shift: ScheduleWithRelations, e: React.MouseEvent) => {
    e.stopPropagation(); setEditingShift(shift); setSelectedCell(null);
    form.reset({
      userId: shift.userId || "__unassigned__", startTime: format(new Date(shift.startTime), "HH:mm"),
      endTime: format(new Date(shift.endTime), "HH:mm"), skillRoleId: shift.skillRoleId || "__none__", notes: shift.notes || ""
    });
    setIsShiftModalOpen(true);
  };

  const onSubmit = (data: ShiftFormData) => {
    if (editingShift) updateShiftMutation.mutate({ id: editingShift.id, data, shiftDate: new Date(editingShift.startTime) });
    else if (selectedCell) createShiftMutation.mutate({ ...data, locationId: selectedLocationId, date: selectedCell.date });
  };

  if (!selectedLocationId && locations && locations.length > 0) {
    setSelectedLocationId(locations[0].id);
  }

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));
  }, [currentWeekStart]);

  if (locationsLoading) return (
    <AdminLayout pageTitle="Schedule"><div className="flex items-center justify-center h-[50vh]"><LoadingSpinner /></div></AdminLayout>
  );

  if (!locations || locations.length === 0) return (
    <AdminLayout pageTitle="Schedule"><div className="max-w-7xl mx-auto p-6"><Card><CardContent className="py-12 text-center text-muted-foreground">No locations configured. Please add a location first.</CardContent></Card></div></AdminLayout>
  );

  return (
    <AdminLayout pageTitle="Schedule">
      
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="max-w-full mx-auto p-4">
          <SchedulerHeader
            locations={locations}
            selectedLocationId={selectedLocationId}
            onLocationChange={setSelectedLocationId}
            currentWeekStart={currentWeekStart}
            weekEnd={weekEnd}
            onPrevWeek={() => setCurrentWeekStart(w => subWeeks(w, 1))}
            onNextWeek={() => setCurrentWeekStart(w => addWeeks(w, 1))}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            unpublishedCount={unpublishedCount?.count || 0}
            onPublish={() => publishMutation.mutate()}
            isPublishing={publishMutation.isPending}
          />

          <div className="flex gap-4">
            <EmployeeSidebar
              skillRoles={skillRoles}
              employeesBySkillRole={employeesBySkillRole}
            />

            <Card className="flex-1 overflow-hidden">
              <ScrollArea className="h-[calc(100vh-200px)]">
                <div className="min-w-[900px]">
                  {viewMode === "employee" ? (
                    <EmployeeScheduleGrid
                      weekDays={weekDays}
                      employees={employees}
                      schedules={schedules}
                      availabilityData={availabilityData}
                      tenantSettings={tenantSettings}
                      activeDragData={activeDragData}
                      activeShiftDragData={activeShiftDragData}
                      eligibleEmployeeIds={eligibleEmployeeIds}
                      getScheduledHours={getScheduledHours}
                      onCellClick={handleCellClick}
                      onShiftClick={handleShiftClick}
                    />
                  ) : (
                    <SkillScheduleGrid
                      weekDays={weekDays}
                      skillRoles={skillRoles}
                      schedules={schedules}
                      availabilityData={availabilityData}
                      onCellClick={handleCellClick}
                      onShiftClick={handleShiftClick}
                    />
                  )}
                </div>
              </ScrollArea>
            </Card>
        </div>
      </div>

      <ShiftModal
        isOpen={isShiftModalOpen}
        onOpenChange={setIsShiftModalOpen}
        form={form}
        editingShift={editingShift}
        selectedCell={selectedCell}
        availableEmployees={availableEmployeesForModal}
        filteredSkillRoles={filteredSkillRolesForModal}
        shiftTemplates={shiftTemplates}
        shiftTimeMode={shiftTimeMode}
        setShiftTimeMode={setShiftTimeMode}
        availabilityData={availabilityData}
        onSubmit={onSubmit}
        onDelete={() => editingShift && deleteShiftMutation.mutate(editingShift.id)}
        isCreating={createShiftMutation.isPending}
        isUpdating={updateShiftMutation.isPending}
        isDeleting={deleteShiftMutation.isPending}
      />

      <SchedulerDragOverlay activeDragData={activeDragData} activeShiftDragData={activeShiftDragData} />
      </DndContext>
    </AdminLayout>
  );
}
