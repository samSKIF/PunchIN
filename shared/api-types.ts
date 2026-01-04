/**
 * API Request/Response Type Definitions
 * 
 * This file contains TypeScript interfaces for all API endpoints.
 * These types ensure type safety between frontend and backend.
 * 
 * Usage:
 * - Import types in frontend components for type-safe API calls
 * - Import types in backend routes for request validation
 */

import type { User, Tenant, Schedule, TimeEntry, Location, SkillRole, EmployeeAvailability, LocationOperatingHours, WebauthnCredential } from "./schema";

// ==================== Common Types ====================

/** Safe user object without sensitive fields */
export type SafeUser = Omit<User, "passwordHash" | "pinHash">;

/** Standard API error response */
export interface ApiError {
  error: string;
  details?: unknown;
}

/** Success response */
export interface SuccessResponse {
  success: boolean;
}

// ==================== Authentication Types ====================

/** Super admin login request */
export interface SuperAdminLoginRequest {
  username: string;
  password: string;
}

/** Admin login request */
export interface AdminLoginRequest {
  email: string;
  password: string;
}

/** Employee PIN login request */
export interface EmployeeLoginRequest {
  companyCode: string;
  username: string;
  pin: string;
}

/** Employee password login request */
export interface EmployeePasswordLoginRequest {
  companyCode: string;
  username: string;
  password: string;
}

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

/** Check auth methods request */
export interface CheckAuthMethodsRequest {
  companyCode: string;
  username: string;
}

/** Check auth methods response */
export interface CheckAuthMethodsResponse {
  hasPin: boolean;
  hasPassword: boolean;
  hasWebauthn: boolean;
}

// ==================== WebAuthn Types ====================

/** WebAuthn registration begin response */
export interface WebAuthnRegistrationBeginResponse {
  challengeToken: string;
  challenge: string;
  rp: { name: string; id: string };
  user: { id: string; name: string; displayName: string };
  pubKeyCredParams: Array<{ type: string; alg: number }>;
  timeout: number;
  attestation: string;
  authenticatorSelection: {
    authenticatorAttachment?: string;
    requireResidentKey: boolean;
    residentKey: string;
    userVerification: string;
  };
}

/** WebAuthn registration finish request */
export interface WebAuthnRegistrationFinishRequest {
  credential: unknown;
  challengeToken: string;
  deviceName?: string;
}

/** WebAuthn authentication begin request */
export interface WebAuthnAuthBeginRequest {
  companyCode: string;
  username: string;
}

/** WebAuthn authentication finish request */
export interface WebAuthnAuthFinishRequest {
  credential: unknown;
  challengeToken: string;
}

