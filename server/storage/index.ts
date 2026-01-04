/**
 * Storage Layer - Aggregates domain-specific storage modules
 * @module storage
 */
import type {
  Tenant, InsertTenant, User, InsertUser, TimeEntry, InsertTimeEntry,
  Schedule, InsertSchedule, Integration, InsertIntegration, Location, InsertLocation,
  SkillRole, InsertSkillRole, UserSkillRole, InsertUserSkillRole,
  UserLocation, InsertUserLocation,
  LocationOperatingHours, InsertLocationOperatingHours,
  EmployeeAvailability, InsertEmployeeAvailability,
  WebauthnCredential, InsertWebauthnCredential, ShiftTemplate, InsertShiftTemplate,
} from "@shared/schema";

import * as tenantsStorage from "./tenants";
import * as usersStorage from "./users";
import * as timeEntriesStorage from "./time-entries";
import * as schedulesStorage from "./schedules";
import * as locationsStorage from "./locations";
import * as skillsStorage from "./skills";
import * as userLocationsStorage from "./user-locations";
import * as availabilityStorage from "./availability";
import * as webauthnStorage from "./webauthn";
import * as integrationsStorage from "./integrations";

export interface IStorage {
  getAllTenants(): Promise<Tenant[]>;
  getTenant(id: string): Promise<Tenant | undefined>;
  getTenantByCompanyCode(companyCode: string): Promise<Tenant | undefined>;
  createTenant(tenant: InsertTenant): Promise<Tenant>;
  updateTenant(id: string, tenant: Partial<InsertTenant>): Promise<Tenant | undefined>;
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
  getTimeEntry(id: string): Promise<TimeEntry | undefined>;
  getTimeEntriesByUser(userId: string, limit?: number): Promise<TimeEntry[]>;
  getCurrentTimeEntry(userId: string): Promise<TimeEntry | undefined>;
  getActiveTimeEntriesForTenant(tenantId: string): Promise<Array<TimeEntry & { user: User; location: Location | null }>>;
  createTimeEntry(entry: InsertTimeEntry): Promise<TimeEntry>;
  updateTimeEntry(id: string, entry: Partial<InsertTimeEntry>): Promise<TimeEntry | undefined>;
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
  getIntegrationsByTenant(tenantId: string): Promise<Integration[]>;
  createIntegration(integration: InsertIntegration): Promise<Integration>;
  getLocationsByTenant(tenantId: string): Promise<Location[]>;
  getLocation(id: string): Promise<Location | undefined>;
  createLocation(location: InsertLocation): Promise<Location>;
  updateLocation(id: string, location: Partial<InsertLocation>): Promise<Location | undefined>;
  deleteLocation(id: string): Promise<boolean>;
  getSkillRolesByTenant(tenantId: string): Promise<SkillRole[]>;
  getSkillRole(id: string): Promise<SkillRole | undefined>;
  createSkillRole(skillRole: InsertSkillRole): Promise<SkillRole>;
  updateSkillRole(id: string, skillRole: Partial<InsertSkillRole>): Promise<SkillRole | undefined>;
  deleteSkillRole(id: string): Promise<boolean>;
  getShiftTemplatesByTenant(tenantId: string): Promise<ShiftTemplate[]>;
  getShiftTemplate(id: string): Promise<ShiftTemplate | undefined>;
  createShiftTemplate(shiftTemplate: InsertShiftTemplate): Promise<ShiftTemplate>;
  updateShiftTemplate(id: string, shiftTemplate: Partial<InsertShiftTemplate>): Promise<ShiftTemplate | undefined>;
  deleteShiftTemplate(id: string): Promise<boolean>;
  getUserSkillRoles(userId: string): Promise<Array<UserSkillRole & { skillRole: SkillRole }>>;
  addUserSkillRole(userSkillRole: InsertUserSkillRole): Promise<UserSkillRole>;
  removeUserSkillRole(userId: string, skillRoleId: string): Promise<boolean>;
  setUserSkillRoles(userId: string, skillRoleIds: string[]): Promise<void>;
  getEmployeesWithSkillRoles(tenantId: string): Promise<Array<{ user: User; skillRoleIds: string[] }>>;
  getUserLocations(userId: string): Promise<Array<UserLocation & { location: Location }>>;
  getUserLocationIds(userId: string): Promise<string[]>;
  addUserLocation(userLocation: InsertUserLocation): Promise<UserLocation>;
  removeUserLocation(userId: string, locationId: string): Promise<boolean>;
  setUserLocations(userId: string, locationIds: string[]): Promise<void>;
  isUserAssignedToLocation(userId: string, locationId: string): Promise<boolean>;
  getEmployeesWithLocations(tenantId: string): Promise<Array<{ user: User; locationIds: string[] }>>;
  getUsersAtLocation(locationId: string): Promise<User[]>;
  getLocationOperatingHours(locationId: string): Promise<LocationOperatingHours[]>;
  setLocationOperatingHours(locationId: string, hours: InsertLocationOperatingHours[]): Promise<LocationOperatingHours[]>;
  getEmployeeAvailability(userId: string): Promise<EmployeeAvailability[]>;
  setEmployeeAvailability(userId: string, availability: InsertEmployeeAvailability[]): Promise<EmployeeAvailability[]>;
  getWebauthnCredentialsByUser(userId: string): Promise<WebauthnCredential[]>;
  getWebauthnCredentialByCredentialId(credentialId: string): Promise<WebauthnCredential | undefined>;
  createWebauthnCredential(credential: InsertWebauthnCredential): Promise<WebauthnCredential>;
  updateWebauthnCredentialCounter(id: string, counter: number): Promise<void>;
  deleteWebauthnCredential(id: string): Promise<boolean>;
  hasUserWebauthnCredentials(userId: string): Promise<boolean>;
  getTimeEntriesForDateRange(tenantId: string, startDate: Date, endDate: Date): Promise<Array<TimeEntry & { user: User; location: Location | null }>>;
  getSchedulesForDateRange(tenantId: string, startDate: Date, endDate: Date): Promise<Array<Schedule & { user: User | null; skillRole: SkillRole | null; location: Location | null }>>;
}

