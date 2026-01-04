import * as storage from "./storage";
import type {
  CreateShiftTemplateRequest,
  UpdateShiftTemplateRequest,
  ShiftTemplateWithRequirements,
  ShiftTemplateFilters,
} from "./types";

/**
 * Creates a new shift template with optional requirements
 * @param tenantId - Tenant ID
 * @param request - Template creation request
 * @returns Created template with requirements
 * @throws Error if name is not unique
 */
export async function createShiftTemplate(
  tenantId: string,
  request: CreateShiftTemplateRequest
): Promise<ShiftTemplateWithRequirements> {
  const isUnique = await storage.isNameUnique(tenantId, request.name);
  if (!isUnique) {
    throw new Error(`Template name "${request.name}" already exists`);
  }

  const template = await storage.createTemplate({
    tenantId,
    name: request.name,
    startTime: request.startTime,
    endTime: request.endTime,
    daysOfWeek: request.daysOfWeek ?? null,
    locationId: request.locationId ?? null,
    color: request.color ?? "#6366f1",
    isActive: request.isActive ?? true,
  });

  if (request.requirements && request.requirements.length > 0) {
    await storage.createRequirements(
      request.requirements.map((req) => ({
        templateId: template.id,
        skillRoleId: req.skillRoleId,
        requiredCount: req.requiredCount,
        priority: req.priority ?? 1,
      }))
    );
  }

  const result = await storage.getTemplateById(template.id, tenantId);
  if (!result) throw new Error("Failed to retrieve created template");
  return result;
}

/**
 * Gets a shift template by ID
 * @param tenantId - Tenant ID
 * @param templateId - Template ID
 * @returns Template or null
 */
export async function getShiftTemplate(
  tenantId: string,
  templateId: string
): Promise<ShiftTemplateWithRequirements | null> {
  return storage.getTemplateById(templateId, tenantId);
}

/**
 * Lists all shift templates for a tenant
 * @param tenantId - Tenant ID
 * @param filters - Optional filters
 * @returns Array of templates
 */
export async function listShiftTemplates(
  tenantId: string,
  filters?: ShiftTemplateFilters
): Promise<ShiftTemplateWithRequirements[]> {
  return storage.listTemplates(tenantId, filters);
}

/**
 * Updates an existing shift template
 * @param tenantId - Tenant ID
 * @param templateId - Template ID
 * @param request - Update request
 * @returns Updated template or null
 * @throws Error if name conflict
 */
export async function updateShiftTemplate(
  tenantId: string,
  templateId: string,
  request: UpdateShiftTemplateRequest
): Promise<ShiftTemplateWithRequirements | null> {
  const existing = await storage.getTemplateById(templateId, tenantId);
  if (!existing) return null;

  if (request.name && request.name !== existing.name) {
    const isUnique = await storage.isNameUnique(tenantId, request.name, templateId);
    if (!isUnique) {
      throw new Error(`Template name "${request.name}" already exists`);
    }
  }

  await storage.updateTemplate(templateId, tenantId, {
    ...(request.name && { name: request.name }),
    ...(request.startTime && { startTime: request.startTime }),
    ...(request.endTime && { endTime: request.endTime }),
    ...(request.daysOfWeek !== undefined && { daysOfWeek: request.daysOfWeek }),
    ...(request.locationId !== undefined && { locationId: request.locationId }),
    ...(request.color && { color: request.color }),
    ...(request.isActive !== undefined && { isActive: request.isActive }),
  });

  if (request.requirements !== undefined) {
    await storage.deleteRequirementsByTemplate(templateId);
    if (request.requirements.length > 0) {
      await storage.createRequirements(
        request.requirements.map((req) => ({
          templateId,
          skillRoleId: req.skillRoleId,
          requiredCount: req.requiredCount,
          priority: req.priority ?? 1,
        }))
      );
    }
  }

  return storage.getTemplateById(templateId, tenantId);
}

/**
 * Deletes a shift template
 * @param tenantId - Tenant ID
 * @param templateId - Template ID
 * @returns True if deleted
 */
export async function deleteShiftTemplate(tenantId: string, templateId: string): Promise<boolean> {
  return storage.deleteTemplate(templateId, tenantId);
}

/**
 * Gets templates applicable to a specific date
 * @param tenantId - Tenant ID
 * @param date - Date to check
 * @param locationId - Optional location filter
 * @returns Array of applicable templates
 */
export async function getTemplatesForDate(
  tenantId: string,
  date: Date,
  locationId?: string
): Promise<ShiftTemplateWithRequirements[]> {
  const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const dayOfWeek = dayNames[date.getDay()] as ShiftTemplateFilters["dayOfWeek"];
  
  return storage.listTemplates(tenantId, {
    dayOfWeek,
    locationId,
    isActive: true,
  });
}
