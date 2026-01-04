/**
 * Time Entry Storage Operations
 * @module storage/time-entries
 */
import { 
  timeEntries, users, locations,
  type TimeEntry, type InsertTimeEntry, type User, type Location 
} from "@shared/schema";
import { db } from "../db";
import { eq, and, desc, sql, gte, lte } from "drizzle-orm";

/**
 * Get a time entry by ID
 */
export async function getTimeEntry(id: string): Promise<TimeEntry | undefined> {
  const [entry] = await db.select().from(timeEntries).where(eq(timeEntries.id, id));
  return entry || undefined;
}

/**
 * Get recent time entries for a user
 */
export async function getTimeEntriesByUser(userId: string, limit: number = 10): Promise<TimeEntry[]> {
  return db.select().from(timeEntries)
    .where(eq(timeEntries.userId, userId))
    .orderBy(desc(timeEntries.clockInTime))
    .limit(limit);
}

/**
 * Get the current active time entry for a user (clocked in or on break)
 */
export async function getCurrentTimeEntry(userId: string): Promise<TimeEntry | undefined> {
  const entries = await db.select().from(timeEntries)
    .where(and(eq(timeEntries.userId, userId), eq(timeEntries.status, "clocked_in")))
    .orderBy(desc(timeEntries.clockInTime))
    .limit(1);
  
  if (entries.length > 0) return entries[0];

  const breakEntries = await db.select().from(timeEntries)
    .where(and(eq(timeEntries.userId, userId), eq(timeEntries.status, "on_break")))
    .orderBy(desc(timeEntries.clockInTime))
    .limit(1);

  return breakEntries[0] || undefined;
}

/**
 * Create a new time entry
 */
export async function createTimeEntry(entry: InsertTimeEntry): Promise<TimeEntry> {
  const [created] = await db.insert(timeEntries).values(entry).returning();
  return created;
}

/**
 * Update a time entry
 */
export async function updateTimeEntry(id: string, entry: Partial<InsertTimeEntry>): Promise<TimeEntry | undefined> {
  const [updated] = await db.update(timeEntries).set(entry).where(eq(timeEntries.id, id)).returning();
  return updated || undefined;
}

/**
 * Get active time entries for a tenant with user and location data
 */
export async function getActiveTimeEntriesForTenant(tenantId: string): Promise<Array<TimeEntry & { user: User; location: Location | null }>> {
  const entries = await db.select({ timeEntry: timeEntries, user: users, location: locations })
    .from(timeEntries)
    .innerJoin(users, eq(timeEntries.userId, users.id))
    .leftJoin(locations, eq(timeEntries.locationId, locations.id))
    .where(and(eq(timeEntries.tenantId, tenantId), sql`${timeEntries.status} IN ('clocked_in', 'on_break')`))
    .orderBy(desc(timeEntries.clockInTime));

  return entries.map(e => ({ ...e.timeEntry, user: e.user, location: e.location }));
}

/**
 * Get time entries for a date range with user and location data
 */
export async function getTimeEntriesForDateRange(
  tenantId: string, startDate: Date, endDate: Date
): Promise<Array<TimeEntry & { user: User; location: Location | null }>> {
  const entries = await db.select()
    .from(timeEntries)
    .leftJoin(users, eq(timeEntries.userId, users.id))
    .leftJoin(locations, eq(timeEntries.locationId, locations.id))
    .where(and(eq(timeEntries.tenantId, tenantId), gte(timeEntries.clockInTime, startDate), lte(timeEntries.clockInTime, endDate)))
    .orderBy(desc(timeEntries.clockInTime));

  return entries.map(row => ({
    ...row.time_entries,
    user: row.users!,
    location: row.locations || null,
  }));
}
