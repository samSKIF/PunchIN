import * as storage from "./storage";
import type {
  CreateStaffingPlanRequest,
  UpdateStaffingPlanRequest,
  StaffingPlanFilters,
  StaffingPlanWithDetails,
  StaffingPlansByDay,
  BulkCreateStaffingPlanResponse,
} from "./types";
import type { DayOfWeek } from "@shared/schema";

const DAYS_ORDER: DayOfWeek[] = [
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
];

/**
 * Creates a new staffing plan entry
 * @param tenantId - Tenant ID
 * @param request - Create request data
 * @returns The created staffing plan with details
 * @throws Error if business key conflict or validation fails
 */
export async function createStaffingPlan(
  tenantId: string,
  request: CreateStaffingPlanRequest
): Promise<StaffingPlanWithDetails> {
  // Check uniqueness by business key (location + day + skill + time)
  const exists = await storage.existsByBusinessKey(
    tenantId, request.locationId ?? null, request.dayOfWeek,
    request.skillRoleId, request.startTime, request.endTime
  );
  if (exists) {
    throw new Error(`Staffing plan for this skill/day/time already exists`);
  }

  validateTimeRange(request.startTime, request.endTime);
  validateRequiredCount(request.requiredCount);

  const plan = await storage.createPlan({
    tenantId,
    name: request.name,
    locationId: request.locationId ?? null,
    dayOfWeek: request.dayOfWeek,
    skillRoleId: request.skillRoleId,
    requiredCount: request.requiredCount,
    startTime: request.startTime,
    endTime: request.endTime,
    priority: request.priority ?? 1,
    isActive: request.isActive ?? true,
  });

  const result = await storage.getPlanById(plan.id, tenantId);
  if (!result) {
    throw new Error("Failed to retrieve created staffing plan");
  }
  return result;
}

/**
 * Updates an existing staffing plan
 * @param tenantId - Tenant ID
 * @param planId - Plan ID to update
 * @param request - Update request data
 * @returns The updated staffing plan with details
 * @throws Error if plan not found or validation fails
 */
export async function updateStaffingPlan(
  tenantId: string,
  planId: string,
  request: UpdateStaffingPlanRequest
): Promise<StaffingPlanWithDetails> {
  const existing = await storage.getPlanById(planId, tenantId);
  if (!existing) {
    throw new Error("Staffing plan not found");
  }

  // Check if business key fields are changing
  const newLocationId = request.locationId !== undefined ? request.locationId : existing.locationId;
  const newDayOfWeek = request.dayOfWeek ?? existing.dayOfWeek;
  const newSkillRoleId = request.skillRoleId ?? existing.skillRoleId;
  const newStartTime = request.startTime ?? existing.startTime;
  const newEndTime = request.endTime ?? existing.endTime;

  // If any business key field is changing, validate uniqueness
  const keyChanging = newLocationId !== existing.locationId ||
    newDayOfWeek !== existing.dayOfWeek ||
    newSkillRoleId !== existing.skillRoleId ||
    newStartTime !== existing.startTime ||
    newEndTime !== existing.endTime;

  if (keyChanging) {
    const exists = await storage.existsByBusinessKey(
      tenantId, newLocationId, newDayOfWeek, newSkillRoleId, newStartTime, newEndTime, planId
    );
    if (exists) {
      throw new Error(`Staffing plan for this skill/day/time already exists`);
    }
  }

  if (request.startTime || request.endTime) {
    validateTimeRange(newStartTime, newEndTime);
  }

  if (request.requiredCount !== undefined) {
    validateRequiredCount(request.requiredCount);
  }

  await storage.updatePlan(planId, tenantId, request);

  const result = await storage.getPlanById(planId, tenantId);
  if (!result) {
    throw new Error("Failed to retrieve updated staffing plan");
  }
  return result;
}

/**
 * Deletes a staffing plan
 * @param tenantId - Tenant ID
 * @param planId - Plan ID to delete
 * @throws Error if plan not found
 */
export async function deleteStaffingPlan(
  tenantId: string,
  planId: string
): Promise<void> {
  const deleted = await storage.deletePlan(planId, tenantId);
  if (!deleted) {
    throw new Error("Staffing plan not found");
  }
}

