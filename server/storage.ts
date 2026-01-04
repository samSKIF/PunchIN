import { 
  tenants, users, timeEntries, schedules, integrations, locations, skillRoles, userSkillRoles,
  locationOperatingHours, employeeAvailability, webauthnCredentials, shiftTemplates,
  type Tenant, type InsertTenant,
  type User, type InsertUser,
  type TimeEntry, type InsertTimeEntry,
  type Schedule, type InsertSchedule,
  type Integration, type InsertIntegration,
  type Location, type InsertLocation,
  type SkillRole, type InsertSkillRole,
  type UserSkillRole, type InsertUserSkillRole,
  type LocationOperatingHours, type InsertLocationOperatingHours,
  type EmployeeAvailability, type InsertEmployeeAvailability,
  type WebauthnCredential, type InsertWebauthnCredential,
  type ShiftTemplate, type InsertShiftTemplate,
  type DayOfWeek,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, or, inArray, sql, gte, lte } from "drizzle-orm";

export interface IStorage {
  // Tenant operations
  getAllTenants(): Promise<Tenant[]>;
  getTenant(id: string): Promise<Tenant | undefined>;
  getTenantByCompanyCode(companyCode: string): Promise<Tenant | undefined>;
  createTenant(tenant: InsertTenant): Promise<Tenant>;
  updateTenant(id: string, tenant: Partial<InsertTenant>): Promise<Tenant | undefined>;

  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByTenantAndUsername(tenantId: string, username: string): Promise<User | undefined>;
  getUsersByTenant(tenantId: string): Promise<User[]>;
  getManagersAndEmployeesByTenant(tenantId: string): Promise<User[]>;
  getTenantAdmin(tenantId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined>;
  deleteUser(id: string): Promise<boolean>;

  // Time entry operations
  getTimeEntry(id: string): Promise<TimeEntry | undefined>;
  getTimeEntriesByUser(userId: string, limit?: number): Promise<TimeEntry[]>;
  getCurrentTimeEntry(userId: string): Promise<TimeEntry | undefined>;
  getActiveTimeEntriesForTenant(tenantId: string): Promise<Array<TimeEntry & { user: User; location: Location | null }>>;
  createTimeEntry(entry: InsertTimeEntry): Promise<TimeEntry>;
  updateTimeEntry(id: string, entry: Partial<InsertTimeEntry>): Promise<TimeEntry | undefined>;

  // Schedule operations
  getSchedulesByUser(userId: string): Promise<Schedule[]>;
  getSchedulesByTenant(tenantId: string): Promise<Schedule[]>;
  getUpcomingShiftsForUser(userId: string): Promise<Array<Schedule & { location: Location | null; skillRole: SkillRole | null }>>;
  getActiveShiftForUser(userId: string, locationId: string): Promise<Schedule | null>;
  getSchedulesByLocationAndDateRange(locationId: string, startDate: Date, endDate: Date): Promise<Array<Schedule & { user: User | null; skillRole: SkillRole | null }>>;
  getSchedulesByUserAndDateRange(userId: string, startDate: Date, endDate: Date): Promise<Schedule[]>;
  getSchedule(id: string): Promise<Schedule | undefined>;
  createSchedule(schedule: InsertSchedule): Promise<Schedule>;
  updateSchedule(id: string, schedule: Partial<InsertSchedule>): Promise<Schedule | undefined>;
  deleteSchedule(id: string): Promise<boolean>;
  publishSchedules(scheduleIds: string[]): Promise<void>;
  countUnpublishedSchedules(locationId: string, startDate: Date, endDate: Date): Promise<number>;

  // Integration operations
  getIntegrationsByTenant(tenantId: string): Promise<Integration[]>;
  createIntegration(integration: InsertIntegration): Promise<Integration>;

  // Location operations
  getLocationsByTenant(tenantId: string): Promise<Location[]>;
  getLocation(id: string): Promise<Location | undefined>;
  createLocation(location: InsertLocation): Promise<Location>;
  updateLocation(id: string, location: Partial<InsertLocation>): Promise<Location | undefined>;
  deleteLocation(id: string): Promise<boolean>;

  // Skill role operations
  getSkillRolesByTenant(tenantId: string): Promise<SkillRole[]>;
  getSkillRole(id: string): Promise<SkillRole | undefined>;
  createSkillRole(skillRole: InsertSkillRole): Promise<SkillRole>;
  updateSkillRole(id: string, skillRole: Partial<InsertSkillRole>): Promise<SkillRole | undefined>;
  deleteSkillRole(id: string): Promise<boolean>;

  // Shift template operations
  getShiftTemplatesByTenant(tenantId: string): Promise<ShiftTemplate[]>;
  getShiftTemplate(id: string): Promise<ShiftTemplate | undefined>;
  createShiftTemplate(shiftTemplate: InsertShiftTemplate): Promise<ShiftTemplate>;
  updateShiftTemplate(id: string, shiftTemplate: Partial<InsertShiftTemplate>): Promise<ShiftTemplate | undefined>;
  deleteShiftTemplate(id: string): Promise<boolean>;

  // User skill role operations
  getUserSkillRoles(userId: string): Promise<Array<UserSkillRole & { skillRole: SkillRole }>>;
  addUserSkillRole(userSkillRole: InsertUserSkillRole): Promise<UserSkillRole>;
  removeUserSkillRole(userId: string, skillRoleId: string): Promise<boolean>;
  setUserSkillRoles(userId: string, skillRoleIds: string[]): Promise<void>;
  getEmployeesWithSkillRoles(tenantId: string): Promise<Array<{ user: User; skillRoleIds: string[] }>>;

  // Location operating hours operations
  getLocationOperatingHours(locationId: string): Promise<LocationOperatingHours[]>;
  setLocationOperatingHours(locationId: string, hours: InsertLocationOperatingHours[]): Promise<LocationOperatingHours[]>;

  // Employee availability operations
  getEmployeeAvailability(userId: string): Promise<EmployeeAvailability[]>;
  setEmployeeAvailability(userId: string, availability: InsertEmployeeAvailability[]): Promise<EmployeeAvailability[]>;

  // WebAuthn credential operations
  getWebauthnCredentialsByUser(userId: string): Promise<WebauthnCredential[]>;
  getWebauthnCredentialByCredentialId(credentialId: string): Promise<WebauthnCredential | undefined>;
  createWebauthnCredential(credential: InsertWebauthnCredential): Promise<WebauthnCredential>;
  updateWebauthnCredentialCounter(id: string, counter: number): Promise<void>;
  deleteWebauthnCredential(id: string): Promise<boolean>;
  hasUserWebauthnCredentials(userId: string): Promise<boolean>;

  // Report operations
  getTimeEntriesForDateRange(tenantId: string, startDate: Date, endDate: Date): Promise<Array<TimeEntry & { user: User; location: Location | null }>>;
  getSchedulesForDateRange(tenantId: string, startDate: Date, endDate: Date): Promise<Array<Schedule & { user: User | null; skillRole: SkillRole | null; location: Location | null }>>;
}

export class DatabaseStorage implements IStorage {
  // Tenant operations
  async getAllTenants(): Promise<Tenant[]> {
    return db.select().from(tenants).orderBy(desc(tenants.createdAt));
  }

