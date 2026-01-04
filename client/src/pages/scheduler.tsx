import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { startOfWeek, endOfWeek, addWeeks, subWeeks, format, isSameDay, getDay, addDays } from "date-fns";
import { ChevronLeft, ChevronRight, Send, Plus, Clock, Users, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin-layout";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { User, Location, SkillRole, ShiftTemplate } from "@shared/schema";
import { DndContext, DragOverlay, useDraggable, useDroppable, DragStartEvent, DragEndEvent, PointerSensor, useSensor, useSensors, closestCenter } from "@dnd-kit/core";
import { ShiftCard } from "@/components/scheduler/shift-card";
import { DraggableShift } from "@/components/scheduler/draggable-shift";
import { 
  DAYS_OF_WEEK, DAY_LABELS, getDayOfWeekIndex,
  type ScheduleWithRelations, type AvailabilityData, type EmployeeWithSkills, 
  type DragData, type DropData, type ViewMode, type ShiftDragData 
} from "@/components/scheduler/types";

const shiftSchema = z.object({
  userId: z.string().optional(),
  startTime: z.string().min(1, "Start time is required"),
  endTime: z.string().min(1, "End time is required"),
  skillRoleId: z.string().optional(),
  notes: z.string().optional(),
});

type ShiftFormData = z.infer<typeof shiftSchema>;

function formatTime12h(time24: string): string {
  const [hours, minutes] = time24.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${minutes.toString().padStart(2, "0")} ${period}`;
}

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
  const [activeDragData, setActiveDragData] = useState<DragData | null>(null);
  const [activeShiftDragData, setActiveShiftDragData] = useState<ShiftDragData | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("employee");

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  const weekEnd = useMemo(() => endOfWeek(currentWeekStart, { weekStartsOn: 1 }), [currentWeekStart]);

  const { data: locations, isLoading: locationsLoading } = useQuery<Location[]>({
    queryKey: ["/api/locations"],
  });

  const { data: employees } = useQuery<User[]>({
    queryKey: ["/api/scheduler/employees"],
    enabled: !!selectedLocationId,
  });

  const { data: employeesWithSkills } = useQuery<EmployeeWithSkills[]>({
    queryKey: ["/api/scheduler/employees-with-skills", selectedLocationId],
    queryFn: async () => {
      if (!selectedLocationId) return [];
      const res = await fetch(`/api/scheduler/employees-with-skills?locationId=${selectedLocationId}`);
      if (!res.ok) throw new Error("Failed to fetch employees with skills");
      return res.json();
    },
    enabled: !!selectedLocationId,
  });

  const { data: skillRoles } = useQuery<SkillRole[]>({
    queryKey: ["/api/skill-roles"],
  });

  const { data: schedules, isLoading: schedulesLoading } = useQuery<ScheduleWithRelations[]>({
    queryKey: ["/api/scheduler", selectedLocationId, currentWeekStart.toISOString()],
    queryFn: async () => {
      if (!selectedLocationId) return [];
      const res = await fetch(
        `/api/scheduler/${selectedLocationId}?startDate=${currentWeekStart.toISOString()}&endDate=${addDays(weekEnd, 1).toISOString()}`
      );
      if (!res.ok) throw new Error("Failed to fetch schedules");
      return res.json();
    },
    enabled: !!selectedLocationId,
  });

  const { data: availabilityData } = useQuery<AvailabilityData>({
    queryKey: ["/api/scheduler", selectedLocationId, "availability-data"],
    queryFn: async () => {
      if (!selectedLocationId) return { operatingHours: [], employeeAvailability: {} };
      const res = await fetch(`/api/scheduler/${selectedLocationId}/availability-data`);
      if (!res.ok) throw new Error("Failed to fetch availability");
      return res.json();
    },
    enabled: !!selectedLocationId,
  });

  const { data: unpublishedCount } = useQuery<{ count: number }>({
    queryKey: ["/api/scheduler", selectedLocationId, "unpublished-count", currentWeekStart.toISOString()],
    queryFn: async () => {
      if (!selectedLocationId) return { count: 0 };
      const res = await fetch(
        `/api/scheduler/${selectedLocationId}/unpublished-count?startDate=${currentWeekStart.toISOString()}&endDate=${addDays(weekEnd, 1).toISOString()}`
      );
      if (!res.ok) throw new Error("Failed to count");
      return res.json();
    },
    enabled: !!selectedLocationId,
  });

  const { data: shiftTemplates } = useQuery<ShiftTemplate[]>({
    queryKey: ["/api/shift-templates"],
  });

  const [shiftTimeMode, setShiftTimeMode] = useState<"template" | "custom">("template");

  const { data: tenantSettings } = useQuery<{ defaultWeeklyHoursLimit: number }>({
    queryKey: ["/api/tenant/settings"],
  });

  const form = useForm<ShiftFormData>({
    resolver: zodResolver(shiftSchema),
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

  const filteredSkillRolesForModal = useMemo(() => {
    if (!watchedUserId || watchedUserId === "__unassigned__") {
      return skillRoles || [];
    }
    const selectedEmployee = employeesWithSkills?.find(e => e.id === watchedUserId);
    if (!selectedEmployee || !selectedEmployee.skillRoleIds || selectedEmployee.skillRoleIds.length === 0) {
      return skillRoles || [];
    }
    return (skillRoles || []).filter(role => selectedEmployee.skillRoleIds.includes(role.id));
  }, [watchedUserId, employeesWithSkills, skillRoles]);

  const createShiftMutation = useMutation({
    mutationFn: async (data: ShiftFormData & { locationId: string; date: Date }) => {
      const startDateTime = new Date(data.date);
      const [startHours, startMinutes] = data.startTime.split(":").map(Number);
      startDateTime.setHours(startHours, startMinutes, 0, 0);

      const endDateTime = new Date(data.date);
      const [endHours, endMinutes] = data.endTime.split(":").map(Number);
      endDateTime.setHours(endHours, endMinutes, 0, 0);

      if (endDateTime <= startDateTime) {
        endDateTime.setDate(endDateTime.getDate() + 1);
      }

      const res = await apiRequest("POST", "/api/scheduler/shifts", {
        locationId: data.locationId,
        userId: data.userId === "__unassigned__" ? null : (data.userId || null),
        startTime: startDateTime.toISOString(),
        endTime: endDateTime.toISOString(),
        skillRoleId: data.skillRoleId === "__none__" ? null : (data.skillRoleId || null),
        notes: data.notes || null,
        timezoneOffset: new Date().getTimezoneOffset(),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduler"] });
      setIsShiftModalOpen(false);
      setSelectedCell(null);
      form.reset();
      toast({ title: "Shift created", description: "The shift has been added to the schedule." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create shift.", variant: "destructive" });
    },
  });

  const updateShiftMutation = useMutation({
    mutationFn: async ({ id, data, shiftDate }: { id: string; data: Partial<ShiftFormData>; shiftDate: Date }) => {
      const updatePayload: any = { ...data };

      if (data.startTime) {
        const startDateTime = new Date(shiftDate);
        const [startHours, startMinutes] = data.startTime.split(":").map(Number);
        startDateTime.setHours(startHours, startMinutes, 0, 0);
        updatePayload.startTime = startDateTime.toISOString();
      }

      if (data.endTime) {
        const endDateTime = new Date(shiftDate);
        const [endHours, endMinutes] = data.endTime.split(":").map(Number);
        endDateTime.setHours(endHours, endMinutes, 0, 0);

        if (data.startTime) {
          const [startHours] = data.startTime.split(":").map(Number);
          if (endHours < startHours) {
            endDateTime.setDate(endDateTime.getDate() + 1);
          }
        }
        updatePayload.endTime = endDateTime.toISOString();
      }

      if (data.userId !== undefined) {
        updatePayload.userId = data.userId === "__unassigned__" ? null : (data.userId || null);
      }
      if (data.skillRoleId !== undefined) {
        updatePayload.skillRoleId = data.skillRoleId === "__none__" ? null : (data.skillRoleId || null);
      }
      
      updatePayload.timezoneOffset = new Date().getTimezoneOffset();

      const res = await apiRequest("PATCH", `/api/scheduler/shifts/${id}`, updatePayload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduler"] });
      setIsShiftModalOpen(false);
      setEditingShift(null);
      form.reset();
      toast({ title: "Shift updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update shift.", variant: "destructive" });
    },
  });

  const deleteShiftMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/scheduler/shifts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduler"] });
      setIsShiftModalOpen(false);
      setEditingShift(null);
      toast({ title: "Shift deleted" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete shift.", variant: "destructive" });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/scheduler/${selectedLocationId}/publish`, {
        startDate: currentWeekStart.toISOString(),
        endDate: addDays(weekEnd, 1).toISOString(),
      });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduler"] });
      toast({ title: "Published", description: `${data.published} shift(s) published.` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to publish schedules.", variant: "destructive" });
    },
  });

  const reassignShiftMutation = useMutation({
    mutationFn: async ({ shiftId, userId }: { shiftId: string; userId: string | null }) => {
      const res = await apiRequest("PATCH", `/api/scheduler/shifts/${shiftId}`, {
        userId: userId,
        timezoneOffset: new Date().getTimezoneOffset(),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduler"] });
      toast({ title: "Shift reassigned" });
    },
    onError: (error: any) => {
      const message = error?.message || "Failed to reassign shift";
      toast({ title: "Cannot reassign shift", description: message, variant: "destructive" });
    },
  });


  const getSchedulesForCell = (userId: string | null, date: Date): ScheduleWithRelations[] => {
    if (!schedules) return [];
    return schedules.filter(s => {
      const scheduleDate = new Date(s.startTime);
      const matchesUser = userId === null ? s.userId === null : s.userId === userId;
      return matchesUser && isSameDay(scheduleDate, date);
    });
  };

  const getSchedulesForSkillCell = (skillRoleId: string | null, date: Date): ScheduleWithRelations[] => {
    if (!schedules) return [];
    return schedules.filter(s => {
      const scheduleDate = new Date(s.startTime);
      const matchesSkill = skillRoleId === null ? s.skillRoleId === null : s.skillRoleId === skillRoleId;
      return matchesSkill && isSameDay(scheduleDate, date);
    });
  };

  const isLocationClosed = (dayIndex: number): boolean => {
    if (!availabilityData?.operatingHours) return false;
    const dayName = DAYS_OF_WEEK[dayIndex];
    const hours = availabilityData.operatingHours.find(h => h.dayOfWeek === dayName);
    return hours ? !hours.isOpen : false;
  };

  const isDateInPast = (date: Date): boolean => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const checkDate = new Date(date);
    checkDate.setHours(0, 0, 0, 0);
    return checkDate < today;
  };

  const isEmployeeUnavailable = (userId: string, dayIndex: number): boolean => {
    if (!availabilityData?.employeeAvailability) return false;
    const availability = availabilityData.employeeAvailability[userId];
    if (!availability || availability.length === 0) return false;
    const dayName = DAYS_OF_WEEK[dayIndex];
    const dayAvail = availability.find(a => a.dayOfWeek === dayName);
    return dayAvail ? !dayAvail.isAvailable : false;
  };

  const isEmployeeAvailableForShift = (
    userId: string, 
    date: Date, 
    shiftStartTime: string, 
    shiftEndTime: string
  ): boolean => {
    if (!availabilityData?.employeeAvailability) return true;
    const availability = availabilityData.employeeAvailability[userId];
    if (!availability || availability.length === 0) return true;
    
    const dayIndex = (getDay(date) + 6) % 7;
    const dayName = DAYS_OF_WEEK[dayIndex];
    const dayAvail = availability.find(a => a.dayOfWeek === dayName);
    
    if (!dayAvail || !dayAvail.isAvailable) return false;
    if (!dayAvail.startTime || !dayAvail.endTime) return true;
    
    const toMinutes = (time: string) => {
      const [h, m] = time.split(":").map(Number);
      return h * 60 + m;
    };
    
    const availStart = toMinutes(dayAvail.startTime);
    const availEnd = toMinutes(dayAvail.endTime);
    const shiftStart = toMinutes(shiftStartTime);
    const shiftEnd = toMinutes(shiftEndTime);
    
    const availIsOvernight = availEnd < availStart;
    const shiftIsOvernight = shiftEnd < shiftStart;
    
    if (!availIsOvernight && !shiftIsOvernight) {
      return shiftStart >= availStart && shiftEnd <= availEnd;
    }
    
    if (availIsOvernight && !shiftIsOvernight) {
      return shiftStart >= availStart || shiftEnd <= availEnd;
    }
    
    if (availIsOvernight && shiftIsOvernight) {
      return shiftStart >= availStart && shiftEnd <= availEnd;
    }
    
    return false;
  };

  const isEmployeeAvailableOnDate = (userId: string, date: Date): boolean => {
    if (!availabilityData?.employeeAvailability) return true;
    const availability = availabilityData.employeeAvailability[userId];
    if (!availability || availability.length === 0) return true;
    const dayIndex = (getDay(date) + 6) % 7;
    const dayName = DAYS_OF_WEEK[dayIndex];
    const dayAvail = availability.find(a => a.dayOfWeek === dayName);
    return dayAvail ? dayAvail.isAvailable : true;
  };

  const employeesBySkillRole = useMemo(() => {
    if (!employeesWithSkills || !skillRoles) return new Map<string, EmployeeWithSkills[]>();
    
    const grouped = new Map<string, EmployeeWithSkills[]>();
    grouped.set("unassigned", []);
    
    for (const role of skillRoles) {
      grouped.set(role.id, []);
    }
    
    for (const emp of employeesWithSkills) {
      if (emp.skillRoleIds.length === 0) {
        const unassigned = grouped.get("unassigned") || [];
        unassigned.push(emp);
        grouped.set("unassigned", unassigned);
      } else {
        for (const roleId of emp.skillRoleIds) {
          const roleEmployees = grouped.get(roleId) || [];
          roleEmployees.push(emp);
          grouped.set(roleId, roleEmployees);
        }
      }
    }
    
    return grouped;
  }, [employeesWithSkills, skillRoles]);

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
    
    const toMinutes = (time: string) => {
      const [h, m] = time.split(":").map(Number);
      return h * 60 + m;
    };
    
    const shiftStartMinutes = shiftStartDate.getHours() * 60 + shiftStartDate.getMinutes();
    let shiftEndMinutes = shiftEndDate.getHours() * 60 + shiftEndDate.getMinutes();
    
    const shiftSpansMidnight = shiftEndDate.getDate() !== shiftStartDate.getDate();
    if (shiftSpansMidnight) {
      shiftEndMinutes += 24 * 60;
    }
    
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
      
      let availStartMinutes = toMinutes(avail.startTime);
      let availEndMinutes = toMinutes(avail.endTime);
      
      const availSpansOvernight = availEndMinutes <= availStartMinutes;
      if (availSpansOvernight) {
        availEndMinutes += 24 * 60;
      }
      
      if (isFromPrevDay && availSpansOvernight) {
        availStartMinutes = 0;
        availEndMinutes = toMinutes(avail.endTime);
      }
      
      return shiftStartMinutes >= availStartMinutes && shiftEndMinutes <= availEndMinutes;
    };

    const getEmployeeScheduledHours = (userId: string): number => {
      if (!schedules) return 0;
      return schedules
        .filter(s => s.userId === userId && s.id !== currentShiftId)
        .reduce((sum, s) => {
          const start = new Date(s.startTime);
          const end = new Date(s.endTime);
          return sum + (end.getTime() - start.getTime()) / (1000 * 60 * 60);
        }, 0);
    };
    
    for (const emp of employees) {
      const empSkills = skillsMap.get(emp.id) || [];
      
      if (shiftSkillRoleId) {
        if (!empSkills.includes(shiftSkillRoleId)) {
          continue;
        }
      }

      const weeklyLimit = emp.useCompanyWeeklyLimit ? companyWeeklyLimit : (emp.maxWeeklyHours || 40);
      const currentHours = getEmployeeScheduledHours(emp.id);
      if (currentHours + shiftDurationHours > weeklyLimit) {
        continue;
      }
      
      if (!availabilityData?.employeeAvailability) {
        eligible.add(emp.id);
        continue;
      }
      
      const availability = availabilityData.employeeAvailability[emp.id];
      if (!availability || availability.length === 0) {
        eligible.add(emp.id);
        continue;
      }
      
      const dayAvail = availability.find(a => a.dayOfWeek === dayName);
      const prevDayAvail = availability.find(a => a.dayOfWeek === prevDayName);
      
      if (fitsInWindow(dayAvail, false)) {
        eligible.add(emp.id);
        continue;
      }
      
      if (shiftStartMinutes < 12 * 60 && fitsInWindow(prevDayAvail, true)) {
        eligible.add(emp.id);
        continue;
      }
    }
    
    return eligible;
  }, [activeShiftDragData, employees, employeesWithSkills, availabilityData, schedules, tenantSettings]);

  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current;
    if (data?.type === "shift") {
      setActiveShiftDragData(data as ShiftDragData);
      setActiveDragData(null);
    } else if (data?.employeeId) {
      setActiveDragData(data as DragData);
      setActiveShiftDragData(null);
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    const wasShiftDrag = !!activeShiftDragData;
    setActiveDragData(null);
    setActiveShiftDragData(null);
    
    if (!over) return;
    
    const dropData = over.data.current as DropData | undefined;
    if (!dropData) return;
    
    if (wasShiftDrag && activeShiftDragData) {
      const targetUserId = dropData.userId;
      
      if (targetUserId === activeShiftDragData.shift.userId) {
        return;
      }
      
      if (targetUserId && !eligibleEmployeeIds.has(targetUserId)) {
        const targetEmp = employees?.find(e => e.id === targetUserId);
        const hasSkill = employeesWithSkills?.find(e => e.id === targetUserId)?.skillRoleIds.includes(activeShiftDragData.skillRoleId || "");
        
        if (activeShiftDragData.skillRoleId && !hasSkill) {
          toast({
            title: "Missing skill",
            description: "This employee does not have the required skill for this shift.",
            variant: "destructive",
          });
        } else if (targetEmp) {
          const companyLimit = tenantSettings?.defaultWeeklyHoursLimit || 40;
          const weeklyLimit = targetEmp.useCompanyWeeklyLimit ? companyLimit : (targetEmp.maxWeeklyHours || 40);
          const currentHours = schedules?.filter(s => s.userId === targetUserId && s.id !== activeShiftDragData.shiftId)
            .reduce((sum, s) => sum + (new Date(s.endTime).getTime() - new Date(s.startTime).getTime()) / (1000 * 60 * 60), 0) || 0;
          const shiftHours = (new Date(activeShiftDragData.shift.endTime).getTime() - new Date(activeShiftDragData.shift.startTime).getTime()) / (1000 * 60 * 60);
          
          if (currentHours + shiftHours > weeklyLimit) {
            toast({
              title: "Weekly hours exceeded",
              description: `This shift would exceed the employee's ${weeklyLimit}h weekly limit.`,
              variant: "destructive",
            });
          } else {
            toast({
              title: "Employee unavailable",
              description: "This employee is not available during this shift time.",
              variant: "destructive",
            });
          }
        } else {
          toast({
            title: "Employee unavailable",
            description: "This employee is not available during this shift time.",
            variant: "destructive",
          });
        }
        return;
      }
      
      reassignShiftMutation.mutate({
        shiftId: activeShiftDragData.shiftId,
        userId: targetUserId,
      });
      return;
    }
    
    const dragData = active.data.current as DragData | undefined;
    if (!dragData) return;
    
    const isAvailable = isEmployeeAvailableOnDate(dragData.employeeId, dropData.date);
    if (!isAvailable) {
      toast({
        title: "Employee unavailable",
        description: "This employee is not available on this day.",
        variant: "destructive",
      });
      return;
    }
    
    setSelectedCell({ date: dropData.date, userId: dropData.userId });
    setEditingShift(null);
    form.reset({
      userId: dragData.employeeId || "__unassigned__",
      startTime: "09:00",
      endTime: "17:00",
      skillRoleId: dragData.skillRoleId || "__none__",
      notes: "",
    });
    setIsShiftModalOpen(true);
  };

  const availableEmployeesForModal = useMemo(() => {
    if (!employees) return [];
    
    const targetDate = selectedCell?.date || (editingShift ? new Date(editingShift.startTime) : null);
    if (!targetDate) return employees;

    const startTime = watchedStartTime || "09:00";
    const endTime = watchedEndTime || "17:00";

    let available = employees.filter(emp => 
      isEmployeeAvailableForShift(emp.id, targetDate, startTime, endTime)
    );
    
    // Filter by skill when creating from skill view
    const skillFilter = selectedCell?.skillRoleId;
    if (skillFilter && employeesWithSkills) {
      const employeesWithThisSkill = new Set(
        employeesWithSkills
          .filter(e => e.skillRoleIds?.includes(skillFilter))
          .map(e => e.id)
      );
      available = available.filter(emp => employeesWithThisSkill.has(emp.id));
    }
    
    if (editingShift?.userId) {
      const currentAssignee = employees.find(e => e.id === editingShift.userId);
      if (currentAssignee && !available.find(e => e.id === currentAssignee.id)) {
        available.unshift(currentAssignee);
      }
    }
    
    return available;
  }, [employees, selectedCell, editingShift, availabilityData, watchedStartTime, watchedEndTime, employeesWithSkills]);

  const getScheduledHours = (userId: string): number => {
    if (!schedules) return 0;
    return schedules
      .filter(s => s.userId === userId)
      .reduce((sum, s) => {
        const start = new Date(s.startTime);
        const end = new Date(s.endTime);
        return sum + (end.getTime() - start.getTime()) / (1000 * 60 * 60);
      }, 0);
  };

  const handleCellClick = (date: Date, userId: string | null, skillRoleId?: string | null) => {
    setSelectedCell({ date, userId, skillRoleId });
    setEditingShift(null);
    form.reset({
      userId: userId || "__unassigned__",
      startTime: "09:00",
      endTime: "17:00",
      skillRoleId: skillRoleId || "__none__",
      notes: "",
    });
    setIsShiftModalOpen(true);
  };

  const handleShiftClick = (shift: ScheduleWithRelations, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingShift(shift);
    setSelectedCell(null);
    const start = new Date(shift.startTime);
    const end = new Date(shift.endTime);
    form.reset({
      userId: shift.userId || "__unassigned__",
      startTime: format(start, "HH:mm"),
      endTime: format(end, "HH:mm"),
      skillRoleId: shift.skillRoleId || "__none__",
      notes: shift.notes || "",
    });
    setIsShiftModalOpen(true);
  };

  const onSubmit = (data: ShiftFormData) => {
    if (editingShift) {
      const shiftDate = new Date(editingShift.startTime);
      updateShiftMutation.mutate({ id: editingShift.id, data, shiftDate });
    } else if (selectedCell) {
      createShiftMutation.mutate({
        ...data,
        locationId: selectedLocationId,
        date: selectedCell.date,
      });
    }
  };

  if (!selectedLocationId && locations && locations.length > 0) {
    setSelectedLocationId(locations[0].id);
  }

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));
  }, [currentWeekStart]);

  if (locationsLoading) {
    return (
      <AdminLayout pageTitle="Schedule">
        <div className="flex items-center justify-center h-[50vh]">
          <LoadingSpinner />
        </div>
      </AdminLayout>
    );
  }

  if (!locations || locations.length === 0) {
    return (
      <AdminLayout pageTitle="Schedule">
        <div className="max-w-7xl mx-auto p-6">
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              No locations configured. Please add a location first.
            </CardContent>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle="Schedule">
      
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="max-w-full mx-auto p-4">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3">
              <Select value={selectedLocationId} onValueChange={setSelectedLocationId}>
                <SelectTrigger className="w-[200px]" data-testid="select-location">
                  <SelectValue placeholder="Select location" />
                </SelectTrigger>
                <SelectContent>
                  {locations.map(loc => (
                    <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" onClick={() => setCurrentWeekStart(w => subWeeks(w, 1))} data-testid="button-prev-week">
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-sm font-medium min-w-[180px] text-center">
                  {format(currentWeekStart, "MMM d")} - {format(weekEnd, "MMM d, yyyy")}
                </span>
                <Button variant="outline" size="icon" onClick={() => setCurrentWeekStart(w => addWeeks(w, 1))} data-testid="button-next-week">
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant={viewMode === "employee" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("employee")}
                data-testid="button-view-employee"
              >
                <Users className="h-4 w-4 mr-1" />
                By Employee
              </Button>
              <Button
                variant={viewMode === "skill" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("skill")}
                data-testid="button-view-skill"
              >
                <Clock className="h-4 w-4 mr-1" />
                By Skill
              </Button>
            </div>

            <Button
              onClick={() => publishMutation.mutate()}
              disabled={!unpublishedCount?.count || publishMutation.isPending}
              data-testid="button-publish"
            >
              <Send className="h-4 w-4 mr-2" />
              Publish {unpublishedCount?.count ? `(${unpublishedCount.count})` : ""}
            </Button>
          </div>

          <div className="flex gap-4">
            <Card className="w-64 shrink-0">
              <CardHeader className="py-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Employees by Skill
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2">
                <ScrollArea className="h-[calc(100vh-280px)]">
                  <div className="space-y-2">
                    {skillRoles?.map(role => {
                      const roleEmployees = employeesBySkillRole.get(role.id) || [];
                      if (roleEmployees.length === 0) return null;
                      return (
                        <Collapsible key={role.id} defaultOpen>
                          <CollapsibleTrigger className="flex items-center justify-between w-full p-2 rounded-md hover-elevate">
                            <div className="flex items-center gap-2">
                              <div 
                                className="w-3 h-3 rounded-full" 
                                style={{ backgroundColor: role.color || "#6366f1" }} 
                              />
                              <span className="text-sm font-medium">{role.name}</span>
                            </div>
                            <Badge variant="secondary" className="text-xs">{roleEmployees.length}</Badge>
                          </CollapsibleTrigger>
                          <CollapsibleContent className="pl-2 pt-1 space-y-1">
                            {roleEmployees.map(emp => (
                              <DraggableEmployee 
                                key={`${emp.id}-${role.id}`} 
                                employee={emp} 
                                skillRoleId={role.id}
                                skillRoleColor={role.color || "#6366f1"}
                              />
                            ))}
                          </CollapsibleContent>
                        </Collapsible>
                      );
                    })}
                    
                    {(employeesBySkillRole.get("unassigned")?.length || 0) > 0 && (
                      <Collapsible defaultOpen>
                        <CollapsibleTrigger className="flex items-center justify-between w-full p-2 rounded-md hover-elevate">
                          <span className="text-sm font-medium text-muted-foreground">No Skill Assigned</span>
                          <Badge variant="secondary" className="text-xs">
                            {employeesBySkillRole.get("unassigned")?.length || 0}
                          </Badge>
                        </CollapsibleTrigger>
                        <CollapsibleContent className="pl-2 pt-1 space-y-1">
                          {employeesBySkillRole.get("unassigned")?.map(emp => (
                            <DraggableEmployee 
                              key={`${emp.id}-unassigned`} 
                              employee={emp} 
                              skillRoleId={null}
                              skillRoleColor={undefined}
                            />
                          ))}
                        </CollapsibleContent>
                      </Collapsible>
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            <Card className="flex-1 overflow-hidden">
              <ScrollArea className="h-[calc(100vh-200px)]">
                <div className="min-w-[900px]">
                  {viewMode === "employee" ? (
                    <table className="w-full border-collapse" data-testid="schedule-table-employee">
                      <thead className="sticky top-0 z-10 bg-muted">
                        <tr>
                          <th className="w-[180px] p-2 text-left text-sm font-medium border-b border-r">Employee</th>
                          {weekDays.map((day, i) => (
                            <th 
                              key={i} 
                              className={`p-2 text-center text-sm font-medium border-b ${isLocationClosed(i) || isDateInPast(day) ? "bg-muted-foreground/20" : ""}`}
                            >
                              <div>{DAY_LABELS[i]}</div>
                              <div className="text-xs text-muted-foreground">{format(day, "MMM d")}</div>
                              {isLocationClosed(i) && <div className="text-xs text-muted-foreground">Closed</div>}
                              {isDateInPast(day) && !isLocationClosed(i) && <div className="text-xs text-muted-foreground">Past</div>}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="bg-muted/50">
                          <td className="p-2 text-sm font-medium border-r border-b">
                            <div className="flex items-center gap-2">
                              <Plus className="h-4 w-4 text-muted-foreground" />
                              Open Shifts
                            </div>
                          </td>
                          {weekDays.map((day, i) => {
                            const shifts = getSchedulesForCell(null, day);
                            const closed = isLocationClosed(i);
                            const isPast = isDateInPast(day);
                            const isBlocked = closed || isPast;
                            return (
                              <DroppableCell 
                                key={i} 
                                id={`open-${format(day, "yyyy-MM-dd")}`}
                                date={day}
                                userId={null}
                                closed={isBlocked}
                                isDragActive={!!activeDragData || !!activeShiftDragData}
                                isAvailable={activeDragData ? isEmployeeAvailableOnDate(activeDragData.employeeId, day) : true}
                                isEligible={activeShiftDragData ? true : undefined}
                                onClick={() => !isBlocked && handleCellClick(day, null)}
                                hasShifts={shifts.length > 0}
                              >
                                {shifts.map(shift => (
                                  <DraggableShift key={shift.id} shift={shift} onClick={(e) => handleShiftClick(shift, e)} />
                                ))}
                              </DroppableCell>
                            );
                          })}
                        </tr>

                        {employees?.map(emp => {
                          const scheduledHours = getScheduledHours(emp.id);
                          const companyLimit = tenantSettings?.defaultWeeklyHoursLimit || 40;
                          const maxHours = emp.useCompanyWeeklyLimit ? companyLimit : (emp.maxWeeklyHours || 40);
                          const empUnavailable = (dayIndex: number) => isEmployeeUnavailable(emp.id, dayIndex);
                          const isEligibleEmployee = activeShiftDragData ? eligibleEmployeeIds.has(emp.id) : undefined;
                          
                          let employeeCellClass = "p-2 text-sm border-r border-b transition-colors ";
                          if (isEligibleEmployee === true) {
                            employeeCellClass += "bg-green-500/10";
                          } else if (isEligibleEmployee === false) {
                            employeeCellClass += "bg-destructive/10 opacity-50";
                          }
                          
                          return (
                            <tr key={emp.id} className="group">
                              <td className={employeeCellClass}>
                                <div className="font-medium flex items-center gap-2">
                                  {isEligibleEmployee === true && (
                                    <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
                                  )}
                                  {emp.fullName}
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {scheduledHours.toFixed(1)}/{maxHours}h
                                </div>
                              </td>
                              {weekDays.map((day, i) => {
                                const shifts = getSchedulesForCell(emp.id, day);
                                const closed = isLocationClosed(i);
                                const isPast = isDateInPast(day);
                                const isBlocked = closed || isPast;
                                const unavailable = empUnavailable(i);
                                const dragIsAvailable = activeDragData 
                                  ? isEmployeeAvailableOnDate(activeDragData.employeeId, day) 
                                  : true;
                                const isEligibleForShiftDrop = activeShiftDragData 
                                  ? eligibleEmployeeIds.has(emp.id) 
                                  : undefined;

                                return (
                                  <DroppableCell 
                                    key={i} 
                                    id={`${emp.id}-${i}`}
                                    date={day}
                                    userId={emp.id}
                                    closed={isBlocked}
                                    isDragActive={!!activeDragData || !!activeShiftDragData}
                                    isAvailable={dragIsAvailable}
                                    isEligible={isEligibleForShiftDrop}
                                    onClick={() => !isBlocked && !unavailable && handleCellClick(day, emp.id)}
                                    unavailable={unavailable}
                                    hasShifts={shifts.length > 0}
                                  >
                                    {shifts.map(shift => (
                                      <DraggableShift key={shift.id} shift={shift} onClick={(e) => handleShiftClick(shift, e)} />
                                    ))}
                                    {unavailable && shifts.length === 0 && (
                                      <div className="text-xs text-muted-foreground italic p-1">Unavailable</div>
                                    )}
                                  </DroppableCell>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full border-collapse" data-testid="schedule-table-skill">
                      <thead className="sticky top-0 z-10 bg-muted">
                        <tr>
                          <th className="w-[180px] p-2 text-left text-sm font-medium border-b border-r">Skill</th>
                          {weekDays.map((day, i) => (
                            <th 
                              key={i} 
                              className={`p-2 text-center text-sm font-medium border-b ${isLocationClosed(i) || isDateInPast(day) ? "bg-muted-foreground/20" : ""}`}
                            >
                              <div>{DAY_LABELS[i]}</div>
                              <div className="text-xs text-muted-foreground">{format(day, "MMM d")}</div>
                              {isLocationClosed(i) && <div className="text-xs text-muted-foreground">Closed</div>}
                              {isDateInPast(day) && !isLocationClosed(i) && <div className="text-xs text-muted-foreground">Past</div>}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {skillRoles?.map(role => (
                          <tr key={role.id} className="group">
                            <td className="p-2 text-sm border-r border-b">
                              <div className="flex items-center gap-2">
                                <div 
                                  className="w-3 h-3 rounded-full shrink-0" 
                                  style={{ backgroundColor: role.color || "#6366f1" }} 
                                />
                                <span className="font-medium">{role.name}</span>
                              </div>
                            </td>
                            {weekDays.map((day, i) => {
                              const shifts = getSchedulesForSkillCell(role.id, day);
                              const closed = isLocationClosed(i);
                              const isPast = isDateInPast(day);
                              const isBlocked = closed || isPast;
                              return (
                                <td 
                                  key={i} 
                                  className={`p-1 border-b align-top min-h-[80px] ${isBlocked ? "bg-muted-foreground/10" : "cursor-pointer hover-elevate"}`}
                                  onClick={() => !isBlocked && handleCellClick(day, null, role.id)}
                                  data-testid={`skill-cell-${role.id}-${i}`}
                                >
                                  <div className="space-y-1 min-h-[60px]">
                                    {shifts.map(shift => {
                                      const skillColor = role.color || "#6366f1";
                                      return (
                                        <div 
                                          key={shift.id}
                                          className={`text-xs p-1.5 rounded cursor-pointer ${!shift.isPublished ? "border border-dashed border-muted-foreground/30" : ""}`}
                                          style={{ backgroundColor: `${skillColor}20` }}
                                          onClick={(e) => handleShiftClick(shift, e)}
                                          data-testid={`skill-shift-${shift.id}`}
                                        >
                                          <div className="font-medium truncate">
                                            {shift.user?.fullName || "Open Shift"}
                                          </div>
                                          <div className="text-muted-foreground">
                                            {format(new Date(shift.startTime), "HH:mm")} - {format(new Date(shift.endTime), "HH:mm")}
                                          </div>
                                        </div>
                                      );
                                    })}
                                    {shifts.length === 0 && !isBlocked && (
                                      <div className="text-xs text-muted-foreground italic p-1 text-center">
                                        Click to add
                                      </div>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                        <tr className="bg-muted/50">
                          <td className="p-2 text-sm font-medium border-r border-b">
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Plus className="h-4 w-4" />
                              No Skill
                            </div>
                          </td>
                          {weekDays.map((day, i) => {
                            const shifts = getSchedulesForSkillCell(null, day);
                            const closed = isLocationClosed(i);
                            const isPast = isDateInPast(day);
                            const isBlocked = closed || isPast;
                            return (
                              <td 
                                key={i} 
                                className={`p-1 border-b align-top min-h-[80px] ${isBlocked ? "bg-muted-foreground/10" : "cursor-pointer hover-elevate"}`}
                                onClick={() => !isBlocked && handleCellClick(day, null, null)}
                                data-testid={`skill-cell-none-${i}`}
                              >
                                <div className="space-y-1 min-h-[60px]">
                                  {shifts.map(shift => (
                                    <div 
                                      key={shift.id}
                                      className={`text-xs p-1.5 rounded cursor-pointer ${shift.isPublished ? "bg-muted" : "bg-muted border border-dashed border-muted-foreground/30"}`}
                                      onClick={(e) => handleShiftClick(shift, e)}
                                    >
                                      <div className="font-medium truncate">
                                        {shift.user?.fullName || "Open Shift"}
                                      </div>
                                      <div className="text-muted-foreground">
                                        {format(new Date(shift.startTime), "HH:mm")} - {format(new Date(shift.endTime), "HH:mm")}
                                      </div>
                                    </div>
                                  ))}
                                  {shifts.length === 0 && !isBlocked && (
                                    <div className="text-xs text-muted-foreground italic p-1 text-center">
                                      Click to add
                                    </div>
                                  )}
                                </div>
                              </td>
                            );
                          })}
                        </tr>
                      </tbody>
                    </table>
                  )}
                </div>
              </ScrollArea>
            </Card>
        </div>
      </div>

      <Dialog open={isShiftModalOpen} onOpenChange={setIsShiftModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingShift ? "Edit Shift" : "New Shift"}</DialogTitle>
            <DialogDescription>
              {selectedCell && format(selectedCell.date, "EEEE, MMMM d, yyyy")}
              {editingShift && format(new Date(editingShift.startTime), "EEEE, MMMM d, yyyy")}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {/* Hide employee dropdown when creating from employee view since employee is already selected */}
              {(!selectedCell?.userId || editingShift) && (
                <FormField
                  control={form.control}
                  name="userId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Assign To</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger data-testid="select-employee">
                            <SelectValue placeholder="Open Shift (Unassigned)" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__unassigned__">Open Shift</SelectItem>
                          {availableEmployeesForModal.length === 0 ? (
                            <div className="px-2 py-1.5 text-sm text-muted-foreground italic">
                              No employees available
                            </div>
                          ) : (
                            availableEmployeesForModal.map(emp => {
                              const isCurrentButUnavailable = editingShift?.userId === emp.id && 
                                selectedCell?.date && !isEmployeeAvailableOnDate(emp.id, selectedCell.date);
                              return (
                                <SelectItem key={emp.id} value={emp.id}>
                                  {emp.fullName}
                                  {isCurrentButUnavailable && " (unavailable)"}
                                </SelectItem>
                              );
                            })
                          )}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {/* Show tabs for template vs custom only when creating new shift */}
              {!editingShift && shiftTemplates && shiftTemplates.length > 0 ? (
                <Tabs value={shiftTimeMode} onValueChange={(v) => setShiftTimeMode(v as "template" | "custom")}>
                  <TabsList className="w-full">
                    <TabsTrigger value="template" className="flex-1" data-testid="tab-template">
                      Use Template
                    </TabsTrigger>
                    <TabsTrigger value="custom" className="flex-1" data-testid="tab-custom">
                      Custom Time
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="template" className="mt-4">
                    <div className="grid grid-cols-2 gap-2">
                      {shiftTemplates.map((template) => (
                        <button
                          key={template.id}
                          type="button"
                          className={`p-3 rounded-md border text-left transition-all hover-elevate ${
                            form.getValues("startTime") === template.startTime && 
                            form.getValues("endTime") === template.endTime
                              ? "border-primary ring-1 ring-primary"
                              : "border-border"
                          }`}
                          style={{ 
                            borderLeftWidth: "4px",
                            borderLeftColor: template.color || "#6366f1",
                          }}
                          onClick={() => {
                            form.setValue("startTime", template.startTime);
                            form.setValue("endTime", template.endTime);
                            if (template.defaultRoleId && !selectedCell?.skillRoleId) {
                              form.setValue("skillRoleId", template.defaultRoleId);
                            }
                          }}
                          data-testid={`template-${template.id}`}
                        >
                          <div className="font-medium text-sm">{template.name}</div>
                          <div className="text-xs text-muted-foreground">
                            {formatTime12h(template.startTime)} - {formatTime12h(template.endTime)}
                          </div>
                        </button>
                      ))}
                    </div>
                  </TabsContent>
                  <TabsContent value="custom" className="mt-4">
                    <div className="grid grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="startTime"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Start Time</FormLabel>
                            <FormControl>
                              <Input type="time" {...field} data-testid="input-start-time" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="endTime"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>End Time</FormLabel>
                            <FormControl>
                              <Input type="time" {...field} data-testid="input-end-time" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </TabsContent>
                </Tabs>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="startTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Start Time</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} data-testid="input-start-time" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="endTime"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>End Time</FormLabel>
                        <FormControl>
                          <Input type="time" {...field} data-testid="input-end-time" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}

              {/* Hide skill dropdown when creating from skill view since skill is already selected */}
              {(!selectedCell?.skillRoleId || editingShift) && (
                <FormField
                  control={form.control}
                  name="skillRoleId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Role/Skill</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger data-testid="select-skill-role">
                            <SelectValue placeholder="No specific role" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__none__">No specific role</SelectItem>
                          {filteredSkillRolesForModal.map(role => (
                            <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea {...field} placeholder="Optional notes..." data-testid="input-notes" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter className="gap-2">
                {editingShift && (
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => deleteShiftMutation.mutate(editingShift.id)}
                    disabled={deleteShiftMutation.isPending}
                    data-testid="button-delete-shift"
                  >
                    Delete
                  </Button>
                )}
                <Button type="submit" disabled={createShiftMutation.isPending || updateShiftMutation.isPending} data-testid="button-save-shift">
                  {editingShift ? "Update" : "Create"} Shift
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <DragOverlay>
        {activeDragData && (
          <div className="p-2 bg-primary text-primary-foreground rounded-md shadow-lg text-sm">
            {activeDragData.employeeName}
          </div>
        )}
        {activeShiftDragData && (
          <div 
            className="p-2 rounded-md shadow-lg text-sm border"
            style={{ 
              backgroundColor: activeShiftDragData.shift.skillRole?.color ? `${activeShiftDragData.shift.skillRole.color}40` : "#6366f140",
              borderColor: activeShiftDragData.shift.skillRole?.color || "#6366f1",
            }}
          >
            <div className="font-medium">
              {activeShiftDragData.startTime} - {activeShiftDragData.endTime}
            </div>
            {activeShiftDragData.shift.skillRole && (
              <div className="text-xs" style={{ color: activeShiftDragData.shift.skillRole.color || "#6366f1" }}>
                {activeShiftDragData.shift.skillRole.name}
              </div>
            )}
          </div>
        )}
      </DragOverlay>
      </DndContext>
    </AdminLayout>
  );
}

function DraggableEmployee({ 
  employee, 
  skillRoleId, 
  skillRoleColor 
}: { 
  employee: EmployeeWithSkills; 
  skillRoleId: string | null;
  skillRoleColor?: string;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `${employee.id}-${skillRoleId || 'unassigned'}`,
    data: {
      employeeId: employee.id,
      employeeName: employee.fullName,
      skillRoleId,
    } as DragData,
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
  } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`flex items-center gap-2 p-2 rounded-md border cursor-grab active:cursor-grabbing hover-elevate ${isDragging ? 'opacity-50' : ''}`}
      data-testid={`draggable-employee-${employee.id}`}
    >
      <GripVertical className="h-3 w-3 text-muted-foreground" />
      <div 
        className="w-2 h-2 rounded-full shrink-0" 
        style={{ backgroundColor: skillRoleColor || "#94a3b8" }} 
      />
      <span className="text-sm truncate">{employee.fullName}</span>
    </div>
  );
}

function DroppableCell({ 
  id, 
  date, 
  userId, 
  closed, 
  isDragActive,
  isAvailable,
  isEligible,
  onClick, 
  children,
  unavailable = false,
  hasShifts = false,
}: { 
  id: string; 
  date: Date;
  userId: string | null;
  closed: boolean;
  isDragActive: boolean;
  isAvailable: boolean;
  isEligible?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  unavailable?: boolean;
  hasShifts?: boolean;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id,
    data: { date, userId } as DropData,
    disabled: closed,
  });

  let cellClass = "p-1 border-b min-h-[60px] align-top transition-colors ";
  if (closed) {
    cellClass += "bg-muted-foreground/20";
  } else if (isDragActive) {
    if (isEligible !== undefined) {
      if (isEligible) {
        cellClass += isOver ? "bg-green-500/30 ring-2 ring-green-500" : "bg-green-500/10 ring-1 ring-green-500/50";
      } else {
        cellClass += "bg-destructive/10 opacity-50";
      }
    } else if (isAvailable) {
      cellClass += isOver ? "bg-primary/20 ring-2 ring-primary" : "bg-primary/5";
    } else {
      cellClass += "bg-destructive/10 opacity-50";
    }
  } else if (unavailable) {
    cellClass += "bg-stripes";
  } else {
    cellClass += "cursor-pointer hover-elevate";
  }

  const isClickable = !closed && !unavailable;

  return (
    <td 
      ref={setNodeRef}
      className={`${cellClass} group/cell`}
      onClick={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).closest('[data-cell-content]')) {
          if (!closed && !isDragActive && !unavailable) onClick();
        }
      }}
      data-testid={`cell-${id}`}
    >
      <div className="space-y-1 relative h-full min-h-[60px]" data-cell-content>
        {children}
        {isClickable && !hasShifts && (
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/cell:opacity-100 transition-opacity pointer-events-none">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
              <Plus className="w-5 h-5 text-primary" />
            </div>
          </div>
        )}
        {isClickable && hasShifts && (
          <div className="invisible group-hover/cell:visible mt-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClick();
              }}
              className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 px-2 py-1 rounded bg-primary/10 hover:bg-primary/20 transition-colors"
              data-testid={`add-shift-${id}`}
            >
              <Plus className="w-3 h-3" />
              Add shift
            </button>
          </div>
        )}
      </div>
    </td>
  );
}

