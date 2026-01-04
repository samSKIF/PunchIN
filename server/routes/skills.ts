import { Router, Request, Response } from "express";
import { storage } from "../storage";
import { requireRole } from "../auth";
import { isDatabaseError } from "@shared/api-types";

const router = Router();
const authAll = requireRole("tenant_admin", "manager", "employee");
const authAdmin = requireRole("tenant_admin");

router.get("/skill-roles", authAll, async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });
    res.json(await storage.getSkillRolesByTenant(req.session.tenantId));
  } catch {
    res.status(500).json({ error: "Failed to fetch skill roles" });
  }
});

router.post("/skill-roles", authAdmin, async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });
    const { name, description, color, coverageTargetMode, coverageTargetValue } = req.body;
    if (!name) return res.status(400).json({ error: "Role name is required" });
    
    // Validate coverage target
    if (coverageTargetMode && !["percentage", "absolute"].includes(coverageTargetMode)) {
      return res.status(400).json({ error: "Invalid coverage target mode" });
    }
    if (coverageTargetValue !== undefined) {
      if (coverageTargetMode === "percentage" && (coverageTargetValue < 1 || coverageTargetValue > 100)) {
        return res.status(400).json({ error: "Percentage must be between 1 and 100" });
      }
      if (coverageTargetMode === "absolute" && coverageTargetValue < 1) {
        return res.status(400).json({ error: "Absolute value must be at least 1" });
      }
    }
    
    const skillRole = await storage.createSkillRole({
      tenantId: req.session.tenantId,
      name,
      description: description || null,
      color: color || "#6366f1",
      coverageTargetMode: coverageTargetMode || "percentage",
      coverageTargetValue: coverageTargetValue ?? 20,
    });
    res.status(201).json(skillRole);
  } catch {
    res.status(500).json({ error: "Failed to create skill role" });
  }
});

router.patch("/skill-roles/:id", authAdmin, async (req: Request, res: Response) => {
  try {
    const existing = await storage.getSkillRole(req.params.id);
    if (!existing || existing.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Skill role not found" });
    }
    const { name, description, color, coverageTargetMode, coverageTargetValue } = req.body;
    
    // Validate coverage target
    const mode = coverageTargetMode || existing.coverageTargetMode;
    if (coverageTargetMode && !["percentage", "absolute"].includes(coverageTargetMode)) {
      return res.status(400).json({ error: "Invalid coverage target mode" });
    }
    if (coverageTargetValue !== undefined) {
      if (mode === "percentage" && (coverageTargetValue < 1 || coverageTargetValue > 100)) {
        return res.status(400).json({ error: "Percentage must be between 1 and 100" });
      }
      if (mode === "absolute" && coverageTargetValue < 1) {
        return res.status(400).json({ error: "Absolute value must be at least 1" });
      }
    }
    
    const skillRole = await storage.updateSkillRole(req.params.id, {
      name: name || existing.name,
      description: description !== undefined ? description : existing.description,
      color: color || existing.color,
      coverageTargetMode: coverageTargetMode || existing.coverageTargetMode,
      coverageTargetValue: coverageTargetValue ?? existing.coverageTargetValue,
    });
    res.json(skillRole);
  } catch {
    res.status(500).json({ error: "Failed to update skill role" });
  }
});

router.delete("/skill-roles/:id", authAdmin, async (req: Request, res: Response) => {
  try {
    const existing = await storage.getSkillRole(req.params.id);
    if (!existing || existing.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Skill role not found" });
    }
    await storage.deleteSkillRole(req.params.id);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Failed to delete skill role" });
  }
});

router.get("/shift-templates", authAll, async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });
    res.json(await storage.getShiftTemplatesByTenant(req.session.tenantId));
  } catch {
    res.status(500).json({ error: "Failed to fetch shift templates" });
  }
});

router.post("/shift-templates", authAdmin, async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });
    const { name, startTime, endTime, defaultRoleId, color } = req.body;
    if (!name || !startTime || !endTime) {
      return res.status(400).json({ error: "Name, start time, and end time are required" });
    }
    const template = await storage.createShiftTemplate({
      tenantId: req.session.tenantId,
      name,
      startTime,
      endTime,
      defaultRoleId: defaultRoleId || null,
      color: color || "#6366f1",
    });
    res.status(201).json(template);
  } catch (error) {
    if (isDatabaseError(error) && error.code === "23505") {
      return res.status(400).json({ error: "A shift template with this name already exists" });
    }
    res.status(500).json({ error: "Failed to create shift template" });
  }
});

router.patch("/shift-templates/:id", authAdmin, async (req: Request, res: Response) => {
  try {
    const existing = await storage.getShiftTemplate(req.params.id);
    if (!existing || existing.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Shift template not found" });
    }
    const { name, startTime, endTime, defaultRoleId, color } = req.body;
    const template = await storage.updateShiftTemplate(req.params.id, {
      name: name || existing.name,
      startTime: startTime || existing.startTime,
      endTime: endTime || existing.endTime,
      defaultRoleId: defaultRoleId !== undefined ? defaultRoleId : existing.defaultRoleId,
      color: color || existing.color,
    });
    res.json(template);
  } catch (error) {
    if (isDatabaseError(error) && error.code === "23505") {
      return res.status(400).json({ error: "A shift template with this name already exists" });
    }
    res.status(500).json({ error: "Failed to update shift template" });
  }
});

router.delete("/shift-templates/:id", authAdmin, async (req: Request, res: Response) => {
  try {
    const existing = await storage.getShiftTemplate(req.params.id);
    if (!existing || existing.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Shift template not found" });
    }
    await storage.deleteShiftTemplate(req.params.id);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Failed to delete shift template" });
  }
});

export default router;
