/**
 * Scheduler Routes - Handles shift management, scheduling, and availability
 * @module routes/scheduler
 */
import { Router } from "express";
import { storage } from "../storage";
import { requireRole, getSafeUser } from "../auth";
import {
  checkAvailabilityConflict,
  checkShiftOverlap,
  checkWeeklyHoursLimit,
} from "../services/SchedulerService";
import type { EmployeeAvailability } from "@shared/schema";

const router = Router();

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
 * Create a new shift
 * @route POST /api/scheduler/shifts
 */
router.post("/shifts", requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const { locationId, userId, startTime, endTime, skillRoleId, notes, timezoneOffset } = req.body;

    const location = await storage.getLocation(locationId);
    if (!location || location.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Location not found" });
    }

    const shiftDate = new Date(startTime);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const shiftDateOnly = new Date(shiftDate);
    shiftDateOnly.setHours(0, 0, 0, 0);
    if (shiftDateOnly < today) {
      return res.status(400).json({ error: "Cannot schedule shifts in the past" });
    }

    if (userId) {
      const user = await storage.getUser(userId);
      if (!user || user.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Employee not found" });
      }

      const shiftStart = new Date(startTime);
      const shiftEnd = new Date(endTime);
      
      const conflict = await checkAvailabilityConflict(userId, shiftStart, shiftEnd, timezoneOffset || 0);
      if (conflict) {
        return res.status(400).json({ error: conflict });
      }

      const overlapConflict = await checkShiftOverlap(userId, shiftStart, shiftEnd);
      if (overlapConflict) {
        return res.status(400).json({ error: overlapConflict });
      }

      const weeklyConflict = await checkWeeklyHoursLimit(userId, shiftStart, shiftEnd);
      if (weeklyConflict) {
        return res.status(400).json({ error: weeklyConflict });
      }
    }

    const schedule = await storage.createSchedule({
      tenantId: req.session.tenantId!,
      locationId,
      userId: userId || null,
      startTime: new Date(startTime),
      endTime: new Date(endTime),
      skillRoleId: skillRoleId || null,
      notes: notes || null,
      isPublished: false,
    });
    res.json(schedule);
  } catch (error) {
    res.status(500).json({ error: "Failed to create shift" });
  }
});

/**
 * Update a shift
 * @route PATCH /api/scheduler/shifts/:id
 */
router.patch("/shifts/:id", requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const schedule = await storage.getSchedule(req.params.id);
    if (!schedule) {
      return res.status(404).json({ error: "Shift not found" });
    }

    const location = await storage.getLocation(schedule.locationId!);
    if (!location || location.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Shift not found" });
    }

    const { userId, startTime, endTime, skillRoleId, notes, timezoneOffset } = req.body;
    const updates: Record<string, unknown> = {};

    if (startTime) {
      const shiftDate = new Date(startTime);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const shiftDateOnly = new Date(shiftDate);
      shiftDateOnly.setHours(0, 0, 0, 0);
      if (shiftDateOnly < today) {
        return res.status(400).json({ error: "Cannot schedule shifts in the past" });
      }
    }

    if (userId !== undefined) {
      if (userId) {
        const user = await storage.getUser(userId);
        if (!user || user.tenantId !== req.session.tenantId) {
          return res.status(404).json({ error: "Employee not found" });
        }
      }
      updates.userId = userId || null;
    }

    if (startTime) updates.startTime = new Date(startTime);
    if (endTime) updates.endTime = new Date(endTime);
    if (skillRoleId !== undefined) updates.skillRoleId = skillRoleId || null;
    if (notes !== undefined) updates.notes = notes || null;

    const finalUserId = updates.userId !== undefined ? updates.userId as string : schedule.userId;
    const finalStartTime = (updates.startTime || schedule.startTime) as Date;
    const finalEndTime = (updates.endTime || schedule.endTime) as Date;
    
    if (finalUserId && finalStartTime && finalEndTime) {
      const conflict = await checkAvailabilityConflict(finalUserId, finalStartTime, finalEndTime, timezoneOffset || 0);
      if (conflict) {
        return res.status(400).json({ error: conflict });
      }

      const overlapConflict = await checkShiftOverlap(finalUserId, finalStartTime, finalEndTime, req.params.id);
      if (overlapConflict) {
        return res.status(400).json({ error: overlapConflict });
      }

      const weeklyConflict = await checkWeeklyHoursLimit(finalUserId, finalStartTime, finalEndTime, req.params.id);
      if (weeklyConflict) {
        return res.status(400).json({ error: weeklyConflict });
      }
    }

    updates.isPublished = false;

    const updated = await storage.updateSchedule(req.params.id, updates);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: "Failed to update shift" });
  }
});

/**
 * Delete a shift
 * @route DELETE /api/scheduler/shifts/:id
 */
router.delete("/shifts/:id", requireRole("tenant_admin", "manager"), async (req, res) => {
  try {
    const schedule = await storage.getSchedule(req.params.id);
    if (!schedule) {
      return res.status(404).json({ error: "Shift not found" });
    }

    const location = await storage.getLocation(schedule.locationId!);
    if (!location || location.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Shift not found" });
    }

    await storage.deleteSchedule(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete shift" });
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
