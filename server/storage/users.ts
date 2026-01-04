/**
 * User Storage Operations
 * @module storage/users
 */
import { users, type User, type InsertUser } from "@shared/schema";
import { db } from "../db";
import { eq, and, or, desc, sql } from "drizzle-orm";

/**
 * Get a user by ID
 */
export async function getUser(id: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.id, id));
  return user || undefined;
}

/**
 * Get a user by username
 */
export async function getUserByUsername(username: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.username, username));
  return user || undefined;
}

/**
 * Get a user by email
 */
export async function getUserByEmail(email: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return user || undefined;
}

/**
 * Get a user by tenant ID and username (case-insensitive)
 */
export async function getUserByTenantAndUsername(tenantId: string, username: string): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(
    and(eq(users.tenantId, tenantId), sql`LOWER(${users.username}) = LOWER(${username})`)
  );
  return user || undefined;
}

/**
 * Get all employees and managers for a tenant
 */
export async function getUsersByTenant(tenantId: string): Promise<User[]> {
  return db.select().from(users).where(
    and(
      eq(users.tenantId, tenantId),
      or(eq(users.role, "employee"), eq(users.role, "manager"))
    )
  ).orderBy(desc(users.createdAt));
}

/**
 * Get managers and employees by tenant
 */
export async function getManagersAndEmployeesByTenant(tenantId: string): Promise<User[]> {
  return db.select().from(users).where(
    and(
      eq(users.tenantId, tenantId),
      or(eq(users.role, "employee"), eq(users.role, "manager"))
    )
  ).orderBy(desc(users.createdAt));
}

/**
 * Get the tenant admin user
 */
export async function getTenantAdmin(tenantId: string): Promise<User | undefined> {
  const [admin] = await db.select().from(users).where(
    and(eq(users.tenantId, tenantId), eq(users.role, "tenant_admin"))
  );
  return admin || undefined;
}

/**
 * Create a new user
 */
export async function createUser(user: InsertUser): Promise<User> {
  const [created] = await db.insert(users).values(user).returning();
  return created;
}

/**
 * Update a user
 */
export async function updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined> {
  const [updated] = await db.update(users).set(user).where(eq(users.id, id)).returning();
  return updated || undefined;
}

/**
 * Delete a user
 */
export async function deleteUser(id: string): Promise<boolean> {
  await db.delete(users).where(eq(users.id, id));
  return true;
}
