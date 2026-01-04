import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, boolean, pgEnum, doublePrecision, integer, index, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Enums for role-based access control
export const userRoleEnum = pgEnum("user_role", ["super_admin", "tenant_admin", "manager", "employee"]);
export const subscriptionStatusEnum = pgEnum("subscription_status", ["active", "trial", "suspended", "cancelled"]);
export const timeEntryStatusEnum = pgEnum("time_entry_status", ["clocked_in", "on_break", "clocked_out"]);
export const identityDocumentTypeEnum = pgEnum("identity_document_type", ["PASSPORT", "NATIONAL_ID", "OTHER"]);
export const managerViewScopeEnum = pgEnum("manager_view_scope", ["OWN_TEAM", "ALL_EMPLOYEES"]);
export const availabilityEditPermissionEnum = pgEnum("availability_edit_permission", ["admin_only", "admin_manager", "admin_manager_employee"]);
export const dayOfWeekEnum = pgEnum("day_of_week", ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]);

// Tenants table - represents companies using the SaaS
export const tenants = pgTable("tenants", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  companyCode: text("company_code").notNull().unique(),
  subscriptionStatus: subscriptionStatusEnum("subscription_status").notNull().default("trial"),
  availabilityEditPermission: availabilityEditPermissionEnum("availability_edit_permission").notNull().default("admin_only"),
  defaultWeeklyHoursLimit: doublePrecision("default_weekly_hours_limit").notNull().default(40.0),
  currency: text("currency").notNull().default("USD"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Users table - includes tenant_id for multi-tenancy, supports both password and PIN auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").references(() => tenants.id, { onDelete: "cascade" }),
  username: text("username").notNull(),
  fullName: text("full_name").notNull(),
  email: text("email"),
  phone: text("phone"),
  passwordHash: text("password_hash"),
  pinHash: text("pin_hash"),
  role: userRoleEnum("role").notNull().default("employee"),
  isActive: boolean("is_active").notNull().default(true),
  jobTitle: text("job_title"),
  hourlyRate: doublePrecision("hourly_rate"),
  maxWeeklyHours: doublePrecision("max_weekly_hours"),
  useCompanyWeeklyLimit: boolean("use_company_weekly_limit").notNull().default(true),
  overtimeAllowed: boolean("overtime_allowed").notNull().default(false),
  canEditOwnTimesheets: boolean("can_edit_own_timesheets").notNull().default(false),
  canManageSchedules: boolean("can_manage_schedules").notNull().default(false),
  hiringDate: timestamp("hiring_date"),
  profilePictureUrl: text("profile_picture_url"),
  identityDocumentType: identityDocumentTypeEnum("identity_document_type"),
  identityDocumentNumber: text("identity_document_number"),
  identityDocumentUrl: text("identity_document_url"),
  managerViewScope: managerViewScopeEnum("manager_view_scope").default("OWN_TEAM"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  // Indexes for multi-tenant queries
  index("users_tenant_id_idx").on(table.tenantId),
  index("users_tenant_role_idx").on(table.tenantId, table.role),
  index("users_tenant_active_idx").on(table.tenantId, table.isActive),
  // Unique username per tenant (tenant-scoped uniqueness)
  uniqueIndex("users_tenant_username_idx").on(table.tenantId, table.username),
]);

// Time entries table - tracks clock in/out and breaks
export const timeEntries = pgTable("time_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clockInTime: timestamp("clock_in_time").notNull().defaultNow(),
  clockOutTime: timestamp("clock_out_time"),
  breakStart: timestamp("break_start"),
  breakEnd: timestamp("break_end"),
  status: timeEntryStatusEnum("status").notNull().default("clocked_in"),
  punchInLat: doublePrecision("punch_in_lat"),
  punchInLong: doublePrecision("punch_in_long"),
  locationId: varchar("location_id").references(() => locations.id),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  // Indexes for time entry queries
  index("time_entries_tenant_idx").on(table.tenantId),
  index("time_entries_user_idx").on(table.userId),
  index("time_entries_tenant_user_idx").on(table.tenantId, table.userId),
  index("time_entries_clock_in_idx").on(table.clockInTime),
  index("time_entries_status_idx").on(table.status),
]);

