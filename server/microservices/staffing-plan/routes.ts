import { Router, type Request, type Response } from "express";
import { requireAuth, requireRole } from "../../auth";
import * as service from "./service";
import type { CreateStaffingPlanRequest, UpdateStaffingPlanRequest } from "./types";
import type { DayOfWeek } from "@shared/schema";

const router = Router();

/** All routes require authentication and admin/manager role */
router.use(requireAuth, requireRole("tenant_admin", "manager"));

/**
 * GET /api/staffing-plan
 * Lists all staffing plans for the tenant
 */
router.get("/", async (req: Request, res: Response) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) {
      return res.status(400).json({ error: "Tenant context required" });
    }

    const { locationId, skillRoleId, dayOfWeek, isActive } = req.query;
    
    const plans = await service.listStaffingPlans(tenantId, {
      locationId: locationId as string | undefined,
      skillRoleId: skillRoleId as string | undefined,
      dayOfWeek: dayOfWeek as DayOfWeek | undefined,
      isActive: isActive === "true" ? true : isActive === "false" ? false : undefined,
    });

    return res.json(plans);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to list staffing plans";
    return res.status(500).json({ error: message });
  }
});

/**
 * GET /api/staffing-plan/by-day
 * Gets staffing plans grouped by day of week
 */
router.get("/by-day", async (req: Request, res: Response) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) {
      return res.status(400).json({ error: "Tenant context required" });
    }

    const plansByDay = await service.getStaffingPlansByDay(tenantId);
    return res.json(plansByDay);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to get staffing plans by day";
    return res.status(500).json({ error: message });
  }
});

/**
 * GET /api/staffing-plan/:id
 * Gets a single staffing plan by ID
 */
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) {
      return res.status(400).json({ error: "Tenant context required" });
    }

    const plan = await service.getStaffingPlan(tenantId, req.params.id);
    if (!plan) {
      return res.status(404).json({ error: "Staffing plan not found" });
    }

    return res.json(plan);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to get staffing plan";
    return res.status(500).json({ error: message });
  }
});

/**
 * POST /api/staffing-plan
 * Creates a new staffing plan
 */
router.post("/", async (req: Request, res: Response) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) {
      return res.status(400).json({ error: "Tenant context required" });
    }

    const request = req.body as CreateStaffingPlanRequest;
    
    if (!request.name || !request.dayOfWeek || !request.skillRoleId || 
        !request.requiredCount || !request.startTime || !request.endTime) {
      return res.status(400).json({ 
        error: "Name, dayOfWeek, skillRoleId, requiredCount, startTime, and endTime are required" 
      });
    }

    const plan = await service.createStaffingPlan(tenantId, request);
    return res.status(201).json(plan);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create staffing plan";
    const status = message.includes("already exists") ? 409 : 400;
    return res.status(status).json({ error: message });
  }
});

/**
 * PATCH /api/staffing-plan/:id
 * Updates an existing staffing plan
 */
router.patch("/:id", async (req: Request, res: Response) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) {
      return res.status(400).json({ error: "Tenant context required" });
    }

    const request = req.body as UpdateStaffingPlanRequest;
    const plan = await service.updateStaffingPlan(tenantId, req.params.id, request);
    return res.json(plan);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update staffing plan";
    const status = message.includes("not found") ? 404 : 
                   message.includes("already exists") ? 409 : 400;
    return res.status(status).json({ error: message });
  }
});

/**
 * DELETE /api/staffing-plan/:id
 * Deletes a staffing plan
 */
router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) {
      return res.status(400).json({ error: "Tenant context required" });
    }

    await service.deleteStaffingPlan(tenantId, req.params.id);
    return res.status(204).send();
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to delete staffing plan";
    const status = message.includes("not found") ? 404 : 500;
    return res.status(status).json({ error: message });
  }
});

export default router;
