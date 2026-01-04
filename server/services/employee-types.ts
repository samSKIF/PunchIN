/**
 * Employee Service Types
 * @module services/employee-types
 */
import type { User, IdentityDocumentType, ManagerViewScope } from "../../shared/schema";

export const DEFAULT_PASSWORD = "123456";

/**
 * Input data for creating a new employee
 */
export interface CreateEmployeeData {
  fullName: string;
  username: string;
  email?: string | null;
  phone?: string | null;
  role?: "employee" | "manager";
  jobTitle?: string | null;
  hourlyRate?: number | null;
  maxWeeklyHours?: number | null;
  overtimeAllowed?: boolean;
  canEditOwnTimesheets?: boolean;
  canManageSchedules?: boolean;
  hiringDate?: Date | null;
  profilePictureUrl?: string | null;
  identityDocumentType?: IdentityDocumentType | null;
  identityDocumentNumber?: string | null;
  identityDocumentUrl?: string | null;
  managerViewScope?: ManagerViewScope | null;
}

/**
 * Input data for updating an existing employee
 */
export interface UpdateEmployeeData {
  fullName?: string;
  username?: string;
  email?: string | null;
  phone?: string | null;
  role?: "employee" | "manager" | "tenant_admin";
  jobTitle?: string | null;
  hourlyRate?: number | null;
  maxWeeklyHours?: number | null;
  overtimeAllowed?: boolean;
  canEditOwnTimesheets?: boolean;
  canManageSchedules?: boolean;
  isActive?: boolean;
  password?: string;
  regeneratePin?: boolean;
  hiringDate?: Date | null;
  profilePictureUrl?: string | null;
  identityDocumentType?: IdentityDocumentType | null;
  identityDocumentNumber?: string | null;
  identityDocumentUrl?: string | null;
  managerViewScope?: ManagerViewScope | null;
  skillRoleIds?: string[];
}

/**
 * Result of creating a new employee
 */
export interface CreateEmployeeResult {
  employee: User;
  generatedPin?: string;
  defaultPassword?: string;
  message?: string;
}

/**
 * Result of updating an employee
 */
export interface UpdateEmployeeResult {
  employee: User;
  generatedPin?: string;
}
