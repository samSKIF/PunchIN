import { isSameDay, getDay } from "date-fns";
import { z } from "zod";
import { DAYS_OF_WEEK, type ScheduleWithRelations, type AvailabilityData, type EmployeeWithSkills } from "./types";
import type { User, SkillRole } from "@shared/schema";

/**
 * Zod schema for shift form validation.
 */
export const shiftFormSchema = z.object({
  userId: z.string(),
  startTime: z.string().min(1, "Start time is required"),
  endTime: z.string().min(1, "End time is required"),
  skillRoleId: z.string(),
  notes: z.string().optional(),
});

/**
 * Type representing the shift form data structure.
 */
export type ShiftFormData = z.infer<typeof shiftFormSchema>;

/**
 * Converts 24-hour time to 12-hour format with AM/PM.
 */
export function formatTime12h(time24: string): string {
  const [hours, minutes] = time24.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${minutes.toString().padStart(2, "0")} ${period}`;
}

/**
 * Converts a time string (HH:MM) to total minutes since midnight.
 */
export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Gets schedules for a specific user and date combination.
 */
export function getSchedulesForCell(
  schedules: ScheduleWithRelations[] | undefined, 
  userId: string | null, 
  date: Date
): ScheduleWithRelations[] {
  if (!schedules) return [];
  return schedules.filter(s => {
    const scheduleDate = new Date(s.startTime);
    const matchesUser = userId === null ? s.userId === null : s.userId === userId;
    return matchesUser && isSameDay(scheduleDate, date);
  });
}

/**
 * Gets schedules for a specific skill role and date combination.
 */
export function getSchedulesForSkillCell(
  schedules: ScheduleWithRelations[] | undefined, 
  skillRoleId: string | null, 
  date: Date
): ScheduleWithRelations[] {
  if (!schedules) return [];
  return schedules.filter(s => {
    const scheduleDate = new Date(s.startTime);
    const matchesSkill = skillRoleId === null ? s.skillRoleId === null : s.skillRoleId === skillRoleId;
    return matchesSkill && isSameDay(scheduleDate, date);
  });
}

/**
 * Checks if a location is closed on a specific day.
 */
export function isLocationClosed(availabilityData: AvailabilityData | undefined, dayIndex: number): boolean {
  if (!availabilityData?.operatingHours) return false;
  const dayName = DAYS_OF_WEEK[dayIndex];
  const hours = availabilityData.operatingHours.find(h => h.dayOfWeek === dayName);
  return hours ? !hours.isOpen : false;
}

/**
 * Checks if a date is in the past (before today).
 */
export function isDateInPast(date: Date): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);
  return checkDate < today;
}

/**
 * Checks if an employee is unavailable on a specific day of the week.
 */
export function isEmployeeUnavailable(
  availabilityData: AvailabilityData | undefined, 
  userId: string, 
  dayIndex: number
): boolean {
  if (!availabilityData?.employeeAvailability) return false;
  const availability = availabilityData.employeeAvailability[userId];
  if (!availability || availability.length === 0) return false;
  const dayName = DAYS_OF_WEEK[dayIndex];
  const dayAvail = availability.find(a => a.dayOfWeek === dayName);
  return dayAvail ? !dayAvail.isAvailable : false;
}

/**
 * Checks if an employee is available for a specific shift time window.
 */
export function isEmployeeAvailableForShift(
  availabilityData: AvailabilityData | undefined, 
  userId: string, 
  date: Date, 
  shiftStartTime: string, 
  shiftEndTime: string
): boolean {
  if (!availabilityData?.employeeAvailability) return true;
  const availability = availabilityData.employeeAvailability[userId];
  if (!availability || availability.length === 0) return true;
  
  const dayIndex = (getDay(date) + 6) % 7;
  const dayName = DAYS_OF_WEEK[dayIndex];
  const dayAvail = availability.find(a => a.dayOfWeek === dayName);
  
  if (!dayAvail || !dayAvail.isAvailable) return false;
  if (!dayAvail.startTime || !dayAvail.endTime) return true;
  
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
}

/**
 * Checks if an employee is available on a specific date (day-level check only).
 */
export function isEmployeeAvailableOnDate(
  availabilityData: AvailabilityData | undefined, 
  userId: string, 
  date: Date
): boolean {
  if (!availabilityData?.employeeAvailability) return true;
  const availability = availabilityData.employeeAvailability[userId];
  if (!availability || availability.length === 0) return true;
  const dayIndex = (getDay(date) + 6) % 7;
  const dayName = DAYS_OF_WEEK[dayIndex];
  const dayAvail = availability.find(a => a.dayOfWeek === dayName);
  return dayAvail ? dayAvail.isAvailable : true;
}

/**
 * Groups employees by their skill roles.
 */
export function groupEmployeesBySkillRole(
  employeesWithSkills: EmployeeWithSkills[] | undefined,
  skillRoles: SkillRole[] | undefined
): Map<string, EmployeeWithSkills[]> {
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
}

/**
 * Gets total scheduled hours for an employee in the current schedules.
 */
export function getEmployeeScheduledHours(
  schedules: ScheduleWithRelations[] | undefined,
  userId: string, 
  excludeShiftId?: string
): number {
  if (!schedules) return 0;
  return schedules
    .filter(s => s.userId === userId && s.id !== excludeShiftId)
    .reduce((sum, s) => {
      const start = new Date(s.startTime);
      const end = new Date(s.endTime);
      return sum + (end.getTime() - start.getTime()) / (1000 * 60 * 60);
    }, 0);
}

/**
 * Filters skill roles to those matching an employee's skills.
 */
export function filterSkillRolesForEmployee(
  skillRoles: SkillRole[] | undefined,
  employeesWithSkills: EmployeeWithSkills[] | undefined,
  userId: string | undefined
): SkillRole[] {
  if (!userId || userId === "__unassigned__") {
    return skillRoles || [];
  }
  const selectedEmployee = employeesWithSkills?.find(e => e.id === userId);
  if (!selectedEmployee || !selectedEmployee.skillRoleIds || selectedEmployee.skillRoleIds.length === 0) {
    return skillRoles || [];
  }
  return (skillRoles || []).filter(role => selectedEmployee.skillRoleIds.includes(role.id));
}

interface AvailableEmployeeParams {
  employees: User[] | undefined;
  employeesWithSkills: EmployeeWithSkills[] | undefined;
  availabilityData: AvailabilityData | undefined;
  targetDate: Date | null;
  startTime: string;
  endTime: string;
  skillRoleFilter?: string | null;
  currentAssigneeId?: string | null;
}

/**
 * Filters employees based on availability, skills, and includes current assignee.
 */
export function getAvailableEmployeesForModal({
  employees, employeesWithSkills, availabilityData, targetDate,
  startTime, endTime, skillRoleFilter, currentAssigneeId
}: AvailableEmployeeParams): User[] {
  if (!employees) return [];
  if (!targetDate) return employees;

  let available = employees.filter(emp => 
    isEmployeeAvailableForShift(availabilityData, emp.id, targetDate, startTime, endTime)
  );
  
  if (skillRoleFilter && employeesWithSkills) {
    const employeesWithThisSkill = new Set(
      employeesWithSkills
        .filter(e => e.skillRoleIds?.includes(skillRoleFilter))
        .map(e => e.id)
    );
    available = available.filter(emp => employeesWithThisSkill.has(emp.id));
  }
  
  if (currentAssigneeId) {
    const currentAssignee = employees.find(e => e.id === currentAssigneeId);
    if (currentAssignee && !available.find(e => e.id === currentAssignee.id)) {
      available.unshift(currentAssignee);
    }
  }
  
  return available;
}
