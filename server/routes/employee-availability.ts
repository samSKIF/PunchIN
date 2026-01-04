import { Router, Request, Response } from "express";
import { storage } from "../storage";
import { requireRole } from "../auth";
import type { AvailabilityEntry } from "@shared/api-types";

const router = Router();

// Get availability for an employee
router.get("/employees/:id/availability", requireRole("tenant_admin", "manager", "employee"), async (req: Request, res: Response) => {
  try {
    const employee = await storage.getUser(req.params.id);
    if (!employee || employee.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Employee not found" });
    }
    
    if (req.session.role === "employee" && req.session.userId !== req.params.id) {
      return res.status(403).json({ error: "You can only view your own availability" });
    }
    
    const availability = await storage.getEmployeeAvailability(req.params.id);
    res.json(availability);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch availability" });
  }
});

// Set availability for an employee
router.put("/employees/:id/availability", requireRole("tenant_admin", "manager", "employee"), async (req: Request, res: Response) => {
  try {
    const employee = await storage.getUser(req.params.id);
    if (!employee || employee.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Employee not found" });
    }
    
    const tenant = await storage.getTenant(req.session.tenantId!);
    const permission = tenant?.availabilityEditPermission || "admin_only";
    
    const canEdit = 
      req.session.role === "tenant_admin" ||
      (permission === "admin_manager" && req.session.role === "manager") ||
      (permission === "admin_manager_employee" && (req.session.role === "manager" || req.session.userId === req.params.id));
    
    if (!canEdit) {
      return res.status(403).json({ error: "You don't have permission to edit availability" });
    }
    
    const { availability } = req.body;
    if (!Array.isArray(availability)) {
      return res.status(400).json({ error: "availability must be an array" });
    }
    
    const formattedAvailability = availability.map((a: AvailabilityEntry) => ({
      userId: req.params.id,
      dayOfWeek: a.dayOfWeek,
      isAvailable: a.isAvailable ?? true,
      startTime: a.startTime || null,
      endTime: a.endTime || null,
    }));
    
    const created = await storage.setEmployeeAvailability(req.params.id, formattedAvailability);
    res.json(created);
  } catch (error) {
    res.status(500).json({ error: "Failed to update availability" });
  }
});

// Get own availability
router.get("/my-availability", requireRole("tenant_admin", "manager", "employee"), async (req: Request, res: Response) => {
  try {
    const availability = await storage.getEmployeeAvailability(req.session.userId!);
    res.json(availability);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch your availability" });
  }
});

// Update own availability
router.put("/my-availability", requireRole("tenant_admin", "manager", "employee"), async (req: Request, res: Response) => {
  try {
    const tenant = await storage.getTenant(req.session.tenantId!);
    const permission = tenant?.availabilityEditPermission || "admin_only";
    
    const canEdit = 
      req.session.role === "tenant_admin" ||
      req.session.role === "manager" ||
      permission === "admin_manager_employee";
    
    if (!canEdit) {
      return res.status(403).json({ error: "You don't have permission to edit your own availability. Please contact your manager." });
    }
    
    const { availability } = req.body;
    if (!Array.isArray(availability)) {
      return res.status(400).json({ error: "availability must be an array" });
    }
    
    const formattedAvailability = availability.map((a: AvailabilityEntry) => ({
      userId: req.session.userId!,
      dayOfWeek: a.dayOfWeek,
      isAvailable: a.isAvailable ?? true,
      startTime: a.startTime || null,
      endTime: a.endTime || null,
    }));
    
    const created = await storage.setEmployeeAvailability(req.session.userId!, formattedAvailability);
    res.json(created);
  } catch (error) {
    res.status(500).json({ error: "Failed to update your availability" });
  }
});

export default router;
