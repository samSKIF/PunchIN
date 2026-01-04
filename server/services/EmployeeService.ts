/**
 * Employee Service
 * @module services/EmployeeService
 * 
 * Provides employee management business logic.
 * Extracts operations from route handlers for better testability and reusability.
 */
import { storage } from "../storage";
import { hashPassword, hashPin, generatePin } from "../auth";
import type { User, IdentityDocumentType, ManagerViewScope } from "@shared/schema";

const DEFAULT_PASSWORD = "123456";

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

/**
 * Creates a new employee for a tenant.
 * 
 * - Validates required fields (fullName, username)
 * - Checks username uniqueness within the tenant
 * - Requires email for manager roles
 * - Generates PIN for employees or sets default password for managers
 * - Sets up default availability for all days
 * 
 * @param tenantId - The tenant ID to create the employee under
 * @param data - The employee creation data
 * @returns Object containing the created employee and generated credentials
 * @throws Error if validation fails or username already exists
 * 
 * @example
 * ```typescript
 * try {
 *   const result = await createEmployee("tenant-123", {
 *     fullName: "John Smith",
 *     username: "jsmith",
 *     role: "employee"
 *   });
 *   console.log("Created employee:", result.employee.fullName);
 *   if (result.generatedPin) {
 *     console.log("PIN:", result.generatedPin);
 *   }
 * } catch (error) {
 *   console.error("Failed to create employee:", error.message);
 * }
 * ```
 */
export async function createEmployee(
  tenantId: string,
  data: CreateEmployeeData
): Promise<CreateEmployeeResult> {
  if (!data.fullName || !data.username) {
    throw new Error("Full name and username are required");
  }

  const role: "employee" | "manager" = 
    (data.role === "manager" || data.canManageSchedules) ? "manager" : "employee";

  if (role === "manager" && !data.email) {
    throw new Error("Email is required for Manager and Admin roles");
  }

  const existingUser = await storage.getUserByTenantAndUsername(tenantId, data.username);
  if (existingUser) {
    throw new Error("This username is already taken");
  }

  const pin = role !== "manager" ? generatePin() : null;

  const employee = await storage.createUser({
    tenantId,
    username: data.username,
    fullName: data.fullName,
    email: data.email || null,
    phone: data.phone || null,
    pinHash: pin ? await hashPin(pin) : null,
    passwordHash: role === "manager" ? await hashPassword(DEFAULT_PASSWORD) : null,
    role,
    isActive: true,
    jobTitle: data.jobTitle || null,
    hourlyRate: data.hourlyRate ?? null,
    maxWeeklyHours: data.maxWeeklyHours ?? 40.0,
    overtimeAllowed: data.overtimeAllowed || false,
    canEditOwnTimesheets: data.canEditOwnTimesheets || false,
    canManageSchedules: role === "manager" ? true : (data.canManageSchedules || false),
    hiringDate: data.hiringDate || null,
    profilePictureUrl: data.profilePictureUrl || null,
    identityDocumentType: data.identityDocumentType || null,
    identityDocumentNumber: data.identityDocumentNumber || null,
    identityDocumentUrl: data.identityDocumentUrl || null,
    managerViewScope: role === "manager" ? (data.managerViewScope || "OWN_TEAM") : null,
  });

  const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
  await storage.setEmployeeAvailability(
    employee.id,
    days.map(d => ({
      userId: employee.id,
      dayOfWeek: d,
      isAvailable: true,
      startTime: "00:00",
      endTime: "23:59",
    }))
  );

  const result: CreateEmployeeResult = { employee };
  
  if (role === "manager") {
    result.defaultPassword = DEFAULT_PASSWORD;
    result.message = "Manager created with default password.";
  } else if (pin) {
    result.generatedPin = pin;
  }

  return result;
}

/**
 * Updates an existing employee.
 * 
 * - Validates the employee exists and belongs to the tenant
 * - Checks username uniqueness if being changed
 * - Requires email for manager/admin roles
 * - Handles password updates and PIN regeneration
 * - Updates skill role assignments if provided
 * 
 * @param tenantId - The tenant ID the employee belongs to
 * @param employeeId - The ID of the employee to update
 * @param data - The update data
 * @returns Object containing the updated employee and new PIN if regenerated
 * @throws Error if employee not found, validation fails, or username already exists
 * 
 * @example
 * ```typescript
 * try {
 *   const result = await updateEmployee("tenant-123", "emp-456", {
 *     fullName: "John A. Smith",
 *     role: "manager",
 *     email: "john@company.com"
 *   });
 *   console.log("Updated employee:", result.employee.fullName);
 * } catch (error) {
 *   console.error("Failed to update employee:", error.message);
 * }
 * ```
 */
