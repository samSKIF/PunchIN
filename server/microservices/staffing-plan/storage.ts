import { db } from "../../db";
import { staffingPlans, skillRoles, locations } from "@shared/schema";
import { eq, and, isNull } from "drizzle-orm";
import type { InsertStaffingPlan, DayOfWeek } from "@shared/schema";
import type { StaffingPlanWithDetails, StaffingPlanFilters } from "./types";

/**
 * Creates a new staffing plan entry
 * @param data - Staffing plan data to insert
 * @returns The created staffing plan
 */
export async function createPlan(data: InsertStaffingPlan) {
  const [plan] = await db.insert(staffingPlans).values(data).returning();
  return plan;
}

/**
 * Gets a staffing plan by ID with skill role and location details
 * @param planId - Plan ID
 * @param tenantId - Tenant ID for isolation
 * @returns Staffing plan with details or null
 */
export async function getPlanById(
  planId: string,
  tenantId: string
): Promise<StaffingPlanWithDetails | null> {
  const plan = await db.query.staffingPlans.findFirst({
    where: and(eq(staffingPlans.id, planId), eq(staffingPlans.tenantId, tenantId)),
    with: { skillRole: true, location: true },
  });
  return plan as StaffingPlanWithDetails | null;
}

/**
 * Lists all staffing plans for a tenant with optional filters
 * @param tenantId - Tenant ID
 * @param filters - Optional filters
 * @returns Array of staffing plans with details
 */
export async function listPlans(
  tenantId: string,
  filters?: StaffingPlanFilters
): Promise<StaffingPlanWithDetails[]> {
  const conditions = [eq(staffingPlans.tenantId, tenantId)];
  
  if (filters?.locationId) {
    conditions.push(eq(staffingPlans.locationId, filters.locationId));
  }
  if (filters?.skillRoleId) {
    conditions.push(eq(staffingPlans.skillRoleId, filters.skillRoleId));
  }
  if (filters?.dayOfWeek) {
    conditions.push(eq(staffingPlans.dayOfWeek, filters.dayOfWeek));
  }
  if (filters?.isActive !== undefined) {
    conditions.push(eq(staffingPlans.isActive, filters.isActive));
  }
  
  const plans = await db.query.staffingPlans.findMany({
    where: and(...conditions),
    with: { skillRole: true, location: true },
    orderBy: (p, { asc }) => [asc(p.dayOfWeek), asc(p.startTime)],
  });
  
  return plans as StaffingPlanWithDetails[];
}

/**
 * Updates a staffing plan
 * @param planId - Plan ID to update
 * @param tenantId - Tenant ID for isolation
 * @param data - Partial update data
 * @returns Updated plan or null
 */
export async function updatePlan(
  planId: string,
  tenantId: string,
  data: Partial<InsertStaffingPlan>
) {
  const [updated] = await db
    .update(staffingPlans)
    .set(data)
    .where(and(eq(staffingPlans.id, planId), eq(staffingPlans.tenantId, tenantId)))
    .returning();
  return updated || null;
}

/**
 * Deletes a staffing plan
 * @param planId - Plan ID
 * @param tenantId - Tenant ID for isolation
 * @returns True if deleted
 */
export async function deletePlan(planId: string, tenantId: string): Promise<boolean> {
  const result = await db
    .delete(staffingPlans)
    .where(and(eq(staffingPlans.id, planId), eq(staffingPlans.tenantId, tenantId)))
    .returning({ id: staffingPlans.id });
  return result.length > 0;
}

/**
 * Checks if a staffing plan name is unique within a tenant
 * @param tenantId - Tenant ID
 * @param name - Plan name
 * @param excludeId - Optional ID to exclude (for updates)
 * @returns True if unique
 */
export async function isNameUnique(
  tenantId: string,
  name: string,
  excludeId?: string
): Promise<boolean> {
  const existing = await db.query.staffingPlans.findFirst({
    where: and(eq(staffingPlans.tenantId, tenantId), eq(staffingPlans.name, name)),
  });
  return !existing || existing.id === excludeId;
}

/**
 * Gets all plans for a specific day of week
 * @param tenantId - Tenant ID
 * @param dayOfWeek - Day of week to filter
 * @returns Array of staffing plans for that day
 */
export async function getPlansByDay(
  tenantId: string,
  dayOfWeek: DayOfWeek
): Promise<StaffingPlanWithDetails[]> {
  const plans = await db.query.staffingPlans.findMany({
    where: and(
      eq(staffingPlans.tenantId, tenantId),
      eq(staffingPlans.dayOfWeek, dayOfWeek),
      eq(staffingPlans.isActive, true)
    ),
    with: { skillRole: true, location: true },
    orderBy: (p, { asc }) => [asc(p.startTime)],
  });
  return plans as StaffingPlanWithDetails[];
}

/**
 * Checks if a staffing plan with the same business key already exists
 * Business key: locationId + dayOfWeek + skillRoleId + startTime + endTime
 * @param tenantId - Tenant ID
 * @param locationId - Location ID (null for all locations)
 * @param dayOfWeek - Day of week
 * @param skillRoleId - Skill role ID
 * @param startTime - Start time
 * @param endTime - End time
 * @param excludeId - Optional ID to exclude (for updates)
 * @returns True if a duplicate exists
 */
export async function existsByBusinessKey(
  tenantId: string,
  locationId: string | null,
  dayOfWeek: DayOfWeek,
  skillRoleId: string,
  startTime: string,
  endTime: string,
  excludeId?: string
): Promise<boolean> {
  const conditions = [
    eq(staffingPlans.tenantId, tenantId),
    eq(staffingPlans.dayOfWeek, dayOfWeek),
    eq(staffingPlans.skillRoleId, skillRoleId),
    eq(staffingPlans.startTime, startTime),
    eq(staffingPlans.endTime, endTime),
  ];
  // Handle null locationId explicitly - must match null exactly
  if (locationId === null) {
    conditions.push(isNull(staffingPlans.locationId));
  } else {
    conditions.push(eq(staffingPlans.locationId, locationId));
  }
  const existing = await db.query.staffingPlans.findFirst({ where: and(...conditions) });
  return !!existing && existing.id !== excludeId;
}
