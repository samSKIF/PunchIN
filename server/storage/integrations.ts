/**
 * Integration Storage Operations
 * @module storage/integrations
 */
import { integrations, type Integration, type InsertIntegration } from "@shared/schema";
import { db } from "../db";
import { eq, desc } from "drizzle-orm";

/**
 * Get all integrations for a tenant
 */
export async function getIntegrationsByTenant(tenantId: string): Promise<Integration[]> {
  return db.select().from(integrations)
    .where(eq(integrations.tenantId, tenantId))
    .orderBy(desc(integrations.createdAt));
}

/**
 * Create a new integration
 */
export async function createIntegration(integration: InsertIntegration): Promise<Integration> {
  const [created] = await db.insert(integrations).values(integration).returning();
  return created;
}