export class DatabaseStorage implements IStorage {
  getAllTenants = tenantsStorage.getAllTenants;
  getTenant = tenantsStorage.getTenant;
  getTenantByCompanyCode = tenantsStorage.getTenantByCompanyCode;
  createTenant = tenantsStorage.createTenant;
  updateTenant = tenantsStorage.updateTenant;
  getUser = usersStorage.getUser;
  getUserByUsername = usersStorage.getUserByUsername;
  getUserByEmail = usersStorage.getUserByEmail;
  getUserByTenantAndUsername = usersStorage.getUserByTenantAndUsername;
  getUsersByTenant = usersStorage.getUsersByTenant;
  getManagersAndEmployeesByTenant = usersStorage.getManagersAndEmployeesByTenant;
  getTenantAdmin = usersStorage.getTenantAdmin;
  createUser = usersStorage.createUser;
  updateUser = usersStorage.updateUser;
  deleteUser = usersStorage.deleteUser;
  getTimeEntry = timeEntriesStorage.getTimeEntry;
  getTimeEntriesByUser = timeEntriesStorage.getTimeEntriesByUser;
  getCurrentTimeEntry = timeEntriesStorage.getCurrentTimeEntry;
  getActiveTimeEntriesForTenant = timeEntriesStorage.getActiveTimeEntriesForTenant;
  createTimeEntry = timeEntriesStorage.createTimeEntry;
  updateTimeEntry = timeEntriesStorage.updateTimeEntry;
  getSchedulesByUser = schedulesStorage.getSchedulesByUser;
  getSchedulesByTenant = schedulesStorage.getSchedulesByTenant;
  getUpcomingShiftsForUser = schedulesStorage.getUpcomingShiftsForUser;
  getActiveShiftForUser = schedulesStorage.getActiveShiftForUser;
  getSchedulesByLocationAndDateRange = schedulesStorage.getSchedulesByLocationAndDateRange;
  getSchedulesByUserAndDateRange = schedulesStorage.getSchedulesByUserAndDateRange;
  getSchedule = schedulesStorage.getSchedule;
  createSchedule = schedulesStorage.createSchedule;
  updateSchedule = schedulesStorage.updateSchedule;
  deleteSchedule = schedulesStorage.deleteSchedule;
  publishSchedules = schedulesStorage.publishSchedules;
  countUnpublishedSchedules = schedulesStorage.countUnpublishedSchedules;
  getIntegrationsByTenant = integrationsStorage.getIntegrationsByTenant;
  createIntegration = integrationsStorage.createIntegration;
  getLocationsByTenant = locationsStorage.getLocationsByTenant;
  getLocation = locationsStorage.getLocation;
  createLocation = locationsStorage.createLocation;
  updateLocation = locationsStorage.updateLocation;
  deleteLocation = locationsStorage.deleteLocation;
  getSkillRolesByTenant = skillsStorage.getSkillRolesByTenant;
  getSkillRole = skillsStorage.getSkillRole;
  createSkillRole = skillsStorage.createSkillRole;
  updateSkillRole = skillsStorage.updateSkillRole;
  deleteSkillRole = skillsStorage.deleteSkillRole;
  getShiftTemplatesByTenant = skillsStorage.getShiftTemplatesByTenant;
  getShiftTemplate = skillsStorage.getShiftTemplate;
  createShiftTemplate = skillsStorage.createShiftTemplate;
  updateShiftTemplate = skillsStorage.updateShiftTemplate;
  deleteShiftTemplate = skillsStorage.deleteShiftTemplate;
  getUserSkillRoles = skillsStorage.getUserSkillRoles;
  addUserSkillRole = skillsStorage.addUserSkillRole;
  removeUserSkillRole = skillsStorage.removeUserSkillRole;
  setUserSkillRoles = skillsStorage.setUserSkillRoles;
  getEmployeesWithSkillRoles = skillsStorage.getEmployeesWithSkillRoles;
  getUserLocations = userLocationsStorage.getUserLocations;
  getUserLocationIds = userLocationsStorage.getUserLocationIds;
  addUserLocation = userLocationsStorage.addUserLocation;
  removeUserLocation = userLocationsStorage.removeUserLocation;
  setUserLocations = userLocationsStorage.setUserLocations;
  isUserAssignedToLocation = userLocationsStorage.isUserAssignedToLocation;
  getEmployeesWithLocations = userLocationsStorage.getEmployeesWithLocations;
  getUsersAtLocation = userLocationsStorage.getUsersAtLocation;
  getLocationOperatingHours = locationsStorage.getLocationOperatingHours;
  setLocationOperatingHours = locationsStorage.setLocationOperatingHours;
  getEmployeeAvailability = availabilityStorage.getEmployeeAvailability;
  setEmployeeAvailability = availabilityStorage.setEmployeeAvailability;
  getWebauthnCredentialsByUser = webauthnStorage.getWebauthnCredentialsByUser;
  getWebauthnCredentialByCredentialId = webauthnStorage.getWebauthnCredentialByCredentialId;
  createWebauthnCredential = webauthnStorage.createWebauthnCredential;
  updateWebauthnCredentialCounter = webauthnStorage.updateWebauthnCredentialCounter;
  deleteWebauthnCredential = webauthnStorage.deleteWebauthnCredential;
  hasUserWebauthnCredentials = webauthnStorage.hasUserWebauthnCredentials;
  getTimeEntriesForDateRange = timeEntriesStorage.getTimeEntriesForDateRange;
  getSchedulesForDateRange = schedulesStorage.getSchedulesForDateRange;
}

export const storage = new DatabaseStorage();