/**
 * Gets a staffing plan by ID
 * @param tenantId - Tenant ID
 * @param planId - Plan ID
 * @returns Staffing plan with details or null
 */
export async function getStaffingPlan(
  tenantId: string,
  planId: string
): Promise<StaffingPlanWithDetails | null> {
  return storage.getPlanById(planId, tenantId);
}

/**
 * Lists all staffing plans for a tenant
 * @param tenantId - Tenant ID
 * @param filters - Optional filters
 * @returns Array of staffing plans with details
 */
export async function listStaffingPlans(
  tenantId: string,
  filters?: StaffingPlanFilters
): Promise<StaffingPlanWithDetails[]> {
  return storage.listPlans(tenantId, filters);
}

/**
 * Gets staffing plans grouped by day of week
 * @param tenantId - Tenant ID
 * @returns Array of days with their staffing plans
 */
export async function getStaffingPlansByDay(
  tenantId: string
): Promise<StaffingPlansByDay[]> {
  const allPlans = await storage.listPlans(tenantId, { isActive: true });
  
  return DAYS_ORDER.map((day) => {
    const dayPlans = allPlans.filter((p) => p.dayOfWeek === day);
    const totalRequired = dayPlans.reduce((sum, p) => sum + p.requiredCount, 0);
    return {
      dayOfWeek: day,
      plans: dayPlans,
      totalRequired,
    };
  });
}

/**
 * Creates multiple staffing plans in a single operation
 * Checks uniqueness by business key (location + day + skill + time)
 * @param tenantId - Tenant ID
 * @param entries - Array of create requests
 * @returns Created plans and any errors
 */
export async function bulkCreateStaffingPlans(
  tenantId: string,
  entries: CreateStaffingPlanRequest[]
): Promise<BulkCreateStaffingPlanResponse> {
  const created: StaffingPlanWithDetails[] = [];
  const errors: { index: number; message: string }[] = [];
  const usedKeys = new Set<string>();

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    try {
      const businessKey = `${entry.locationId || ""}|${entry.dayOfWeek}|${entry.skillRoleId}|${entry.startTime}|${entry.endTime}`;
      
      // Check for duplicates within the batch
      if (usedKeys.has(businessKey)) {
        throw new Error(`Duplicate entry for this skill/time in batch`);
      }

      // Check uniqueness against existing plans in DB by business key
      const exists = await storage.existsByBusinessKey(
        tenantId, entry.locationId ?? null, entry.dayOfWeek,
        entry.skillRoleId, entry.startTime, entry.endTime
      );
      if (exists) {
        throw new Error(`Staffing plan for this skill/day/time already exists`);
      }

      validateTimeRange(entry.startTime, entry.endTime);
      validateRequiredCount(entry.requiredCount);

      const plan = await storage.createPlan({
        tenantId,
        name: entry.name,
        locationId: entry.locationId ?? null,
        dayOfWeek: entry.dayOfWeek,
        skillRoleId: entry.skillRoleId,
        requiredCount: entry.requiredCount,
        startTime: entry.startTime,
        endTime: entry.endTime,
        priority: entry.priority ?? 1,
        isActive: entry.isActive ?? true,
      });

      usedKeys.add(businessKey);
      const result = await storage.getPlanById(plan.id, tenantId);
      if (result) created.push(result);
    } catch (error) {
      errors.push({ index: i, message: error instanceof Error ? error.message : "Unknown error" });
    }
  }

  return { created, errors };
}

/**
 * Validates time range format and logic
 * @param startTime - Start time in HH:MM format
 * @param endTime - End time in HH:MM format
 * @throws Error if times are invalid
 */
function validateTimeRange(startTime: string, endTime: string): void {
  const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;
  if (!timeRegex.test(startTime)) {
    throw new Error("Invalid start time format. Use HH:MM (24-hour)");
  }
  if (!timeRegex.test(endTime)) {
    throw new Error("Invalid end time format. Use HH:MM (24-hour)");
  }
}

/**
 * Validates required count is a positive integer
 * @param count - Required employee count
 * @throws Error if count is invalid
 */
function validateRequiredCount(count: number): void {
  if (!Number.isInteger(count) || count < 1) {
    throw new Error("Required count must be a positive integer");
  }
}
