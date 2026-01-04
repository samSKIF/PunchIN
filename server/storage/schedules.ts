/**
 * Schedule Storage Operations
 * @module storage/schedules
 */
import { 
  schedules, users, locations, skillRoles,
  type Schedule, type InsertSchedule, type User, type SkillRole, type Location 
} from "@shared/schema";
import { db } from "../db";
import { eq, and, desc, sql, inArray, gte, lte } from "drizzle-orm";

/**
 * Get schedules by user ID
 */
export async function getSchedulesByUser(userId: string): Promise<Schedule[]> {
  return db.select().from(schedules).where(eq(schedules.userId, userId)).orderBy(desc(schedules.startTime));
}

/**
 * Get schedules by tenant ID
 */
export async function getSchedulesByTenant(tenantId: string): Promise<Schedule[]> {
  return db.select().from(schedules).where(eq(schedules.tenantId, tenantId)).orderBy(desc(schedules.startTime));
}

/**
 * Get upcoming published shifts for a user
 */
export async function getUpcomingShiftsForUser(userId: string): Promise<Array<Schedule & { location: Location | null; skillRole: SkillRole | null }>> {
  const now = new Date();
  const results = await db.select({ schedule: schedules, location: locations, skillRole: skillRoles })
    .from(schedules)
    .leftJoin(locations, eq(schedules.locationId, locations.id))
    .leftJoin(skillRoles, eq(schedules.skillRoleId, skillRoles.id))
    .where(and(eq(schedules.userId, userId), eq(schedules.isPublished, true), sql`${schedules.startTime} >= ${now}`))
    .orderBy(schedules.startTime)
    .limit(20);

  return results.map(r => ({ ...r.schedule, location: r.location, skillRole: r.skillRole }));
}

/**
 * Get current active shift for a user at a location
 */
export async function getActiveShiftForUser(userId: string, locationId: string): Promise<Schedule | null> {
  const now = new Date();
  const results = await db.select().from(schedules)
    .where(and(
      eq(schedules.userId, userId),
      eq(schedules.locationId, locationId),
      eq(schedules.isPublished, true),
      sql`${schedules.startTime} <= ${now}`,
      sql`${schedules.endTime} >= ${now}`
    ))
    .limit(1);
  return results[0] || null;
}

/**
 * Create a new schedule
 */
export async function createSchedule(schedule: InsertSchedule): Promise<Schedule> {
  const [created] = await db.insert(schedules).values(schedule).returning();
  return created;
}

/**
 * Get schedules for a location within a date range
 */
export async function getSchedulesByLocationAndDateRange(
  locationId: string, startDate: Date, endDate: Date
): Promise<Array<Schedule & { user: User | null; skillRole: SkillRole | null }>> {
  const results = await db.select({ schedule: schedules, user: users, skillRole: skillRoles })
    .from(schedules)
    .leftJoin(users, eq(schedules.userId, users.id))
    .leftJoin(skillRoles, eq(schedules.skillRoleId, skillRoles.id))
    .where(and(eq(schedules.locationId, locationId), sql`${schedules.startTime} >= ${startDate}`, sql`${schedules.startTime} < ${endDate}`))
    .orderBy(schedules.startTime);

  return results.map(r => ({ ...r.schedule, user: r.user, skillRole: r.skillRole }));
}

/**
 * Get schedules for a user within a date range
 */
export async function getSchedulesByUserAndDateRange(userId: string, startDate: Date, endDate: Date): Promise<Schedule[]> {
  return db.select().from(schedules)
    .where(and(eq(schedules.userId, userId), sql`${schedules.startTime} >= ${startDate}`, sql`${schedules.startTime} < ${endDate}`))
    .orderBy(schedules.startTime);
}

/**
 * Get a schedule by ID
 */
export async function getSchedule(id: string): Promise<Schedule | undefined> {
  const [schedule] = await db.select().from(schedules).where(eq(schedules.id, id));
  return schedule || undefined;
}

/**
 * Update a schedule
 */
export async function updateSchedule(id: string, schedule: Partial<InsertSchedule>): Promise<Schedule | undefined> {
  const [updated] = await db.update(schedules).set(schedule).where(eq(schedules.id, id)).returning();
  return updated || undefined;
}

/**
 * Delete a schedule
 */
export async function deleteSchedule(id: string): Promise<boolean> {
  await db.delete(schedules).where(eq(schedules.id, id));
  return true;
}

/**
 * Publish multiple schedules
 */
export async function publishSchedules(scheduleIds: string[]): Promise<void> {
  if (scheduleIds.length === 0) return;
  await db.update(schedules).set({ isPublished: true }).where(inArray(schedules.id, scheduleIds));
}

/**
 * Count unpublished schedules for a location in a date range
 */
export async function countUnpublishedSchedules(locationId: string, startDate: Date, endDate: Date): Promise<number> {
  const result = await db.select({ count: sql<number>`count(*)` })
    .from(schedules)
    .where(and(eq(schedules.locationId, locationId), eq(schedules.isPublished, false), sql`${schedules.startTime} >= ${startDate}`, sql`${schedules.startTime} < ${endDate}`));
  return Number(result[0]?.count ?? 0);
}

/**
 * Get schedules for a date range with full join data
 */
export async function getSchedulesForDateRange(
  tenantId: string, startDate: Date, endDate: Date
): Promise<Array<Schedule & { user: User | null; skillRole: SkillRole | null; location: Location | null }>> {
  const schedulesData = await db.select()
    .from(schedules)
    .leftJoin(users, eq(schedules.userId, users.id))
    .leftJoin(skillRoles, eq(schedules.skillRoleId, skillRoles.id))
    .leftJoin(locations, eq(schedules.locationId, locations.id))
    .where(and(eq(schedules.tenantId, tenantId), gte(schedules.startTime, startDate), lte(schedules.startTime, endDate)))
    .orderBy(schedules.startTime);

  return schedulesData.map(row => ({
    ...row.schedules,
    user: row.users || null,
    skillRole: row.skill_roles || null,
    location: row.locations || null,
  }));
}