// Schedules table - for shift planning
export const schedules = pgTable("schedules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  userId: varchar("user_id").references(() => users.id, { onDelete: "cascade" }), // null = unassigned/open shift
  startTime: timestamp("start_time").notNull(),
  endTime: timestamp("end_time").notNull(),
  locationId: varchar("location_id").references(() => locations.id),
  skillRoleId: varchar("skill_role_id").references(() => skillRoles.id, { onDelete: "set null" }),
  notes: text("notes"),
  isPublished: boolean("is_published").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  // Indexes for schedule queries
  index("schedules_tenant_idx").on(table.tenantId),
  index("schedules_user_idx").on(table.userId),
  index("schedules_location_idx").on(table.locationId),
  index("schedules_start_time_idx").on(table.startTime),
  index("schedules_tenant_location_idx").on(table.tenantId, table.locationId),
  index("schedules_tenant_published_idx").on(table.tenantId, table.isPublished),
]);

// Locations table - for geofencing
export const locations = pgTable("locations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  address: text("address"),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  radius: integer("radius").notNull().default(50),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("locations_tenant_idx").on(table.tenantId),
]);

// Integrations table - for future HR tools
export const integrations = pgTable("integrations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  providerName: text("provider_name").notNull(),
  apiKey: text("api_key"),
  configJson: text("config_json"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Skill roles table - defines skills/roles employees can have for scheduling
export const skillRoles = pgTable("skill_roles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  color: text("color").default("#6366f1"),
  /** Coverage target mode: 'percentage' or 'absolute' */
  coverageTargetMode: text("coverage_target_mode").default("percentage"),
  /** Target value: percentage (1-100) or absolute number of employees */
  coverageTargetValue: integer("coverage_target_value").default(20),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("skill_roles_tenant_idx").on(table.tenantId),
]);

// User skill roles junction table - many-to-many relationship
export const userSkillRoles = pgTable("user_skill_roles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  skillRoleId: varchar("skill_role_id").notNull().references(() => skillRoles.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("user_skill_roles_user_idx").on(table.userId),
  index("user_skill_roles_skill_idx").on(table.skillRoleId),
  // Unique constraint to prevent duplicate assignments
  uniqueIndex("user_skill_roles_unique_idx").on(table.userId, table.skillRoleId),
]);

// User locations junction table - assigns employees to locations they can work at
export const userLocations = pgTable("user_locations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  locationId: varchar("location_id").notNull().references(() => locations.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("user_locations_user_idx").on(table.userId),
  index("user_locations_location_idx").on(table.locationId),
  // Unique constraint to prevent duplicate assignments
  uniqueIndex("user_locations_unique_idx").on(table.userId, table.locationId),
]);

// Shift templates - predefined shift configurations for auto-scheduling
export const shiftTemplates = pgTable("shift_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  startTime: text("start_time").notNull(), // Format: "HH:MM" in 24h format
  endTime: text("end_time").notNull(), // Format: "HH:MM" in 24h format
  /** Days this template applies to (null = all days) */
  daysOfWeek: text("days_of_week").array(), // Array of day names or null for all
  locationId: varchar("location_id").references(() => locations.id, { onDelete: "set null" }),
  color: text("color").notNull().default("#6366f1"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("shift_templates_tenant_idx").on(table.tenantId),
  index("shift_templates_location_idx").on(table.locationId),
  uniqueIndex("shift_templates_tenant_name_idx").on(table.tenantId, table.name),
]);

// Shift template requirements - defines skill staffing needs per template
export const shiftTemplateRequirements = pgTable("shift_template_requirements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  templateId: varchar("template_id").notNull().references(() => shiftTemplates.id, { onDelete: "cascade" }),
  skillRoleId: varchar("skill_role_id").notNull().references(() => skillRoles.id, { onDelete: "cascade" }),
  /** Number of employees with this skill needed */
  requiredCount: integer("required_count").notNull().default(1),
  /** Priority: 1=must fill, 2=preferred, 3=optional */
  priority: integer("priority").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("shift_template_requirements_template_idx").on(table.templateId),
  index("shift_template_requirements_skill_idx").on(table.skillRoleId),
  uniqueIndex("shift_template_requirements_unique_idx").on(table.templateId, table.skillRoleId),
]);

