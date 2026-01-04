/**
 * Authentication Service
 * @module services/AuthService
 * 
 * Provides authentication validation logic for different user types.
 * Extracts business logic from route handlers for better testability and reusability.
 */
import { storage } from "../storage";
import { verifyPassword, verifyPin } from "../auth";
import type { User, Tenant } from "@shared/schema";

/**
 * Result of a successful admin login
 */
export interface AdminLoginResult {
  user: User;
  tenant: Tenant | null;
}

/**
 * Result of a successful employee login
 */
export interface EmployeeLoginResult {
  user: User;
  tenant: Tenant;
}

/**
 * Available authentication methods for a user
 */
export interface AuthMethodsResult {
  hasPin: boolean;
  hasPassword: boolean;
  hasWebauthn: boolean;
}

/**
 * Validates super admin login credentials.
 * 
 * @param username - The super admin username
 * @param password - The super admin password
 * @returns The authenticated user
 * @throws Error if credentials are invalid, user is not a super admin, or account is inactive
 * 
 * @example
 * ```typescript
 * try {
 *   const user = await validateSuperAdminLogin("admin", "password123");
 *   console.log("Logged in as:", user.username);
 * } catch (error) {
 *   console.error("Login failed:", error.message);
 * }
 * ```
 */
export async function validateSuperAdminLogin(username: string, password: string): Promise<User> {
  const user = await storage.getUserByUsername(username);
  
  if (!user) {
    throw new Error("Invalid credentials");
  }
  
  if (!user.passwordHash) {
    throw new Error("Invalid credentials");
  }
  
  const isValidPassword = await verifyPassword(password, user.passwordHash);
  if (!isValidPassword) {
    throw new Error("Invalid credentials");
  }
  
  if (user.role !== "super_admin") {
    throw new Error("Super admin access required");
  }
  
  if (!user.isActive) {
    throw new Error("Account is inactive");
  }
  
  return user;
}

/**
 * Validates tenant admin or manager login credentials.
 * 
 * @param email - The admin email address
 * @param password - The admin password
 * @returns Object containing the authenticated user and their tenant (if any)
 * @throws Error if credentials are invalid, user is not an admin/manager, or account is inactive
 * 
 * @example
 * ```typescript
 * try {
 *   const { user, tenant } = await validateAdminLogin("admin@company.com", "password123");
 *   console.log("Logged in as:", user.fullName, "for tenant:", tenant?.name);
 * } catch (error) {
 *   console.error("Login failed:", error.message);
 * }
 * ```
 */
export async function validateAdminLogin(email: string, password: string): Promise<AdminLoginResult> {
  const user = await storage.getUserByEmail(email);
  
  if (!user) {
    throw new Error("Invalid credentials");
  }
  
  if (!user.passwordHash) {
    throw new Error("Invalid credentials");
  }
  
  const isValidPassword = await verifyPassword(password, user.passwordHash);
  if (!isValidPassword) {
    throw new Error("Invalid credentials");
  }
  
  if (user.role !== "tenant_admin" && user.role !== "manager") {
    throw new Error("Admin access required");
  }
  
  if (!user.isActive) {
    throw new Error("Account is inactive");
  }
  
  const tenant = user.tenantId ? await storage.getTenant(user.tenantId) ?? null : null;
  
  return { user, tenant };
}

/**
 * Validates employee login using company code, username, and PIN.
 * 
 * @param companyCode - The tenant's company code
 * @param username - The employee's username
 * @param pin - The employee's 4-digit PIN
 * @returns Object containing the authenticated user and their tenant
 * @throws Error if company code is invalid, credentials are wrong, or account is inactive
 * 
 * @example
 * ```typescript
 * try {
 *   const { user, tenant } = await validateEmployeeLogin("ACME", "jsmith", "1234");
 *   console.log("Employee logged in:", user.fullName);
 * } catch (error) {
 *   console.error("Login failed:", error.message);
 * }
 * ```
 */
export async function validateEmployeeLogin(
  companyCode: string,
  username: string,
  pin: string
): Promise<EmployeeLoginResult> {
  const tenant = await storage.getTenantByCompanyCode(companyCode);
  
  if (!tenant) {
    throw new Error("Invalid company code, username or PIN. Please try again.");
  }
  
  const user = await storage.getUserByTenantAndUsername(tenant.id, username);
  
  if (!user) {
    throw new Error("Invalid company code, username or PIN. Please try again.");
  }
  
  if (!user.pinHash) {
    throw new Error("Invalid company code, username or PIN. Please try again.");
  }
  
  const isValidPin = await verifyPin(pin, user.pinHash);
  if (!isValidPin) {
    throw new Error("Invalid company code, username or PIN. Please try again.");
  }
  
  if (!user.isActive) {
    throw new Error("Account is inactive");
  }
  
  return { user, tenant };
}

/**
 * Validates employee login using company code, username, and password.
 * 
 * @param companyCode - The tenant's company code
 * @param username - The employee's username
 * @param password - The employee's password
 * @returns Object containing the authenticated user and their tenant
 * @throws Error if company code is invalid, credentials are wrong, or account is inactive
 * 
 * @example
 * ```typescript
 * try {
 *   const { user, tenant } = await validateEmployeePasswordLogin("ACME", "jsmith", "securePass123");
 *   console.log("Employee logged in:", user.fullName);
 * } catch (error) {
 *   console.error("Login failed:", error.message);
 * }
 * ```
 */
export async function validateEmployeePasswordLogin(
  companyCode: string,
  username: string,
  password: string
): Promise<EmployeeLoginResult> {
  const tenant = await storage.getTenantByCompanyCode(companyCode);
  
  if (!tenant) {
    throw new Error("Invalid company code, username or password. Please try again.");
  }
  
  const user = await storage.getUserByTenantAndUsername(tenant.id, username);
  
  if (!user) {
    throw new Error("Invalid company code, username or password. Please try again.");
  }
  
  if (!user.passwordHash) {
    throw new Error("Invalid company code, username or password. Please try again.");
  }
  
  const isValidPassword = await verifyPassword(password, user.passwordHash);
  if (!isValidPassword) {
    throw new Error("Invalid company code, username or password. Please try again.");
  }
  
  if (!user.isActive) {
    throw new Error("Account is inactive");
  }
  
  return { user, tenant };
}

/**
 * Checks which authentication methods are available for a user.
 * 
 * @param companyCode - The tenant's company code
 * @param username - The user's username
 * @returns Object indicating which auth methods are configured (PIN, password, WebAuthn)
 * 
 * @example
 * ```typescript
 * const methods = await checkAuthMethods("ACME", "jsmith");
 * if (methods.hasWebauthn) {
 *   console.log("User can login with biometrics");
 * }
 * if (methods.hasPin) {
 *   console.log("User can login with PIN");
 * }
 * ```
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
