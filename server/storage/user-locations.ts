/**
 * User Location Storage Operations
 * @module storage/user-locations
 * Manages employee-to-location assignments for scheduling restrictions
 */
import { 
  userLocations, locations, users,
  type UserLocation, type InsertUserLocation,
  type Location, type User
} from "@shared/schema";
import { db } from "../db";
import { eq, and, inArray } from "drizzle-orm";

/**
 * Get all location assignments for a user
 * @param userId - The user ID to fetch locations for
 * @returns Array of user location assignments with location details
 */
export async function getUserLocations(userId: string): Promise<Array<UserLocation & { location: Location }>> {
  const results = await db.select({ userLocation: userLocations, location: locations })
    .from(userLocations)
    .innerJoin(locations, eq(userLocations.locationId, locations.id))
    .where(eq(userLocations.userId, userId));

  return results.map(r => ({ ...r.userLocation, location: r.location }));
}

/**
 * Get just the location IDs assigned to a user
 * @param userId - The user ID to fetch location IDs for
 * @returns Array of location IDs
 */
export async function getUserLocationIds(userId: string): Promise<string[]> {
  const results = await db.select({ locationId: userLocations.locationId })
    .from(userLocations)
    .where(eq(userLocations.userId, userId));

  return results.map(r => r.locationId);
}

/**
 * Add a location assignment to a user
 * @param userLocation - The user-location assignment to create
 * @returns The created assignment
 */
export async function addUserLocation(userLocation: InsertUserLocation): Promise<UserLocation> {
  const [created] = await db.insert(userLocations).values(userLocation).returning();
  return created;
}

/**
 * Remove a location assignment from a user
 * @param userId - The user ID
 * @param locationId - The location ID to remove
 * @returns True if deleted
 */
export async function removeUserLocation(userId: string, locationId: string): Promise<boolean> {
  await db.delete(userLocations).where(
    and(eq(userLocations.userId, userId), eq(userLocations.locationId, locationId))
  );
  return true;
}

/**
 * Set all location assignments for a user (replaces existing)
 * @param userId - The user ID
 * @param locationIds - Array of location IDs to assign
 */
export async function setUserLocations(userId: string, locationIds: string[]): Promise<void> {
  await db.delete(userLocations).where(eq(userLocations.userId, userId));
  
  if (locationIds.length > 0) {
    await db.insert(userLocations).values(locationIds.map(locationId => ({ userId, locationId })));
  }
}

/**
 * Check if a user is assigned to a specific location
 * @param userId - The user ID
 * @param locationId - The location ID to check
 * @returns True if user is assigned to the location
 */
export async function isUserAssignedToLocation(userId: string, locationId: string): Promise<boolean> {
  const [assignment] = await db.select({ id: userLocations.id })
    .from(userLocations)
    .where(and(eq(userLocations.userId, userId), eq(userLocations.locationId, locationId)))
    .limit(1);

  return !!assignment;
}

/**
 * Get employees with their assigned location IDs
 * @param tenantId - The tenant ID
 * @returns Array of users with their location ID arrays
 */
export async function getEmployeesWithLocations(tenantId: string): Promise<Array<{ user: User; locationIds: string[] }>> {
  const employeesList = await db.select().from(users)
    .where(and(eq(users.tenantId, tenantId), eq(users.isActive, true)));

  const userIds = employeesList.map(e => e.id);
  if (userIds.length === 0) return [];

  const assignments = await db.select({ userId: userLocations.userId, locationId: userLocations.locationId })
    .from(userLocations)
    .where(inArray(userLocations.userId, userIds));

  const locationMap = new Map<string, string[]>();
  for (const a of assignments) {
    const existing = locationMap.get(a.userId) || [];
    existing.push(a.locationId);
    locationMap.set(a.userId, existing);
  }

  return employeesList.map(emp => ({ user: emp, locationIds: locationMap.get(emp.id) || [] }));
}

/**
 * Get all users assigned to a specific location
 * @param locationId - The location ID
 * @returns Array of users assigned to the location
 */
export async function getUsersAtLocation(locationId: string): Promise<User[]> {
  const results = await db.select({ user: users })
    .from(userLocations)
    .innerJoin(users, eq(userLocations.userId, users.id))
    .where(eq(userLocations.locationId, locationId));

  return results.map(r => r.user);
}