// Location operating hours - defines when a location is open each day
export const locationOperatingHours = pgTable("location_operating_hours", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  locationId: varchar("location_id").notNull().references(() => locations.id, { onDelete: "cascade" }),
  dayOfWeek: dayOfWeekEnum("day_of_week").notNull(),
  isOpen: boolean("is_open").notNull().default(true),
  openTime: text("open_time"), // Format: "HH:MM" in 24h format
  closeTime: text("close_time"), // Format: "HH:MM" in 24h format
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Employee availability - defines when an employee can work each day
export const employeeAvailability = pgTable("employee_availability", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  dayOfWeek: dayOfWeekEnum("day_of_week").notNull(),
  isAvailable: boolean("is_available").notNull().default(true),
  startTime: text("start_time"), // Format: "HH:MM" in 24h format
  endTime: text("end_time"), // Format: "HH:MM" in 24h format
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// WebAuthn credentials - for biometric authentication (Face ID, Touch ID, etc.)
export const webauthnCredentials = pgTable("webauthn_credentials", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  credentialId: text("credential_id").notNull().unique(), // Base64 encoded credential ID
  publicKey: text("public_key").notNull(), // Base64 encoded public key
  counter: integer("counter").notNull().default(0), // For replay attack prevention
  deviceType: text("device_type"), // "platform" or "cross-platform"
  transports: text("transports"), // JSON array of transport types
  deviceName: text("device_name"), // User-friendly name like "iPhone 15"
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Staffing plans - defines how many staff per skill role needed for each day/time slot
export const staffingPlans = pgTable("staffing_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tenantId: varchar("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  locationId: varchar("location_id").references(() => locations.id, { onDelete: "set null" }),
  dayOfWeek: dayOfWeekEnum("day_of_week").notNull(),
  skillRoleId: varchar("skill_role_id").notNull().references(() => skillRoles.id, { onDelete: "cascade" }),
  /** Number of employees needed for this skill on this day */
  requiredCount: integer("required_count").notNull().default(1),
  /** Start time of the staffing requirement (HH:MM format) */
  startTime: text("start_time").notNull(),
  /** End time of the staffing requirement (HH:MM format) */
  endTime: text("end_time").notNull(),
  /** Priority: 1=critical, 2=important, 3=nice-to-have */
  priority: integer("priority").notNull().default(1),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => [
  index("staffing_plans_tenant_idx").on(table.tenantId),
  index("staffing_plans_location_idx").on(table.locationId),
  index("staffing_plans_skill_idx").on(table.skillRoleId),
  index("staffing_plans_day_idx").on(table.dayOfWeek),
]);

// Relations
export const tenantsRelations = relations(tenants, ({ many }) => ({
  users: many(users),
  timeEntries: many(timeEntries),
  schedules: many(schedules),
  integrations: many(integrations),
  locations: many(locations),
  skillRoles: many(skillRoles),
}));

export const locationsRelations = relations(locations, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [locations.tenantId],
    references: [tenants.id],
  }),
  schedules: many(schedules),
  timeEntries: many(timeEntries),
  operatingHours: many(locationOperatingHours),
}));

export const locationOperatingHoursRelations = relations(locationOperatingHours, ({ one }) => ({
  location: one(locations, {
    fields: [locationOperatingHours.locationId],
    references: [locations.id],
  }),
}));

export const employeeAvailabilityRelations = relations(employeeAvailability, ({ one }) => ({
  user: one(users, {
    fields: [employeeAvailability.userId],
    references: [users.id],
  }),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [users.tenantId],
    references: [tenants.id],
  }),
  timeEntries: many(timeEntries),
  schedules: many(schedules),
  userSkillRoles: many(userSkillRoles),
  userLocations: many(userLocations),
  availability: many(employeeAvailability),
  webauthnCredentials: many(webauthnCredentials),
}));

export const webauthnCredentialsRelations = relations(webauthnCredentials, ({ one }) => ({
  user: one(users, {
    fields: [webauthnCredentials.userId],
    references: [users.id],
  }),
}));

