import bcrypt from "bcrypt";
import type { User, UserRole } from "@shared/schema";
import type { Request, Response, NextFunction } from "express";

const SALT_ROUNDS = 10;

// Secure password hashing using bcrypt
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  return bcrypt.compare(password, storedHash);
}

// PIN hashing using bcrypt (4-digit PIN)
export async function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, SALT_ROUNDS);
}

export async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  return bcrypt.compare(pin, storedHash);
}

// Generate random 4-digit PIN
export function generatePin(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

// Session types
declare module "express-session" {
  interface SessionData {
    userId: string;
    role: UserRole;
    tenantId: string | null;
  }
}

// Middleware to check if user is authenticated
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  next();
}

// Middleware to check specific roles
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    if (!req.session.role || !allowedRoles.includes(req.session.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    next();
  };
}

// Get safe user object (without sensitive data)
export function getSafeUser(user: User): Omit<User, "passwordHash" | "pinHash"> {
  const { passwordHash, pinHash, ...safeUser } = user;
  return safeUser;
}

// Middleware to ensure tenant is set in session (for tenant-scoped routes)
export function requireTenant(req: Request, res: Response, next: NextFunction) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Authentication required" });
  }
  if (!req.session.tenantId) {
    return res.status(403).json({ error: "Tenant context required" });
  }
  next();
}

// Helper to verify a resource belongs to the session's tenant
// Returns true if resource is valid and belongs to the tenant
export function verifyTenantAccess(
  resource: { tenantId: string | null } | null | undefined,
  sessionTenantId: string | null | undefined
): boolean {
  if (!resource) return false;
  if (!sessionTenantId) return false;
  return resource.tenantId === sessionTenantId;
}

// Combined middleware for auth + role + tenant
export function requireRoleWithTenant(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.session.userId) {
      return res.status(401).json({ error: "Authentication required" });
    }
    if (!req.session.role || !allowedRoles.includes(req.session.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    // Super admins don't need tenant context
    if (req.session.role !== "super_admin" && !req.session.tenantId) {
      return res.status(403).json({ error: "Tenant context required" });
    }
    next();
  };
}
