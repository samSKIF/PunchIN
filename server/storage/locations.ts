/**
 * Location Storage Operations
 * @module storage/locations
 */
import { 
  locations, locationOperatingHours,
  type Location, type InsertLocation,
  type LocationOperatingHours, type InsertLocationOperatingHours 
} from "@shared/schema";
import { db } from "../db";
import { eq, desc } from "drizzle-orm";

/**
 * Get all locations for a tenant
 */
export async function getLocationsByTenant(tenantId: string): Promise<Location[]> {
  return db.select().from(locations).where(eq(locations.tenantId, tenantId)).orderBy(desc(locations.createdAt));
}

/**
 * Get a location by ID
 */
export async function getLocation(id: string): Promise<Location | undefined> {
  const [location] = await db.select().from(locations).where(eq(locations.id, id));
  return location || undefined;
}

/**
 * Create a new location
 */
export async function createLocation(location: InsertLocation): Promise<Location> {
  const [created] = await db.insert(locations).values(location).returning();
  return created;
}

/**
 * Update a location
 */
export async function updateLocation(id: string, location: Partial<InsertLocation>): Promise<Location | undefined> {
  const [updated] = await db.update(locations).set(location).where(eq(locations.id, id)).returning();
  return updated || undefined;
}

/**
 * Delete a location
 */
export async function deleteLocation(id: string): Promise<boolean> {
  await db.delete(locations).where(eq(locations.id, id));
  return true;
}

/**
 * Get operating hours for a location
 */
export async function getLocationOperatingHours(locationId: string): Promise<LocationOperatingHours[]> {
  return db.select().from(locationOperatingHours).where(eq(locationOperatingHours.locationId, locationId));
}

/**
 * Set operating hours for a location (replaces existing)
 */
export async function setLocationOperatingHours(
  locationId: string, hours: InsertLocationOperatingHours[]
): Promise<LocationOperatingHours[]> {
  await db.delete(locationOperatingHours).where(eq(locationOperatingHours.locationId, locationId));
  
  if (hours.length > 0) {
    const created = await db.insert(locationOperatingHours).values(hours).returning();
    return created;
  }
  return [];
}
