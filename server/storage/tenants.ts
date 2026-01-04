/**
 * Tenant Storage Operations
 * @module storage/tenants
 */
import { tenants, type Tenant, type InsertTenant } from "@shared/schema";
import { db } from "../db";
import { eq, desc } from "drizzle-orm";

/**
 * Get all tenants ordered by creation date
 */
export async function getAllTenants(): Promise<Tenant[]> {
  return db.select().from(tenants).orderBy(desc(tenants.createdAt));
}

/**
 * Get a tenant by ID
 */
export async function getTenant(id: string): Promise<Tenant | undefined> {
  const [tenant] = await db.select().from(tenants).where(eq(tenants.id, id));
  return tenant || undefined;
}

/**
 * Get a tenant by company code (case-insensitive)
 */
export async function getTenantByCompanyCode(companyCode: string): Promise<Tenant | undefined> {
  const [tenant] = await db.select().from(tenants).where(eq(tenants.companyCode, companyCode.toUpperCase()));
  return tenant || undefined;
}

/**
 * Create a new tenant with uppercase company code
 */
export async function createTenant(tenant: InsertTenant): Promise<Tenant> {
  const [created] = await db.insert(tenants).values({
    ...tenant,
    companyCode: tenant.companyCode.toUpperCase(),
  }).returning();
  return created;
}

/**
 * Update a tenant
 */
export async function updateTenant(id: string, tenant: Partial<InsertTenant>): Promise<Tenant | undefined> {
  const updateData = { ...tenant };
  if (updateData.companyCode) {
    updateData.companyCode = updateData.companyCode.toUpperCase();
  }
  const [updated] = await db.update(tenants).set(updateData).where(eq(tenants.id, id)).returning();
  return updated || undefined;
}
