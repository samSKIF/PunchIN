/**
 * Shared types for employee components
 * @module components/employee/employee-types
 */
import type { User, TimeEntry, Location, SkillRole, DayOfWeek } from "@shared/schema";

export type SafeEmployee = Omit<User, 'passwordHash' | 'pinHash'>;

export interface TimeEntryWithLocation extends TimeEntry {
  location: Location | null;
}

export interface ActiveTimeEntry extends TimeEntry {
  user: User;
  location: Location | null;
}

export interface DaySchedule {
  dayOfWeek: DayOfWeek;
  isAvailable: boolean;
  startTime: string | null;
  endTime: string | null;
}

export interface EmployeeWithSkills extends SafeEmployee {
  skillRoles?: SkillRole[];
}
