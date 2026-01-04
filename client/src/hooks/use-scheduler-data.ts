import { useQuery } from "@tanstack/react-query";
import { addDays, endOfWeek } from "date-fns";
import type { User, Location, SkillRole, ShiftTemplate } from "@shared/schema";
import type { ScheduleWithRelations, AvailabilityData, EmployeeWithSkills } from "@/components/scheduler/types";

interface UseSchedulerDataOptions {
  selectedLocationId: string;
  currentWeekStart: Date;
}

interface SchedulerData {
  locations: Location[] | undefined;
  locationsLoading: boolean;
  employees: User[] | undefined;
  employeesWithSkills: EmployeeWithSkills[] | undefined;
  skillRoles: SkillRole[] | undefined;
  schedules: ScheduleWithRelations[] | undefined;
  schedulesLoading: boolean;
  availabilityData: AvailabilityData | undefined;
  unpublishedCount: { count: number } | undefined;
  shiftTemplates: ShiftTemplate[] | undefined;
  tenantSettings: { defaultWeeklyHoursLimit: number } | undefined;
}

/**
 * Custom hook for fetching all scheduler-related data.
 * Centralizes all the queries needed for the scheduler page.
 */
export function useSchedulerData({ selectedLocationId, currentWeekStart }: UseSchedulerDataOptions): SchedulerData {
  const weekEnd = endOfWeek(currentWeekStart, { weekStartsOn: 1 });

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

  const { data: tenantSettings } = useQuery<{ defaultWeeklyHoursLimit: number }>({
    queryKey: ["/api/tenant/settings"],
  });

  return {
    locations,
    locationsLoading,
    employees,
    employeesWithSkills,
    skillRoles,
    schedules,
    schedulesLoading,
    availabilityData,
    unpublishedCount,
    shiftTemplates,
    tenantSettings,
  };
}