export const timeEntriesRelations = relations(timeEntries, ({ one }) => ({
  tenant: one(tenants, {
    fields: [timeEntries.tenantId],
    references: [tenants.id],
  }),
  user: one(users, {
    fields: [timeEntries.userId],
    references: [users.id],
  }),
  location: one(locations, {
    fields: [timeEntries.locationId],
    references: [locations.id],
  }),
}));

export const schedulesRelations = relations(schedules, ({ one }) => ({
  tenant: one(tenants, {
    fields: [schedules.tenantId],
    references: [tenants.id],
  }),
  user: one(users, {
    fields: [schedules.userId],
    references: [users.id],
  }),
  location: one(locations, {
    fields: [schedules.locationId],
    references: [locations.id],
  }),
  skillRole: one(skillRoles, {
    fields: [schedules.skillRoleId],
    references: [skillRoles.id],
  }),
}));

export const integrationsRelations = relations(integrations, ({ one }) => ({
  tenant: one(tenants, {
    fields: [integrations.tenantId],
    references: [tenants.id],
  }),
}));

export const skillRolesRelations = relations(skillRoles, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [skillRoles.tenantId],
    references: [tenants.id],
  }),
  userSkillRoles: many(userSkillRoles),
}));

export const userSkillRolesRelations = relations(userSkillRoles, ({ one }) => ({
  user: one(users, {
    fields: [userSkillRoles.userId],
    references: [users.id],
  }),
  skillRole: one(skillRoles, {
    fields: [userSkillRoles.skillRoleId],
    references: [skillRoles.id],
  }),
}));

export const userLocationsRelations = relations(userLocations, ({ one }) => ({
  user: one(users, {
    fields: [userLocations.userId],
    references: [users.id],
  }),
  location: one(locations, {
    fields: [userLocations.locationId],
    references: [locations.id],
  }),
}));

export const shiftTemplatesRelations = relations(shiftTemplates, ({ one, many }) => ({
  tenant: one(tenants, {
    fields: [shiftTemplates.tenantId],
    references: [tenants.id],
  }),
  location: one(locations, {
    fields: [shiftTemplates.locationId],
    references: [locations.id],
  }),
  requirements: many(shiftTemplateRequirements),
}));

export const shiftTemplateRequirementsRelations = relations(shiftTemplateRequirements, ({ one }) => ({
  template: one(shiftTemplates, {
    fields: [shiftTemplateRequirements.templateId],
    references: [shiftTemplates.id],
  }),
  skillRole: one(skillRoles, {
    fields: [shiftTemplateRequirements.skillRoleId],
    references: [skillRoles.id],
  }),
}));

export const staffingPlansRelations = relations(staffingPlans, ({ one }) => ({
  tenant: one(tenants, {
    fields: [staffingPlans.tenantId],
    references: [tenants.id],
  }),
  location: one(locations, {
    fields: [staffingPlans.locationId],
    references: [locations.id],
  }),
  skillRole: one(skillRoles, {
    fields: [staffingPlans.skillRoleId],
    references: [skillRoles.id],
  }),
}));

// Insert schemas
export const insertTenantSchema = createInsertSchema(tenants).omit({
  id: true,
  createdAt: true,
});

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertTimeEntrySchema = createInsertSchema(timeEntries).omit({
  id: true,
  createdAt: true,
});

export const insertScheduleSchema = createInsertSchema(schedules).omit({
  id: true,
  createdAt: true,
});

export const insertIntegrationSchema = createInsertSchema(integrations).omit({
  id: true,
  createdAt: true,
});

export const insertLocationSchema = createInsertSchema(locations).omit({
  id: true,
  createdAt: true,
});

export const insertSkillRoleSchema = createInsertSchema(skillRoles).omit({
  id: true,
  createdAt: true,
});

export const insertUserSkillRoleSchema = createInsertSchema(userSkillRoles).omit({
  id: true,
  createdAt: true,
});

export const insertUserLocationSchema = createInsertSchema(userLocations).omit({
  id: true,
  createdAt: true,
});

export const insertShiftTemplateSchema = createInsertSchema(shiftTemplates).omit({
  id: true,
  createdAt: true,
});

export const insertShiftTemplateRequirementSchema = createInsertSchema(shiftTemplateRequirements).omit({
  id: true,
  createdAt: true,
});

export const insertLocationOperatingHoursSchema = createInsertSchema(locationOperatingHours).omit({
  id: true,
  createdAt: true,
});

