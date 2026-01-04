import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../auth";
import * as service from "./service";
import type { StaffingPlanFilters } from "./types";
import type { DayOfWeek } from "@shared/schema";

const router = Router();

const dayOfWeekValues = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;

const createPlanSchema = z.object({
  name: z.string().min(1, "Name is required"),
  dayOfWeek: z.enum(dayOfWeekValues, { errorMap: () => ({ message: "Invalid day of week" }) }),
  skillRoleId: z.string().min(1, "Skill role is required"),
  requiredCount: z.number().int().min(1, "At least 1 staff required"),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Time must be HH:MM format"),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Time must be HH:MM format"),
  locationId: z.string().nullable().optional(),
  priority: z.number().int().min(1).max(10).optional(),
  isActive: z.boolean().optional(),
});

const updatePlanSchema = createPlanSchema.partial();

const bulkCreateSchema = z.object({
  entries: z.array(createPlanSchema).min(1, "At least one entry is required").max(50, "Maximum 50 entries per request"),
});

/** POST /api/staffing-plan/bulk - Create multiple staffing plans at once */
router.post("/bulk", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const parsed = bulkCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }

    const result = await service.bulkCreateStaffingPlans(tenantId, parsed.data.entries);
    res.status(201).json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create staffing plans";
    res.status(400).json({ error: message });
  }
});

/** POST /api/staffing-plan - Create a new staffing plan */
router.post("/", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const parsed = createPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }

    const plan = await service.createStaffingPlan(tenantId, parsed.data);
    res.status(201).json(plan);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create staffing plan";
    res.status(400).json({ error: message });
  }
});

/** GET /api/staffing-plan - List all staffing plans */
router.get("/", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const filters: StaffingPlanFilters = {};
    if (req.query.locationId) filters.locationId = String(req.query.locationId);
    if (req.query.skillRoleId) filters.skillRoleId = String(req.query.skillRoleId);
    if (req.query.dayOfWeek) filters.dayOfWeek = String(req.query.dayOfWeek) as DayOfWeek;
    if (req.query.isActive !== undefined) filters.isActive = req.query.isActive === "true";

    const plans = await service.listStaffingPlans(tenantId, filters);
    res.json({ plans, total: plans.length });
  } catch (error) {
    res.status(500).json({ error: "Failed to list staffing plans" });
  }
});

/** GET /api/staffing-plan/by-day - Get staffing plans grouped by day */
router.get("/by-day", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const plansByDay = await service.getStaffingPlansByDay(tenantId);
    res.json(plansByDay);
  } catch (error) {
    res.status(500).json({ error: "Failed to get staffing plans by day" });
  }
});

/** GET /api/staffing-plan/:id - Get a single staffing plan */
router.get("/:id", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const plan = await service.getStaffingPlan(tenantId, req.params.id);
    if (!plan) return res.status(404).json({ error: "Staffing plan not found" });
    res.json(plan);
  } catch (error) {
    res.status(500).json({ error: "Failed to get staffing plan" });
  }
});

/** PATCH /api/staffing-plan/:id - Update a staffing plan */
router.patch("/:id", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const parsed = updatePlanSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }

    const plan = await service.updateStaffingPlan(tenantId, req.params.id, parsed.data);
    res.json(plan);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update staffing plan";
    const status = message.includes("not found") ? 404 : 400;
    res.status(status).json({ error: message });
  }
});

/** DELETE /api/staffing-plan/:id - Delete a staffing plan */
router.delete("/:id", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    await service.deleteStaffingPlan(tenantId, req.params.id);
    res.status(204).send();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete staffing plan";
    const status = message.includes("not found") ? 404 : 500;
    res.status(status).json({ error: message });
  }
});

export default router;
