import type { User, Location, SkillRole, Schedule, LocationOperatingHours, EmployeeAvailability } from "@shared/schema";

export interface ScheduleWithRelations extends Schedule {
  user: User | null;
  skillRole: SkillRole | null;
}

export interface AvailabilityData {
  operatingHours: LocationOperatingHours[];
  employeeAvailability: Record<string, EmployeeAvailability[]>;
}

export interface EmployeeWithSkills extends User {
  skillRoleIds: string[];
}

export interface DragData {
  employeeId: string;
  employeeName: string;
  skillRoleId: string | null;
}

export interface ShiftDragData {
  type: "shift";
  shiftId: string;
  shift: ScheduleWithRelations;
  skillRoleId: string | null;
  startTime: string;
  endTime: string;
}

export interface DropData {
  date: Date;
  userId: string | null;
}

export type ViewMode = "employee" | "skill";

export const DAYS_OF_WEEK = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
export const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function getDayOfWeekIndex(day: string): number {
  return DAYS_OF_WEEK.indexOf(day as typeof DAYS_OF_WEEK[number]);
}
