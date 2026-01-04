import { db } from "../../db";
import { shiftTemplates, shiftTemplateRequirements, skillRoles } from "@shared/schema";
import { eq, and, arrayContains } from "drizzle-orm";
import type { InsertShiftTemplate, InsertShiftTemplateRequirement, DayOfWeek } from "@shared/schema";
import type { ShiftTemplateWithRequirements, ShiftTemplateFilters } from "./types";

/**
 * Creates a new shift template
 * @param data - Template data to insert
 * @returns The created template
 */
export async function createTemplate(data: InsertShiftTemplate) {
  const [template] = await db.insert(shiftTemplates).values(data).returning();
  return template;
}

/**
 * Creates multiple requirements for a template
 * @param requirements - Array of requirements to insert
 * @returns The created requirements
 */
export async function createRequirements(requirements: InsertShiftTemplateRequirement[]) {
  if (requirements.length === 0) return [];
  return db.insert(shiftTemplateRequirements).values(requirements).returning();
}

/**
 * Gets a template by ID with its requirements
 * @param templateId - Template ID
 * @param tenantId - Tenant ID for isolation
 * @returns Template with requirements or null
 */
export async function getTemplateById(
  templateId: string,
  tenantId: string
): Promise<ShiftTemplateWithRequirements | null> {
  const template = await db.query.shiftTemplates.findFirst({
    where: and(eq(shiftTemplates.id, templateId), eq(shiftTemplates.tenantId, tenantId)),
    with: { requirements: { with: { skillRole: true } }, location: true },
  });
  return template as ShiftTemplateWithRequirements | null;
}

/**
 * Lists all templates for a tenant with optional filters
 * @param tenantId - Tenant ID
 * @param filters - Optional filters
 * @returns Array of templates with requirements
 */
export async function listTemplates(
  tenantId: string,
  filters?: ShiftTemplateFilters
): Promise<ShiftTemplateWithRequirements[]> {
  const conditions = [eq(shiftTemplates.tenantId, tenantId)];
  
  if (filters?.locationId) {
    conditions.push(eq(shiftTemplates.locationId, filters.locationId));
  }
  if (filters?.isActive !== undefined) {
    conditions.push(eq(shiftTemplates.isActive, filters.isActive));
  }
  
  const templates = await db.query.shiftTemplates.findMany({
    where: and(...conditions),
    with: { requirements: { with: { skillRole: true } }, location: true },
    orderBy: (t, { asc }) => [asc(t.name)],
  });
  
  if (filters?.dayOfWeek) {
    return (templates as ShiftTemplateWithRequirements[]).filter(
      (t) => !t.daysOfWeek || t.daysOfWeek.includes(filters.dayOfWeek as DayOfWeek)
    );
  }
  
  return templates as ShiftTemplateWithRequirements[];
}

/**
 * Updates a template
 * @param templateId - Template ID to update
 * @param tenantId - Tenant ID for isolation
 * @param data - Partial update data
 * @returns Updated template or null
 */
export async function updateTemplate(
  templateId: string,
  tenantId: string,
  data: Partial<InsertShiftTemplate>
) {
  const [updated] = await db
    .update(shiftTemplates)
    .set(data)
    .where(and(eq(shiftTemplates.id, templateId), eq(shiftTemplates.tenantId, tenantId)))
    .returning();
  return updated || null;
}

/**
 * Deletes all requirements for a template
 * @param templateId - Template ID
 */
export async function deleteRequirementsByTemplate(templateId: string) {
  await db.delete(shiftTemplateRequirements).where(eq(shiftTemplateRequirements.templateId, templateId));
}

/**
 * Deletes a template
 * @param templateId - Template ID
 * @param tenantId - Tenant ID for isolation
 * @returns True if deleted
 */
export async function deleteTemplate(templateId: string, tenantId: string): Promise<boolean> {
  const result = await db
    .delete(shiftTemplates)
    .where(and(eq(shiftTemplates.id, templateId), eq(shiftTemplates.tenantId, tenantId)))
    .returning({ id: shiftTemplates.id });
  return result.length > 0;
}

/**
 * Checks if a template name is unique within a tenant
 * @param tenantId - Tenant ID
 * @param name - Template name
 * @param excludeId - Optional ID to exclude (for updates)
 * @returns True if unique
 */
export async function isNameUnique(tenantId: string, name: string, excludeId?: string): Promise<boolean> {
  const existing = await db.query.shiftTemplates.findFirst({
    where: and(eq(shiftTemplates.tenantId, tenantId), eq(shiftTemplates.name, name)),
  });
  return !existing || existing.id === excludeId;
}
