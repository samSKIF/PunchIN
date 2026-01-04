/**
 * Scheduler Shift Routes - Handles shift CRUD operations
 * @module routes/scheduler-shifts
 */
import { Router } from "express";
import { storage } from "../storage";
import { requireRole } from "../auth";
import {
  checkAvailabilityConflict,
  checkShiftOverlap,
  checkWeeklyHoursLimit,
  checkLocationAssignment,
} from "../services/SchedulerService";

const router = Router();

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

      const locationAssignment = await checkLocationAssignment(userId, locationId);
      if (locationAssignment) {
        return res.status(400).json({ error: locationAssignment });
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
      const locationAssignment = await checkLocationAssignment(finalUserId, schedule.locationId!);
      if (locationAssignment) {
        return res.status(400).json({ error: locationAssignment });
      }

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

export default router;