export async function updateEmployee(
  tenantId: string,
  employeeId: string,
  data: UpdateEmployeeData
): Promise<UpdateEmployeeResult> {
  const existing = await storage.getUser(employeeId);
  
  if (!existing || existing.tenantId !== tenantId) {
    throw new Error("Employee not found");
  }

  const newRole = data.role !== undefined 
    ? data.role 
    : (data.canManageSchedules !== undefined 
        ? (data.canManageSchedules ? "manager" : "employee") 
        : existing.role);

  const finalEmail = data.email !== undefined ? data.email : existing.email;

  if ((newRole === "manager" || newRole === "tenant_admin") && !finalEmail) {
    throw new Error("Email is required for Manager and Admin roles");
  }

  if (data.username !== undefined && data.username !== existing.username) {
    const existingUser = await storage.getUserByTenantAndUsername(tenantId, data.username);
    if (existingUser) {
      throw new Error("Username already exists in this company");
    }
  }

  const updates: Record<string, unknown> = {};

  if (data.fullName !== undefined) updates.fullName = data.fullName;
  if (data.username !== undefined) updates.username = data.username;
  if (data.email !== undefined) updates.email = data.email || null;
  if (data.phone !== undefined) updates.phone = data.phone || null;
  if (data.isActive !== undefined) updates.isActive = data.isActive;
  if (data.jobTitle !== undefined) updates.jobTitle = data.jobTitle || null;
  if (data.hourlyRate !== undefined) updates.hourlyRate = data.hourlyRate ?? null;
  if (data.maxWeeklyHours !== undefined) updates.maxWeeklyHours = data.maxWeeklyHours ?? 40.0;
  if (data.overtimeAllowed !== undefined) updates.overtimeAllowed = data.overtimeAllowed;
  if (data.canEditOwnTimesheets !== undefined) updates.canEditOwnTimesheets = data.canEditOwnTimesheets;
  if (data.hiringDate !== undefined) updates.hiringDate = data.hiringDate || null;
  if (data.profilePictureUrl !== undefined) updates.profilePictureUrl = data.profilePictureUrl || null;
  if (data.identityDocumentType !== undefined) updates.identityDocumentType = data.identityDocumentType || null;
  if (data.identityDocumentNumber !== undefined) updates.identityDocumentNumber = data.identityDocumentNumber || null;
  if (data.identityDocumentUrl !== undefined) updates.identityDocumentUrl = data.identityDocumentUrl || null;
  if (data.managerViewScope !== undefined) updates.managerViewScope = data.managerViewScope || "OWN_TEAM";

  if (data.role !== undefined) {
    updates.role = data.role;
    if (data.role === "manager") {
      updates.canManageSchedules = true;
    }
  } else if (data.canManageSchedules !== undefined) {
    updates.canManageSchedules = data.canManageSchedules;
    updates.role = data.canManageSchedules ? "manager" : "employee";
  }

  if (data.password) {
    updates.passwordHash = await hashPassword(data.password);
  }

  let newPin: string | null = null;
  if (data.regeneratePin) {
    newPin = generatePin();
    updates.pinHash = await hashPin(newPin);
  }

  const employee = await storage.updateUser(employeeId, updates);
  
  if (!employee) {
    throw new Error("Failed to update employee");
  }

  if (Array.isArray(data.skillRoleIds)) {
    await storage.setUserSkillRoles(employeeId, data.skillRoleIds);
  }

  const result: UpdateEmployeeResult = { employee };
  if (newPin) {
    result.generatedPin = newPin;
  }

  return result;
}

/**
 * Validates that an employee exists and belongs to the specified tenant.
 * 
 * @param employeeId - The employee ID to validate
 * @param tenantId - The tenant ID the employee should belong to
 * @returns The validated employee
 * @throws Error if employee not found or doesn't belong to tenant
 * 
 * @example
 * ```typescript
 * try {
 *   const employee = await validateEmployeeAccess("emp-456", "tenant-123");
 *   console.log("Employee validated:", employee.fullName);
 * } catch (error) {
 *   console.error("Access denied:", error.message);
 * }
 * ```
 */
export async function validateEmployeeAccess(
  employeeId: string,
  tenantId: string
): Promise<User> {
  const employee = await storage.getUser(employeeId);

  if (!employee) {
    throw new Error("Employee not found");
  }

  if (employee.tenantId !== tenantId) {
    throw new Error("Employee not found");
  }

  return employee;
}