  async getTenant(id: string): Promise<Tenant | undefined> {
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, id));
    return tenant || undefined;
  }

  async getTenantByCompanyCode(companyCode: string): Promise<Tenant | undefined> {
    const [tenant] = await db.select().from(tenants).where(eq(tenants.companyCode, companyCode.toUpperCase()));
    return tenant || undefined;
  }

  async createTenant(tenant: InsertTenant): Promise<Tenant> {
    const [created] = await db.insert(tenants).values({
      ...tenant,
      companyCode: tenant.companyCode.toUpperCase(),
    }).returning();
    return created;
  }

  async updateTenant(id: string, tenant: Partial<InsertTenant>): Promise<Tenant | undefined> {
    const updateData = { ...tenant };
    if (updateData.companyCode) {
      updateData.companyCode = updateData.companyCode.toUpperCase();
    }
    const [updated] = await db.update(tenants).set(updateData).where(eq(tenants.id, id)).returning();
    return updated || undefined;
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByTenantAndUsername(tenantId: string, username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(
      and(eq(users.tenantId, tenantId), sql`LOWER(${users.username}) = LOWER(${username})`)
    );
    return user || undefined;
  }

  async getUsersByTenant(tenantId: string): Promise<User[]> {
    return db.select().from(users).where(
      and(
        eq(users.tenantId, tenantId),
        or(eq(users.role, "employee"), eq(users.role, "manager"))
      )
    ).orderBy(desc(users.createdAt));
  }

  async getManagersAndEmployeesByTenant(tenantId: string): Promise<User[]> {
    return db.select().from(users).where(
      and(
        eq(users.tenantId, tenantId),
        or(eq(users.role, "employee"), eq(users.role, "manager"))
      )
    ).orderBy(desc(users.createdAt));
  }

  async getTenantAdmin(tenantId: string): Promise<User | undefined> {
    const [admin] = await db.select().from(users).where(
      and(
        eq(users.tenantId, tenantId),
        eq(users.role, "tenant_admin")
      )
    );
    return admin || undefined;
  }

  async createUser(user: InsertUser): Promise<User> {
    const [created] = await db.insert(users).values(user).returning();
    return created;
  }

  async updateUser(id: string, user: Partial<InsertUser>): Promise<User | undefined> {
    const [updated] = await db.update(users).set(user).where(eq(users.id, id)).returning();
    return updated || undefined;
  }

  async deleteUser(id: string): Promise<boolean> {
    await db.delete(users).where(eq(users.id, id));
    return true;
  }

  // Time entry operations
  async getTimeEntry(id: string): Promise<TimeEntry | undefined> {
    const [entry] = await db.select().from(timeEntries).where(eq(timeEntries.id, id));
    return entry || undefined;
  }

  async getTimeEntriesByUser(userId: string, limit: number = 10): Promise<TimeEntry[]> {
    return db.select().from(timeEntries)
      .where(eq(timeEntries.userId, userId))
      .orderBy(desc(timeEntries.clockInTime))
      .limit(limit);
  }

  async getCurrentTimeEntry(userId: string): Promise<TimeEntry | undefined> {
    const entries = await db.select().from(timeEntries)
      .where(and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.status, "clocked_in")
      ))
      .orderBy(desc(timeEntries.clockInTime))
      .limit(1);
    
    if (entries.length > 0) return entries[0];

    const breakEntries = await db.select().from(timeEntries)
      .where(and(
        eq(timeEntries.userId, userId),
        eq(timeEntries.status, "on_break")
      ))
      .orderBy(desc(timeEntries.clockInTime))
      .limit(1);

    return breakEntries[0] || undefined;
  }

  async createTimeEntry(entry: InsertTimeEntry): Promise<TimeEntry> {
    const [created] = await db.insert(timeEntries).values(entry).returning();
    return created;
  }

  async updateTimeEntry(id: string, entry: Partial<InsertTimeEntry>): Promise<TimeEntry | undefined> {
    const [updated] = await db.update(timeEntries).set(entry).where(eq(timeEntries.id, id)).returning();
    return updated || undefined;
  }

  async getActiveTimeEntriesForTenant(tenantId: string): Promise<Array<TimeEntry & { user: User; location: Location | null }>> {
    const entries = await db.select({
      timeEntry: timeEntries,
      user: users,
      location: locations,
    })
    .from(timeEntries)
    .innerJoin(users, eq(timeEntries.userId, users.id))
    .leftJoin(locations, eq(timeEntries.locationId, locations.id))
    .where(and(
      eq(timeEntries.tenantId, tenantId),
      sql`${timeEntries.status} IN ('clocked_in', 'on_break')`
    ))
    .orderBy(desc(timeEntries.clockInTime));

    return entries.map(e => ({
      ...e.timeEntry,
      user: e.user,
      location: e.location,
    }));
  }

  // Schedule operations
  async getSchedulesByUser(userId: string): Promise<Schedule[]> {
    return db.select().from(schedules)
      .where(eq(schedules.userId, userId))
      .orderBy(desc(schedules.startTime));
  }

  async getSchedulesByTenant(tenantId: string): Promise<Schedule[]> {
    return db.select().from(schedules)
      .where(eq(schedules.tenantId, tenantId))
      .orderBy(desc(schedules.startTime));
  }

  async getUpcomingShiftsForUser(userId: string): Promise<Array<Schedule & { location: Location | null; skillRole: SkillRole | null }>> {
    const now = new Date();
    const results = await db.select({
      schedule: schedules,
      location: locations,
      skillRole: skillRoles,
    })
    .from(schedules)
    .leftJoin(locations, eq(schedules.locationId, locations.id))
    .leftJoin(skillRoles, eq(schedules.skillRoleId, skillRoles.id))
    .where(and(
      eq(schedules.userId, userId),
      eq(schedules.isPublished, true),
      sql`${schedules.startTime} >= ${now}`
    ))
    .orderBy(schedules.startTime)
    .limit(20);

    return results.map(r => ({
      ...r.schedule,
      location: r.location,
      skillRole: r.skillRole,
    }));
  }

  async getActiveShiftForUser(userId: string, locationId: string): Promise<Schedule | null> {
    const now = new Date();
    const results = await db.select()
      .from(schedules)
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

  async createSchedule(schedule: InsertSchedule): Promise<Schedule> {
    const [created] = await db.insert(schedules).values(schedule).returning();
    return created;
  }

  async getSchedulesByLocationAndDateRange(
    locationId: string, 
    startDate: Date, 
    endDate: Date
  ): Promise<Array<Schedule & { user: User | null; skillRole: SkillRole | null }>> {
    const results = await db.select({
      schedule: schedules,
      user: users,
      skillRole: skillRoles,
    })
    .from(schedules)
    .leftJoin(users, eq(schedules.userId, users.id))
    .leftJoin(skillRoles, eq(schedules.skillRoleId, skillRoles.id))
    .where(and(
      eq(schedules.locationId, locationId),
      sql`${schedules.startTime} >= ${startDate}`,
      sql`${schedules.startTime} < ${endDate}`
    ))
    .orderBy(schedules.startTime);

    return results.map(r => ({
      ...r.schedule,
      user: r.user,
      skillRole: r.skillRole,
    }));
  }

  async getSchedulesByUserAndDateRange(
    userId: string,
    startDate: Date,
    endDate: Date
  ): Promise<Schedule[]> {
    return db.select()
      .from(schedules)
      .where(and(
        eq(schedules.userId, userId),
        sql`${schedules.startTime} >= ${startDate}`,
        sql`${schedules.startTime} < ${endDate}`
      ))
      .orderBy(schedules.startTime);
  }

  async getSchedule(id: string): Promise<Schedule | undefined> {
    const [schedule] = await db.select().from(schedules).where(eq(schedules.id, id));
    return schedule || undefined;
  }

  async updateSchedule(id: string, schedule: Partial<InsertSchedule>): Promise<Schedule | undefined> {
    const [updated] = await db.update(schedules).set(schedule).where(eq(schedules.id, id)).returning();
    return updated || undefined;
  }

  async deleteSchedule(id: string): Promise<boolean> {
    await db.delete(schedules).where(eq(schedules.id, id));
    return true;
  }

  async publishSchedules(scheduleIds: string[]): Promise<void> {
    if (scheduleIds.length === 0) return;
    await db.update(schedules)
      .set({ isPublished: true })
      .where(inArray(schedules.id, scheduleIds));
  }

  async countUnpublishedSchedules(locationId: string, startDate: Date, endDate: Date): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)` })
      .from(schedules)
      .where(and(
        eq(schedules.locationId, locationId),
        eq(schedules.isPublished, false),
        sql`${schedules.startTime} >= ${startDate}`,
        sql`${schedules.startTime} < ${endDate}`
      ));
    return Number(result[0]?.count ?? 0);
  }

  // Integration operations
  async getIntegrationsByTenant(tenantId: string): Promise<Integration[]> {
    return db.select().from(integrations)
      .where(eq(integrations.tenantId, tenantId))
      .orderBy(desc(integrations.createdAt));
  }

  async createIntegration(integration: InsertIntegration): Promise<Integration> {
    const [created] = await db.insert(integrations).values(integration).returning();
    return created;
  }

  // Location operations
  async getLocationsByTenant(tenantId: string): Promise<Location[]> {
    return db.select().from(locations)
      .where(eq(locations.tenantId, tenantId))
      .orderBy(desc(locations.createdAt));
  }

  async getLocation(id: string): Promise<Location | undefined> {
    const [location] = await db.select().from(locations).where(eq(locations.id, id));
    return location || undefined;
  }

  async createLocation(location: InsertLocation): Promise<Location> {
    const [created] = await db.insert(locations).values(location).returning();
    return created;
  }

  async updateLocation(id: string, location: Partial<InsertLocation>): Promise<Location | undefined> {
    const [updated] = await db.update(locations).set(location).where(eq(locations.id, id)).returning();
    return updated || undefined;
  }

  async deleteLocation(id: string): Promise<boolean> {
    await db.delete(locations).where(eq(locations.id, id));
    return true;
  }

  // Skill role operations
  async getSkillRolesByTenant(tenantId: string): Promise<SkillRole[]> {
    return db.select().from(skillRoles)
      .where(eq(skillRoles.tenantId, tenantId))
      .orderBy(skillRoles.name);
  }

  async getSkillRole(id: string): Promise<SkillRole | undefined> {
    const [role] = await db.select().from(skillRoles).where(eq(skillRoles.id, id));
    return role || undefined;
  }

  async createSkillRole(skillRole: InsertSkillRole): Promise<SkillRole> {
    const [created] = await db.insert(skillRoles).values(skillRole).returning();
    return created;
  }

  async updateSkillRole(id: string, skillRole: Partial<InsertSkillRole>): Promise<SkillRole | undefined> {
    const [updated] = await db.update(skillRoles).set(skillRole).where(eq(skillRoles.id, id)).returning();
    return updated || undefined;
  }

  async deleteSkillRole(id: string): Promise<boolean> {
    await db.delete(skillRoles).where(eq(skillRoles.id, id));
    return true;
  }

  // Shift template operations
  async getShiftTemplatesByTenant(tenantId: string): Promise<ShiftTemplate[]> {
    return db.select().from(shiftTemplates)
      .where(eq(shiftTemplates.tenantId, tenantId))
      .orderBy(shiftTemplates.name);
  }

  async getShiftTemplate(id: string): Promise<ShiftTemplate | undefined> {
    const [template] = await db.select().from(shiftTemplates).where(eq(shiftTemplates.id, id));
    return template || undefined;
  }

  async createShiftTemplate(shiftTemplate: InsertShiftTemplate): Promise<ShiftTemplate> {
    const [created] = await db.insert(shiftTemplates).values(shiftTemplate).returning();
    return created;
  }

  async updateShiftTemplate(id: string, shiftTemplate: Partial<InsertShiftTemplate>): Promise<ShiftTemplate | undefined> {
    const [updated] = await db.update(shiftTemplates).set(shiftTemplate).where(eq(shiftTemplates.id, id)).returning();
    return updated || undefined;
  }

  async deleteShiftTemplate(id: string): Promise<boolean> {
    await db.delete(shiftTemplates).where(eq(shiftTemplates.id, id));
    return true;
  }

  // User skill role operations
  async getUserSkillRoles(userId: string): Promise<Array<UserSkillRole & { skillRole: SkillRole }>> {
    const results = await db.select({
      userSkillRole: userSkillRoles,
      skillRole: skillRoles,
    })
    .from(userSkillRoles)
    .innerJoin(skillRoles, eq(userSkillRoles.skillRoleId, skillRoles.id))
    .where(eq(userSkillRoles.userId, userId));

    return results.map(r => ({
      ...r.userSkillRole,
      skillRole: r.skillRole,
    }));
  }

  async addUserSkillRole(userSkillRole: InsertUserSkillRole): Promise<UserSkillRole> {
    const [created] = await db.insert(userSkillRoles).values(userSkillRole).returning();
    return created;
  }

  async removeUserSkillRole(userId: string, skillRoleId: string): Promise<boolean> {
    await db.delete(userSkillRoles).where(
      and(eq(userSkillRoles.userId, userId), eq(userSkillRoles.skillRoleId, skillRoleId))
    );
    return true;
  }

  async setUserSkillRoles(userId: string, skillRoleIds: string[]): Promise<void> {
    await db.delete(userSkillRoles).where(eq(userSkillRoles.userId, userId));
    
    if (skillRoleIds.length > 0) {
      await db.insert(userSkillRoles).values(
        skillRoleIds.map(skillRoleId => ({ userId, skillRoleId }))
      );
    }
  }

  async getEmployeesWithSkillRoles(tenantId: string): Promise<Array<{ user: User; skillRoleIds: string[] }>> {
    const employeesList = await db.select().from(users)
      .where(and(
        eq(users.tenantId, tenantId),
        eq(users.isActive, true),
        or(eq(users.role, "employee"), eq(users.role, "manager"))
      ));

    const userIds = employeesList.map(e => e.id);
    if (userIds.length === 0) return [];

    const skillRoleAssignments = await db.select({
      userId: userSkillRoles.userId,
      skillRoleId: userSkillRoles.skillRoleId,
    }).from(userSkillRoles)
      .where(inArray(userSkillRoles.userId, userIds));

    const skillRoleMap = new Map<string, string[]>();
    for (const assignment of skillRoleAssignments) {
      const existing = skillRoleMap.get(assignment.userId) || [];
      existing.push(assignment.skillRoleId);
      skillRoleMap.set(assignment.userId, existing);
    }

    return employeesList.map(emp => ({
      user: emp,
      skillRoleIds: skillRoleMap.get(emp.id) || [],
    }));
  }

  // Location operating hours operations
  async getLocationOperatingHours(locationId: string): Promise<LocationOperatingHours[]> {
    return db.select().from(locationOperatingHours)
      .where(eq(locationOperatingHours.locationId, locationId));
  }

  async setLocationOperatingHours(locationId: string, hours: InsertLocationOperatingHours[]): Promise<LocationOperatingHours[]> {
    await db.delete(locationOperatingHours).where(eq(locationOperatingHours.locationId, locationId));
    
    if (hours.length > 0) {
      const created = await db.insert(locationOperatingHours).values(hours).returning();
      return created;
    }
    return [];
  }

  // Employee availability operations
  async getEmployeeAvailability(userId: string): Promise<EmployeeAvailability[]> {
    return db.select().from(employeeAvailability)
      .where(eq(employeeAvailability.userId, userId));
  }

  async setEmployeeAvailability(userId: string, availability: InsertEmployeeAvailability[]): Promise<EmployeeAvailability[]> {
    await db.delete(employeeAvailability).where(eq(employeeAvailability.userId, userId));
    
    if (availability.length > 0) {
      const created = await db.insert(employeeAvailability).values(availability).returning();
      return created;
    }
    return [];
  }

  // WebAuthn credential operations
  async getWebauthnCredentialsByUser(userId: string): Promise<WebauthnCredential[]> {
    return db.select().from(webauthnCredentials)
      .where(eq(webauthnCredentials.userId, userId))
      .orderBy(desc(webauthnCredentials.createdAt));
  }

  async getWebauthnCredentialByCredentialId(credentialId: string): Promise<WebauthnCredential | undefined> {
    const [credential] = await db.select().from(webauthnCredentials)
      .where(eq(webauthnCredentials.credentialId, credentialId));
    return credential || undefined;
  }

  async createWebauthnCredential(credential: InsertWebauthnCredential): Promise<WebauthnCredential> {
    const [created] = await db.insert(webauthnCredentials).values(credential).returning();
    return created;
  }

  async updateWebauthnCredentialCounter(id: string, counter: number): Promise<void> {
    await db.update(webauthnCredentials)
      .set({ counter, lastUsedAt: new Date() })
      .where(eq(webauthnCredentials.id, id));
  }

  async deleteWebauthnCredential(id: string): Promise<boolean> {
    await db.delete(webauthnCredentials).where(eq(webauthnCredentials.id, id));
    return true;
  }

  async hasUserWebauthnCredentials(userId: string): Promise<boolean> {
    const creds = await db.select({ id: webauthnCredentials.id })
      .from(webauthnCredentials)
      .where(eq(webauthnCredentials.userId, userId))
      .limit(1);
    return creds.length > 0;
  }

  // Report operations
  async getTimeEntriesForDateRange(tenantId: string, startDate: Date, endDate: Date): Promise<Array<TimeEntry & { user: User; location: Location | null }>> {
    const entries = await db.select()
      .from(timeEntries)
      .leftJoin(users, eq(timeEntries.userId, users.id))
      .leftJoin(locations, eq(timeEntries.locationId, locations.id))
      .where(and(
        eq(timeEntries.tenantId, tenantId),
        gte(timeEntries.clockInTime, startDate),
        lte(timeEntries.clockInTime, endDate)
      ))
      .orderBy(desc(timeEntries.clockInTime));

    return entries.map(row => ({
      ...row.time_entries,
      user: row.users!,
      location: row.locations || null,
    }));
  }

  async getSchedulesForDateRange(tenantId: string, startDate: Date, endDate: Date): Promise<Array<Schedule & { user: User | null; skillRole: SkillRole | null; location: Location | null }>> {
    const schedulesData = await db.select()
      .from(schedules)
      .leftJoin(users, eq(schedules.userId, users.id))
      .leftJoin(skillRoles, eq(schedules.skillRoleId, skillRoles.id))
      .leftJoin(locations, eq(schedules.locationId, locations.id))
      .where(and(
        eq(schedules.tenantId, tenantId),
        gte(schedules.startTime, startDate),
        lte(schedules.startTime, endDate)
      ))
      .orderBy(schedules.startTime);

    return schedulesData.map(row => ({
      ...row.schedules,
      user: row.users || null,
      skillRole: row.skill_roles || null,
      location: row.locations || null,
    }));
  }
}

export const storage = new DatabaseStorage();
