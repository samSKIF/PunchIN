/**
 * Authentication Service Types
 * @module services/auth-types
 */
import type { User, Tenant } from "../../shared/schema";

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
