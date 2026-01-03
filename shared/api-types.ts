/**
 * API Request/Response Type Definitions
 * 
 * This file contains TypeScript interfaces for all API endpoints.
 * These types ensure type safety between frontend and backend.
 */

import type { User, Tenant, Schedule, TimeEntry, Location, SkillRole } from "./schema";

// ==================== Authentication Types ====================

/** Safe user object without sensitive fields */
export type SafeUser = Omit<User, "passwordHash" | "pinHash">;

/** Login response with user and optional tenant */
export interface LoginResponse {
  user: SafeUser;
  tenant?: Tenant | null;
}

/** Session response */
export interface SessionResponse {
  user: SafeUser | null;
  tenant?: Tenant | null;
}

// ==================== Employee Types ====================

/** Employee creation request */
export interface CreateEmployeeRequest {
  fullName: string;
  username: string;
  email?: string;
  phone?: string;
  role?: "employee" | "manager";
  jobTitle?: string;
  hiringDate?: string;
  profilePictureUrl?: string;
  identityDocumentType?: "PASSPORT" | "NATIONAL_ID" | "OTHER";
  identityDocumentNumber?: string;
  identityDocumentUrl?: string;
  managerViewScope?: "OWN_TEAM" | "ALL_EMPLOYEES";
  maxWeeklyHours?: number;
  hourlyRate?: number;
  overtimeAllowed?: boolean;
  canEditOwnTimesheets?: boolean;
  canManageSchedules?: boolean;
  assignedSkillRoleIds?: string[];
}

/** Employee creation response */
export interface CreateEmployeeResponse {
  employee: SafeUser;
  generatedPin?: string;
  defaultPassword?: string;
  message?: string;
}

/** Employee update request */
export interface UpdateEmployeeRequest {
  fullName?: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  hiringDate?: string;
  profilePictureUrl?: string;
  identityDocumentType?: "PASSPORT" | "NATIONAL_ID" | "OTHER";
  identityDocumentNumber?: string;
  identityDocumentUrl?: string;
  managerViewScope?: "OWN_TEAM" | "ALL_EMPLOYEES";
  maxWeeklyHours?: number;
  hourlyRate?: number;
  overtimeAllowed?: boolean;
  canEditOwnTimesheets?: boolean;
  canManageSchedules?: boolean;
  isActive?: boolean;
  assignedSkillRoleIds?: string[];
}

// ==================== Scheduler Types ====================

/** Shift creation request */
export interface CreateShiftRequest {
  locationId: string;
  userId?: string | null;
  startTime: string;
  endTime: string;
  skillRoleId?: string | null;
  notes?: string | null;
}

/** Shift update request */
export interface UpdateShiftRequest {
  userId?: string | null;
  startTime?: string;
  endTime?: string;
  skillRoleId?: string | null;
  notes?: string | null;
}

/** Publish schedules request */
export interface PublishSchedulesRequest {
  startDate: string;
  endDate: string;
}

/** Employee with skill roles for scheduler */
export interface EmployeeWithSkills extends SafeUser {
  skillRoleIds: string[];
}

// ==================== Location Types ====================

/** Location creation request */
export interface CreateLocationRequest {
  name: string;
  address?: string;
  latitude: number;
  longitude: number;
  radius?: number;
}

/** Location update request */
export interface UpdateLocationRequest {
  name?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
}

/** Operating hours entry */
export interface OperatingHoursEntry {
  dayOfWeek: "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";
  isOpen: boolean;
  openTime?: string | null;
  closeTime?: string | null;
}

// ==================== Availability Types ====================

/** Employee availability entry */
export interface AvailabilityEntry {
  dayOfWeek: "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";
  isAvailable: boolean;
  startTime?: string | null;
  endTime?: string | null;
}

// ==================== Time Entry Types ====================

/** Clock in request */
export interface ClockInRequest {
  locationId: string;
  latitude?: number;
  longitude?: number;
}

/** Time entry response */
export interface TimeEntryResponse extends TimeEntry {
  location?: Location;
}

// ==================== Tenant Types ====================

/** Create tenant request */
export interface CreateTenantRequest {
  name: string;
  companyCode: string;
  subscriptionStatus?: "active" | "trial" | "suspended" | "cancelled";
  adminEmail: string;
  adminPassword: string;
  adminFullName: string;
}

/** Create tenant response */
export interface CreateTenantResponse {
  tenant: Tenant;
  admin: SafeUser;
}

/** Update tenant request */
export interface UpdateTenantRequest {
  name: string;
  subscriptionStatus: "active" | "trial" | "suspended" | "cancelled";
}

// ==================== Report Types ====================

/** Report data response */
export interface ReportDataResponse {
  employees: SafeUser[];
  timeEntries: TimeEntry[];
  schedules: Schedule[];
  skillRoles: SkillRole[];
}

// ==================== Error Response ====================

/** Standard API error response */
export interface ApiError {
  error: string;
  details?: unknown;
}

/** Success response */
export interface SuccessResponse {
  success: boolean;
}
