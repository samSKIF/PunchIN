/**
 * Skill Role Storage Operations
 * @module storage/skills
 */
import { 
  skillRoles, userSkillRoles, users, shiftTemplates,
  type SkillRole, type InsertSkillRole,
  type UserSkillRole, type InsertUserSkillRole,
  type User, type ShiftTemplate, type InsertShiftTemplate
} from "@shared/schema";
import { db } from "../db";
import { eq, and, or, inArray } from "drizzle-orm";

/**
 * Get all skill roles for a tenant
 */
export async function getSkillRolesByTenant(tenantId: string): Promise<SkillRole[]> {
  return db.select().from(skillRoles).where(eq(skillRoles.tenantId, tenantId)).orderBy(skillRoles.name);
}

/**
 * Get a skill role by ID
 */
export async function getSkillRole(id: string): Promise<SkillRole | undefined> {
  const [role] = await db.select().from(skillRoles).where(eq(skillRoles.id, id));
  return role || undefined;
}

/**
 * Create a new skill role
 */
export async function createSkillRole(skillRole: InsertSkillRole): Promise<SkillRole> {
  const [created] = await db.insert(skillRoles).values(skillRole).returning();
  return created;
}

/**
 * Update a skill role
 */
export async function updateSkillRole(id: string, skillRole: Partial<InsertSkillRole>): Promise<SkillRole | undefined> {
  const [updated] = await db.update(skillRoles).set(skillRole).where(eq(skillRoles.id, id)).returning();
  return updated || undefined;
}

/**
 * Delete a skill role
 */
export async function deleteSkillRole(id: string): Promise<boolean> {
  await db.delete(skillRoles).where(eq(skillRoles.id, id));
  return true;
}

/**
 * Get user skill roles with skill role data
 */
export async function getUserSkillRoles(userId: string): Promise<Array<UserSkillRole & { skillRole: SkillRole }>> {
  const results = await db.select({ userSkillRole: userSkillRoles, skillRole: skillRoles })
    .from(userSkillRoles)
    .innerJoin(skillRoles, eq(userSkillRoles.skillRoleId, skillRoles.id))
    .where(eq(userSkillRoles.userId, userId));

  return results.map(r => ({ ...r.userSkillRole, skillRole: r.skillRole }));
}

/**
 * Add a skill role to a user
 */
export async function addUserSkillRole(userSkillRole: InsertUserSkillRole): Promise<UserSkillRole> {
  const [created] = await db.insert(userSkillRoles).values(userSkillRole).returning();
  return created;
}

/**
 * Remove a skill role from a user
 */
export async function removeUserSkillRole(userId: string, skillRoleId: string): Promise<boolean> {
  await db.delete(userSkillRoles).where(and(eq(userSkillRoles.userId, userId), eq(userSkillRoles.skillRoleId, skillRoleId)));
  return true;
}

/**
 * Set all skill roles for a user (replaces existing)
 */
export async function setUserSkillRoles(userId: string, skillRoleIds: string[]): Promise<void> {
  await db.delete(userSkillRoles).where(eq(userSkillRoles.userId, userId));
  
  if (skillRoleIds.length > 0) {
    await db.insert(userSkillRoles).values(skillRoleIds.map(skillRoleId => ({ userId, skillRoleId })));
  }
}

/**
 * Get employees with their skill role IDs
 */
export async function getEmployeesWithSkillRoles(tenantId: string): Promise<Array<{ user: User; skillRoleIds: string[] }>> {
  const employeesList = await db.select().from(users)
    .where(and(eq(users.tenantId, tenantId), eq(users.isActive, true), or(eq(users.role, "employee"), eq(users.role, "manager"))));

  const userIds = employeesList.map(e => e.id);
  if (userIds.length === 0) return [];

  const assignments = await db.select({ userId: userSkillRoles.userId, skillRoleId: userSkillRoles.skillRoleId })
    .from(userSkillRoles)
    .where(inArray(userSkillRoles.userId, userIds));

  const skillRoleMap = new Map<string, string[]>();
  for (const a of assignments) {
    const existing = skillRoleMap.get(a.userId) || [];
    existing.push(a.skillRoleId);
    skillRoleMap.set(a.userId, existing);
  }

  return employeesList.map(emp => ({ user: emp, skillRoleIds: skillRoleMap.get(emp.id) || [] }));
}

/**
 * Get all shift templates for a tenant
 */
export async function getShiftTemplatesByTenant(tenantId: string): Promise<ShiftTemplate[]> {
  return db.select().from(shiftTemplates).where(eq(shiftTemplates.tenantId, tenantId)).orderBy(shiftTemplates.name);
}

/**
 * Get a shift template by ID
 */
export async function getShiftTemplate(id: string): Promise<ShiftTemplate | undefined> {
  const [template] = await db.select().from(shiftTemplates).where(eq(shiftTemplates.id, id));
  return template || undefined;
}

/**
 * Create a new shift template
 */
export async function createShiftTemplate(shiftTemplate: InsertShiftTemplate): Promise<ShiftTemplate> {
  const [created] = await db.insert(shiftTemplates).values(shiftTemplate).returning();
  return created;
}

/**
 * Update a shift template
 */
export async function updateShiftTemplate(id: string, shiftTemplate: Partial<InsertShiftTemplate>): Promise<ShiftTemplate | undefined> {
  const [updated] = await db.update(shiftTemplates).set(shiftTemplate).where(eq(shiftTemplates.id, id)).returning();
  return updated || undefined;
}

/**
 * Delete a shift template
 */
export async function deleteShiftTemplate(id: string): Promise<boolean> {
  await db.delete(shiftTemplates).where(eq(shiftTemplates.id, id));
  return true;
}
