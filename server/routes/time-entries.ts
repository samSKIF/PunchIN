import { Router, Request, Response } from "express";
import { storage } from "../storage";
import { requireRole } from "../auth";

const router = Router();
const authEmployee = requireRole("employee");
const authAdminManager = requireRole("tenant_admin", "manager");

router.get("/current", authEmployee, async (req: Request, res: Response) => {
  try {
    const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
    if (!currentEntry) {
      return res.json({ status: "not_clocked_in", currentEntry: null });
    }
    res.json({ status: currentEntry.status, currentEntry });
  } catch {
    res.status(500).json({ error: "Failed to get current status" });
  }
});

router.get("/recent", authEmployee, async (req: Request, res: Response) => {
  try {
    res.json(await storage.getTimeEntriesByUser(req.session.userId!, 10));
  } catch {
    res.status(500).json({ error: "Failed to fetch time entries" });
  }
});

router.get("/active", authAdminManager, async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });
    res.json(await storage.getActiveTimeEntriesForTenant(req.session.tenantId));
  } catch {
    res.status(500).json({ error: "Failed to fetch active time entries" });
  }
});

router.post("/clock_in", authEmployee, async (req: Request, res: Response) => {
  try {
    const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
    if (currentEntry) return res.status(400).json({ error: "Already clocked in" });

    const user = await storage.getUser(req.session.userId!);
    if (!user || !user.tenantId) return res.status(400).json({ error: "User not found" });

    const { latitude, longitude, locationId } = req.body;
    if (!locationId) return res.status(400).json({ error: "No location specified" });

    const activeShift = await storage.getActiveShiftForUser(user.id, locationId);
    if (!activeShift) {
      return res.status(400).json({
        error: "No scheduled shift",
        message: "You don't have a scheduled shift at this location right now",
      });
    }

    const entry = await storage.createTimeEntry({
      tenantId: user.tenantId,
      userId: user.id,
      status: "clocked_in",
      clockInTime: new Date(),
      punchInLat: latitude ? parseFloat(latitude) : null,
      punchInLong: longitude ? parseFloat(longitude) : null,
      locationId: locationId,
    });
    res.status(201).json(entry);
  } catch {
    res.status(500).json({ error: "Failed to clock in" });
  }
});

router.post("/clock_out", authEmployee, async (req: Request, res: Response) => {
  try {
    const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
    if (!currentEntry) return res.status(400).json({ error: "Not clocked in" });

    const entry = await storage.updateTimeEntry(currentEntry.id, {
      clockOutTime: new Date(),
      status: "clocked_out",
    });
    res.json(entry);
  } catch {
    res.status(500).json({ error: "Failed to clock out" });
  }
});

router.post("/start_break", authEmployee, async (req: Request, res: Response) => {
  try {
    const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
    if (!currentEntry || currentEntry.status !== "clocked_in") {
      return res.status(400).json({ error: "Must be clocked in to start break" });
    }

    const entry = await storage.updateTimeEntry(currentEntry.id, {
      breakStart: new Date(),
      status: "on_break",
    });
    res.json(entry);
  } catch {
    res.status(500).json({ error: "Failed to start break" });
  }
});

router.post("/end_break", authEmployee, async (req: Request, res: Response) => {
  try {
    const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
    if (!currentEntry || currentEntry.status !== "on_break") {
      return res.status(400).json({ error: "Must be on break to end break" });
    }

    const entry = await storage.updateTimeEntry(currentEntry.id, {
      breakEnd: new Date(),
      status: "clocked_in",
    });
    res.json(entry);
  } catch {
    res.status(500).json({ error: "Failed to end break" });
  }
});

export default router;