export const insertEmployeeAvailabilitySchema = createInsertSchema(employeeAvailability).omit({
  id: true,
  createdAt: true,
});

export const insertWebauthnCredentialSchema = createInsertSchema(webauthnCredentials).omit({
  id: true,
  createdAt: true,
});

export const insertStaffingPlanSchema = createInsertSchema(staffingPlans).omit({
  id: true,
  createdAt: true,
});

// Types
export type Tenant = typeof tenants.$inferSelect;
export type InsertTenant = z.infer<typeof insertTenantSchema>;

export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type TimeEntry = typeof timeEntries.$inferSelect;
export type InsertTimeEntry = z.infer<typeof insertTimeEntrySchema>;

export type Schedule = typeof schedules.$inferSelect;
export type InsertSchedule = z.infer<typeof insertScheduleSchema>;

export type Integration = typeof integrations.$inferSelect;
export type InsertIntegration = z.infer<typeof insertIntegrationSchema>;

export type Location = typeof locations.$inferSelect;
export type InsertLocation = z.infer<typeof insertLocationSchema>;

export type SkillRole = typeof skillRoles.$inferSelect;
export type InsertSkillRole = z.infer<typeof insertSkillRoleSchema>;

export type UserSkillRole = typeof userSkillRoles.$inferSelect;
export type InsertUserSkillRole = z.infer<typeof insertUserSkillRoleSchema>;

export type UserLocation = typeof userLocations.$inferSelect;
export type InsertUserLocation = z.infer<typeof insertUserLocationSchema>;

export type ShiftTemplate = typeof shiftTemplates.$inferSelect;
export type InsertShiftTemplate = z.infer<typeof insertShiftTemplateSchema>;

export type ShiftTemplateRequirement = typeof shiftTemplateRequirements.$inferSelect;
export type InsertShiftTemplateRequirement = z.infer<typeof insertShiftTemplateRequirementSchema>;

export type LocationOperatingHours = typeof locationOperatingHours.$inferSelect;
export type InsertLocationOperatingHours = z.infer<typeof insertLocationOperatingHoursSchema>;

export type EmployeeAvailability = typeof employeeAvailability.$inferSelect;
export type InsertEmployeeAvailability = z.infer<typeof insertEmployeeAvailabilitySchema>;

export type WebauthnCredential = typeof webauthnCredentials.$inferSelect;
export type InsertWebauthnCredential = z.infer<typeof insertWebauthnCredentialSchema>;

export type StaffingPlan = typeof staffingPlans.$inferSelect;
export type InsertStaffingPlan = z.infer<typeof insertStaffingPlanSchema>;

// Auth types
export type UserRole = "super_admin" | "tenant_admin" | "manager" | "employee";
export type SubscriptionStatus = "active" | "trial" | "suspended" | "cancelled";
export type TimeEntryStatus = "clocked_in" | "on_break" | "clocked_out";
export type IdentityDocumentType = "PASSPORT" | "NATIONAL_ID" | "OTHER";
export type ManagerViewScope = "OWN_TEAM" | "ALL_EMPLOYEES";
export type AvailabilityEditPermission = "admin_only" | "admin_manager" | "admin_manager_employee";
export type DayOfWeek = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

// Login request schemas
// Admin/Manager login uses globally unique email + password
export const adminLoginSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

// Employee login uses company code + username + PIN
export const employeeLoginSchema = z.object({
  companyCode: z.string().min(1, "Company code is required"),
  username: z.string().min(1, "Username is required"),
  pin: z.string().length(4, "PIN must be 4 digits"),
});

// Employee password login uses company code + username + password
export const employeePasswordLoginSchema = z.object({
  companyCode: z.string().min(1, "Company code is required"),
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

// Super admin login uses username + password
export const superAdminLoginSchema = z.object({
  username: z.string().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

export type AdminLoginRequest = z.infer<typeof adminLoginSchema>;
export type EmployeeLoginRequest = z.infer<typeof employeeLoginSchema>;
export type EmployeePasswordLoginRequest = z.infer<typeof employeePasswordLoginSchema>;
export type SuperAdminLoginRequest = z.infer<typeof superAdminLoginSchema>;
