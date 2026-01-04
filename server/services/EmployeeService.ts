/**
 * Employee Service
 * @module services/EmployeeService
 * 
 * Provides employee management business logic.
 */
import { storage } from "../storage";
import { hashPassword, hashPin, generatePin } from "../auth";
import type { User } from "../../shared/schema";
import { BadRequestError, NotFoundError, ConflictError } from "../middleware/errorHandler";
import {
  DEFAULT_PASSWORD,
  type CreateEmployeeData,
  type UpdateEmployeeData,
  type CreateEmployeeResult,
  type UpdateEmployeeResult,
} from "./employee-types";

export type { CreateEmployeeData, UpdateEmployeeData, CreateEmployeeResult, UpdateEmployeeResult };

/**
 * Creates a new employee for a tenant.
 * @param tenantId - The tenant ID
 * @param data - Employee creation data
 * @returns Created employee with generated credentials
 * @throws BadRequestError if validation fails
 * @throws ConflictError if username already exists
 */
export async function createEmployee(
  tenantId: string,
  data: CreateEmployeeData
): Promise<CreateEmployeeResult> {
  if (!data.fullName || !data.username) {
    throw new BadRequestError("Full name and username are required");
  }

  const role: "employee" | "manager" = 
    (data.role === "manager" || data.canManageSchedules) ? "manager" : "employee";

  if (role === "manager" && !data.email) {
    throw new BadRequestError("Email is required for Manager and Admin roles");
  }

  const existingUser = await storage.getUserByTenantAndUsername(tenantId, data.username);
  if (existingUser) {
    throw new ConflictError("This username is already taken");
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
 * @param tenantId - The tenant ID
 * @param employeeId - The employee ID
 * @param data - Update data
 * @returns Updated employee with new PIN if regenerated
 * @throws NotFoundError if employee not found
 * @throws BadRequestError if validation fails
 * @throws ConflictError if username already exists
 */
export async function updateEmployee(
  tenantId: string,
  employeeId: string,
  data: UpdateEmployeeData
): Promise<UpdateEmployeeResult> {
  const existing = await storage.getUser(employeeId);
  
  if (!existing || existing.tenantId !== tenantId) {
    throw new NotFoundError("Employee");
  }

  const newRole = data.role !== undefined 
    ? data.role 
    : (data.canManageSchedules !== undefined 
        ? (data.canManageSchedules ? "manager" : "employee") 
        : existing.role);

  const finalEmail = data.email !== undefined ? data.email : existing.email;

  if ((newRole === "manager" || newRole === "tenant_admin") && !finalEmail) {
    throw new BadRequestError("Email is required for Manager and Admin roles");
  }

  if (data.username !== undefined && data.username !== existing.username) {
    const existingUser = await storage.getUserByTenantAndUsername(tenantId, data.username);
    if (existingUser) {
      throw new ConflictError("Username already exists in this company");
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
    throw new NotFoundError("Employee");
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
 * @param employeeId - The employee ID to validate
 * @param tenantId - The tenant ID the employee should belong to
 * @returns The validated employee
 * @throws NotFoundError if employee not found or doesn't belong to tenant
 */
export async function validateEmployeeAccess(
  employeeId: string,
  tenantId: string
): Promise<User> {
  const employee = await storage.getUser(employeeId);

  if (!employee || employee.tenantId !== tenantId) {
    throw new NotFoundError("Employee");
  }

  return employee;
}
