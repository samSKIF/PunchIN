/**
 * Authentication Service
 * @module services/AuthService
 * 
 * Provides authentication validation logic for different user types.
 */
import { storage } from "../storage";
import { verifyPassword, verifyPin } from "../auth";
import type { User } from "../../shared/schema";
import type { AdminLoginResult, EmployeeLoginResult, AuthMethodsResult } from "./auth-types";
import { UnauthorizedError, ForbiddenError } from "../middleware/errorHandler";

export type { AdminLoginResult, EmployeeLoginResult, AuthMethodsResult };

/**
 * Validates super admin login credentials.
 * @param username - The super admin username
 * @param password - The super admin password
 * @returns The authenticated user
 * @throws UnauthorizedError if credentials invalid
 * @throws ForbiddenError if not super admin or account inactive
 */
export async function validateSuperAdminLogin(username: string, password: string): Promise<User> {
  const user = await storage.getUserByUsername(username);
  
  if (!user || !user.passwordHash) {
    throw new UnauthorizedError("Invalid credentials");
  }
  
  const isValidPassword = await verifyPassword(password, user.passwordHash);
  if (!isValidPassword) {
    throw new UnauthorizedError("Invalid credentials");
  }
  
  if (user.role !== "super_admin") {
    throw new ForbiddenError("Super admin access required");
  }
  
  if (!user.isActive) {
    throw new ForbiddenError("Account is inactive");
  }
  
  return user;
}

/**
 * Validates tenant admin or manager login credentials.
 * @param email - The admin email address
 * @param password - The admin password
 * @returns Object containing the authenticated user and their tenant
 * @throws UnauthorizedError if credentials invalid
 * @throws ForbiddenError if not admin/manager or account inactive
 */
export async function validateAdminLogin(email: string, password: string): Promise<AdminLoginResult> {
  const user = await storage.getUserByEmail(email);
  
  if (!user || !user.passwordHash) {
    throw new UnauthorizedError("Invalid credentials");
  }
  
  const isValidPassword = await verifyPassword(password, user.passwordHash);
  if (!isValidPassword) {
    throw new UnauthorizedError("Invalid credentials");
  }
  
  if (user.role !== "tenant_admin" && user.role !== "manager") {
    throw new ForbiddenError("Admin access required");
  }
  
  if (!user.isActive) {
    throw new ForbiddenError("Account is inactive");
  }
  
  const tenant = user.tenantId ? await storage.getTenant(user.tenantId) ?? null : null;
  
  return { user, tenant };
}

/**
 * Validates employee login using company code, username, and PIN.
 * @param companyCode - The tenant's company code
 * @param username - The employee's username
 * @param pin - The employee's 4-digit PIN
 * @returns Object containing the authenticated user and their tenant
 * @throws UnauthorizedError if company code invalid or credentials wrong
 * @throws ForbiddenError if account inactive
 */
export async function validateEmployeeLogin(
  companyCode: string,
  username: string,
  pin: string
): Promise<EmployeeLoginResult> {
  const tenant = await storage.getTenantByCompanyCode(companyCode);
  
  if (!tenant) {
    throw new UnauthorizedError("Invalid company code, username or PIN. Please try again.");
  }
  
  const user = await storage.getUserByTenantAndUsername(tenant.id, username);
  
  if (!user || !user.pinHash) {
    throw new UnauthorizedError("Invalid company code, username or PIN. Please try again.");
  }
  
  const isValidPin = await verifyPin(pin, user.pinHash);
  if (!isValidPin) {
    throw new UnauthorizedError("Invalid company code, username or PIN. Please try again.");
  }
  
  if (!user.isActive) {
    throw new ForbiddenError("Account is inactive");
  }
  
  return { user, tenant };
}

/**
 * Validates employee login using company code, username, and password.
 * @param companyCode - The tenant's company code
 * @param username - The employee's username
 * @param password - The employee's password
 * @returns Object containing the authenticated user and their tenant
 * @throws UnauthorizedError if company code invalid or credentials wrong
 * @throws ForbiddenError if account inactive
 */
export async function validateEmployeePasswordLogin(
  companyCode: string,
  username: string,
  password: string
): Promise<EmployeeLoginResult> {
  const tenant = await storage.getTenantByCompanyCode(companyCode);
  
  if (!tenant) {
    throw new UnauthorizedError("Invalid company code, username or password. Please try again.");
  }
  
  const user = await storage.getUserByTenantAndUsername(tenant.id, username);
  
  if (!user || !user.passwordHash) {
    throw new UnauthorizedError("Invalid company code, username or password. Please try again.");
  }
  
  const isValidPassword = await verifyPassword(password, user.passwordHash);
  if (!isValidPassword) {
    throw new UnauthorizedError("Invalid company code, username or password. Please try again.");
  }
  
  if (!user.isActive) {
    throw new ForbiddenError("Account is inactive");
  }
  
  return { user, tenant };
}

/**
 * Checks which authentication methods are available for a user.
 * @param companyCode - The tenant's company code
 * @param username - The user's username
 * @returns Object indicating which auth methods are configured
 */
export async function checkAuthMethods(
  companyCode: string,
  username: string
): Promise<AuthMethodsResult> {
  const tenant = await storage.getTenantByCompanyCode(companyCode);
  
  if (!tenant) {
    return { hasPin: false, hasPassword: false, hasWebauthn: false };
  }
  
  const user = await storage.getUserByTenantAndUsername(tenant.id, username);
  
  if (!user) {
    return { hasPin: false, hasPassword: false, hasWebauthn: false };
  }
  
  const hasWebauthn = await storage.hasUserWebauthnCredentials(user.id);
  
  return {
    hasPin: !!user.pinHash,
    hasPassword: !!user.passwordHash,
    hasWebauthn,
  };
}
