/**
 * Employee Availability Storage Operations
 * @module storage/availability
 */
import { employeeAvailability, type EmployeeAvailability, type InsertEmployeeAvailability } from "@shared/schema";
import { db } from "../db";
import { eq } from "drizzle-orm";

/**
 * Get availability records for a user
 */
export async function getEmployeeAvailability(userId: string): Promise<EmployeeAvailability[]> {
  return db.select().from(employeeAvailability).where(eq(employeeAvailability.userId, userId));
}

/**
 * Set availability for a user (replaces existing)
 */
export async function setEmployeeAvailability(
  userId: string, availability: InsertEmployeeAvailability[]
): Promise<EmployeeAvailability[]> {
  await db.delete(employeeAvailability).where(eq(employeeAvailability.userId, userId));
  
  if (availability.length > 0) {
    const created = await db.insert(employeeAvailability).values(availability).returning();
    return created;
  }
  return [];
}
