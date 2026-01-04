import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireRole } from "../../auth";
import * as service from "./service";
import type { ShiftTemplateFilters } from "./types";
import type { DayOfWeek } from "@shared/schema";

const router = Router();

const dayOfWeekValues = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;

const createTemplateSchema = z.object({
  name: z.string().min(1, "Name is required"),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, "Time must be HH:MM format"),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, "Time must be HH:MM format"),
  daysOfWeek: z.array(z.enum(dayOfWeekValues)).nullable().optional(),
  locationId: z.string().nullable().optional(),
  color: z.string().optional(),
  isActive: z.boolean().optional(),
  requirements: z.array(z.object({
    skillRoleId: z.string().min(1),
    requiredCount: z.number().int().min(1),
    priority: z.number().int().min(1).max(3).optional(),
  })).optional(),
});

const updateTemplateSchema = createTemplateSchema.partial();

/** POST /api/shift-templates - Create a new template */
router.post("/", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const parsed = createTemplateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }

    const template = await service.createShiftTemplate(tenantId, parsed.data);
    res.status(201).json(template);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create template";
    res.status(400).json({ error: message });
  }
});

/** GET /api/shift-templates - List all templates */
router.get("/", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const filters: ShiftTemplateFilters = {};
    if (req.query.locationId) filters.locationId = String(req.query.locationId);
    if (req.query.isActive !== undefined) filters.isActive = req.query.isActive === "true";
    if (req.query.dayOfWeek) filters.dayOfWeek = String(req.query.dayOfWeek) as DayOfWeek;

    const templates = await service.listShiftTemplates(tenantId, filters);
    res.json({ templates, total: templates.length });
  } catch (error) {
    res.status(500).json({ error: "Failed to list templates" });
  }
});

/** GET /api/shift-templates/for-date/:date - Get templates for a specific date */
router.get("/for-date/:date", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const date = new Date(req.params.date);
    if (isNaN(date.getTime())) {
      return res.status(400).json({ error: "Invalid date format" });
    }

    const locationId = req.query.locationId ? String(req.query.locationId) : undefined;
    const templates = await service.getTemplatesForDate(tenantId, date, locationId);
    res.json({ templates, date: req.params.date });
  } catch (error) {
    res.status(500).json({ error: "Failed to get templates for date" });
  }
});

/** GET /api/shift-templates/:id - Get a single template */
router.get("/:id", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const template = await service.getShiftTemplate(tenantId, req.params.id);
    if (!template) return res.status(404).json({ error: "Template not found" });
    res.json(template);
  } catch (error) {
    res.status(500).json({ error: "Failed to get template" });
  }
});

/** PATCH /api/shift-templates/:id - Update a template */
router.patch("/:id", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const parsed = updateTemplateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.errors[0].message });
    }

    const template = await service.updateShiftTemplate(tenantId, req.params.id, parsed.data);
    if (!template) return res.status(404).json({ error: "Template not found" });
    res.json(template);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update template";
    res.status(400).json({ error: message });
  }
});

/** DELETE /api/shift-templates/:id - Delete a template */
router.delete("/:id", requireAuth, requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(403).json({ error: "Tenant context required" });

    const deleted = await service.deleteShiftTemplate(tenantId, req.params.id);
    if (!deleted) return res.status(404).json({ error: "Template not found" });
    res.status(204).send();
  } catch (error) {
    res.status(500).json({ error: "Failed to delete template" });
  }
});

export default router;