/** WebAuthn credential info (for management UI) - timestamps are ISO strings from JSON */
export interface WebAuthnCredentialInfo {
  id: string;
  deviceName: string | null;
  deviceType: string | null;
  lastUsedAt: string | null;
  createdAt: string;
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

/** Update tenant admin request */
export interface UpdateTenantAdminRequest {
  email: string;
  password?: string;
  fullName: string;
}

/** Tenant settings response */
export interface TenantSettingsResponse {
  availabilityEditPermission: "admin_only" | "admin_manager" | "admin_manager_employee" | null;
}

/** Update tenant settings request */
export interface UpdateTenantSettingsRequest {
  availabilityEditPermission: "admin_only" | "admin_manager" | "admin_manager_employee";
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

/** Reset PIN request */
export interface ResetPinRequest {
  employeeId: string;
}

/** Reset PIN response */
export interface ResetPinResponse {
  newPin: string;
}

/** Set password request */
export interface SetPasswordRequest {
  currentPassword?: string;
  newPassword: string;
}

// ==================== Skill Role Types ====================

/** Create skill role request */
export interface CreateSkillRoleRequest {
  name: string;
  description?: string;
  color?: string;
  coverageTargetMode?: "percentage" | "absolute";
  coverageTargetValue?: number;
}

/** Update skill role request */
export interface UpdateSkillRoleRequest {
  name?: string;
  description?: string;
  color?: string;
  coverageTargetMode?: "percentage" | "absolute";
  coverageTargetValue?: number;
}

/** Set user skill roles request */
export interface SetUserSkillRolesRequest {
  skillRoleIds: string[];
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

/** Publish schedules response */
export interface PublishSchedulesResponse {
  published: number;
}

/** Unpublished count response */
export interface UnpublishedCountResponse {
  count: number;
}

/** Employee with skill roles for scheduler */
export interface EmployeeWithSkills extends SafeUser {
  skillRoleIds: string[];
}

/** Scheduler availability data response */
export interface SchedulerAvailabilityDataResponse {
  operatingHours: LocationOperatingHours[];
  employeeAvailability: Record<string, EmployeeAvailability[]>;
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

/** Set operating hours request */
export interface SetOperatingHoursRequest {
  hours: OperatingHoursEntry[];
}

// ==================== Availability Types ====================

/** Employee availability entry */
export interface AvailabilityEntry {
  dayOfWeek: "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";
  isAvailable: boolean;
  startTime?: string | null;
  endTime?: string | null;
}

/** Set availability request */
export interface SetAvailabilityRequest {
  availability: AvailabilityEntry[];
}

/** Set availability error response */
export interface AvailabilityErrorResponse extends ApiError {
  totalHours: number;
  maxHours: number;
}

// ==================== Time Entry Types ====================

/** Clock in request */
export interface ClockInRequest {
  locationId: string;
  latitude?: number;
  longitude?: number;
}

/** Clock out request */
export interface ClockOutRequest {
  latitude?: number;
  longitude?: number;
}

/** Time entry with location */
export interface TimeEntryWithLocation extends TimeEntry {
  location?: Location;
}

/** Active shift check response */
export interface ActiveShiftResponse {
  hasActiveShift: boolean;
  shift: Schedule | null;
}

// ==================== Report Types ====================

/** Report data request query params */
export interface ReportDataQuery {
  startDate: string;
  endDate: string;
}

/** Report data response */
export interface ReportDataResponse {
  employees: SafeUser[];
  timeEntries: TimeEntry[];
  schedules: Schedule[];
  skillRoles: SkillRole[];
}

// ==================== Skills Distribution Report Types ====================

/** Skill coverage metrics */
export interface SkillCoverageMetric {
  skillId: string;
  skillName: string;
  color: string;
  employeeCount: number;
  /** Coverage ratio: employeeCount / totalEmployees */
  coverageRatio: number;
  /** Risk level based on coverage thresholds */
  riskLevel: "critical" | "at_risk" | "adequate" | "well_covered";
  /** CSS color for the risk level */
  riskColor: string;
  /** Configured target value for this skill */
  targetCount: number;
}

/** Employee skill gap */
export interface EmployeeSkillGap {
  employeeId: string;
  employeeName: string;
  skillCount: number;
  skillIds: string[];
}

/** Training recommendation */
export interface TrainingRecommendation {
  skillId: string;
  skillName: string;
  color: string;
  priority: "high" | "medium" | "low";
  reason: string;
  currentCount: number;
  suggestedTrainees: string[];
}

/** Skills distribution dashboard response */
export interface SkillsDistributionResponse {
  /** Summary statistics */
  summary: {
    totalEmployees: number;
    totalSkillRoles: number;
    employeesWithNoSkills: number;
    averageSkillsPerEmployee: number;
    criticalSkillGaps: number;
  };
  /** Per-skill coverage metrics */
  skillCoverage: SkillCoverageMetric[];
  /** Employees with zero or few skills */
  employeeGaps: EmployeeSkillGap[];
  /** Training recommendations prioritized by urgency */
  trainingRecommendations: TrainingRecommendation[];
  /** Skill distribution for charts */
  skillDistribution: Array<{
    name: string;
    value: number;
    color: string;
  }>;
}

// ==================== Profile Types ====================

/** Update profile request */
export interface UpdateProfileRequest {
  fullName?: string;
  email?: string;
  phone?: string;
  profilePictureUrl?: string;
}

// ==================== Internal Route Types ====================

/** Database error with code property (for unique constraint violations) */
export interface DatabaseError extends Error {
  code?: string;
}

/** Type guard for database errors */
export function isDatabaseError(error: unknown): error is DatabaseError {
  return error instanceof Error && 'code' in error;
}

/** Tenant settings update payload */
export interface TenantSettingsUpdateData {
  availabilityEditPermission?: "admin_only" | "admin_manager" | "admin_manager_employee";
  defaultWeeklyHoursLimit?: number;
  currency?: string;
}

/** Employee update payload for storage layer */
export interface EmployeeUpdateData {
  fullName?: string;
  username?: string;
  email?: string | null;
  phone?: string | null;
  isActive?: boolean;
  jobTitle?: string | null;
  hourlyRate?: number | null;
  maxWeeklyHours?: number;
  overtimeAllowed?: boolean;
  canEditOwnTimesheets?: boolean;
  canManageSchedules?: boolean;
  role?: "employee" | "manager" | "tenant_admin";
  hiringDate?: Date | null;
  profilePictureUrl?: string | null;
  identityDocumentType?: "PASSPORT" | "NATIONAL_ID" | "OTHER" | null;
  identityDocumentNumber?: string | null;
  identityDocumentUrl?: string | null;
  managerViewScope?: "OWN_TEAM" | "ALL_EMPLOYEES" | null;
  passwordHash?: string;
  pinHash?: string;
}

/** Location update payload for storage layer */
export interface LocationUpdateData {
  name?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  radius?: number;
}
