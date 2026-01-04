import { isSameDay } from "date-fns";
import { type ScheduleWithRelations, type AvailabilityData, type EmployeeWithSkills } from "./types";
import type { User, SkillRole } from "@shared/schema";
import { isEmployeeAvailableForShift } from "./scheduler-availability";

export { shiftFormSchema, type ShiftFormData, formatTime12h, toMinutes } from "./scheduler-form";
export { 
  isLocationClosed, 
  isDateInPast, 
  isEmployeeUnavailable, 
  isEmployeeAvailableForShift, 
  isEmployeeAvailableOnDate 
} from "./scheduler-availability";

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
