/**
 * Scheduler Routes - Handles shift management, scheduling, and availability
 * @module routes/scheduler
 */
import { Router } from "express";
import { storage } from "../storage";
import { requireRole, getSafeUser } from "../auth";
import type { EmployeeAvailability } from "@shared/schema";
import schedulerShiftsRouter from "./scheduler-shifts";

const router = Router();
router.use(schedulerShiftsRouter);

/**
 * Get employees by tenant for scheduler dropdown
 * @route GET /api/scheduler/employees
 */
router.get("/employees", requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const employees = await storage.getManagersAndEmployeesByTenant(req.session.tenantId!);
    const activeEmployees = employees.filter(e => e.isActive && (e.role === "employee" || e.role === "manager"));
    res.json(activeEmployees.map(getSafeUser));
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch employees" });
  }
});

/**
 * Get employees with their skill roles for drag-and-drop scheduler
 * @route GET /api/scheduler/employees-with-skills
 */
router.get("/employees-with-skills", requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const locationId = req.query.locationId as string | undefined;
    let tenantId = req.session.tenantId!;
    
    if (locationId) {
      const location = await storage.getLocation(locationId);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }
      tenantId = location.tenantId;
    }
    
    const employeesWithSkills = await storage.getEmployeesWithSkillRoles(tenantId);
    res.json(employeesWithSkills.map(({ user, skillRoleIds }) => ({
      ...getSafeUser(user),
      skillRoleIds,
    })));
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch employees with skills" });
  }
});

/**
 * Get schedules for a location within a date range
 * @route GET /api/scheduler/:locationId
 */
router.get("/:locationId", requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const location = await storage.getLocation(req.params.locationId);
    if (!location || location.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Location not found" });
    }

    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "startDate and endDate are required" });
    }

    const schedules = await storage.getSchedulesByLocationAndDateRange(
      req.params.locationId,
      new Date(startDate as string),
      new Date(endDate as string)
    );
    res.json(schedules);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch schedules" });
  }
});

/**
 * Get count of unpublished schedules for a location/week
 * @route GET /api/scheduler/:locationId/unpublished-count
 */
router.get("/:locationId/unpublished-count", requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const location = await storage.getLocation(req.params.locationId);
    if (!location || location.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Location not found" });
    }

    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "startDate and endDate are required" });
    }

    const count = await storage.countUnpublishedSchedules(
      req.params.locationId,
      new Date(startDate as string),
      new Date(endDate as string)
    );
    res.json({ count });
  } catch (error) {
    res.status(500).json({ error: "Failed to count unpublished schedules" });
  }
});

/**
 * Publish schedules for a location/week
 * @route POST /api/scheduler/:locationId/publish
 */
router.post("/:locationId/publish", requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const location = await storage.getLocation(req.params.locationId);
    if (!location || location.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Location not found" });
    }

    const { startDate, endDate } = req.body;
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "startDate and endDate are required" });
    }

    const schedules = await storage.getSchedulesByLocationAndDateRange(
      req.params.locationId,
      new Date(startDate),
      new Date(endDate)
    );

    const unpublishedIds = schedules
      .filter(s => !s.isPublished)
      .map(s => s.id);

    await storage.publishSchedules(unpublishedIds);
    res.json({ published: unpublishedIds.length });
  } catch (error) {
    res.status(500).json({ error: "Failed to publish schedules" });
  }
});

/**
 * Get employee availability and location operating hours for scheduler
 * @route GET /api/scheduler/:locationId/availability-data
 */
router.get("/:locationId/availability-data", requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const location = await storage.getLocation(req.params.locationId);
    if (!location || location.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Location not found" });
    }

    const operatingHours = await storage.getLocationOperatingHours(req.params.locationId);
    const employees = await storage.getManagersAndEmployeesByTenant(req.session.tenantId!);
    const activeEmployees = employees.filter(e => e.isActive && (e.role === "employee" || e.role === "manager"));

    const employeeAvailability: Record<string, EmployeeAvailability[]> = {};
    for (const emp of activeEmployees) {
      employeeAvailability[emp.id] = await storage.getEmployeeAvailability(emp.id);
    }

    res.json({
      operatingHours,
      employeeAvailability,
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch availability data" });
  }
});

export default router;
