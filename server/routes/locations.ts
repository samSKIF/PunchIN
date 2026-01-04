import { Router, Request, Response } from "express";
import { storage } from "../storage";
import { requireRole } from "../auth";
import type { OperatingHoursEntry, LocationUpdateData } from "@shared/api-types";

const router = Router();
const authAll = requireRole("tenant_admin", "manager", "employee");
const authAdminManager = requireRole("tenant_admin", "manager");
const authAdmin = requireRole("tenant_admin");

router.get("/", authAll, async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });
    res.json(await storage.getLocationsByTenant(req.session.tenantId));
  } catch {
    res.status(500).json({ error: "Failed to fetch locations" });
  }
});

router.get("/:id", authAdminManager, async (req: Request, res: Response) => {
  try {
    const location = await storage.getLocation(req.params.id);
    if (!location || location.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Location not found" });
    }
    res.json(location);
  } catch {
    res.status(500).json({ error: "Failed to fetch location" });
  }
});

router.post("/", authAdmin, async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });

    const { name, address, latitude, longitude, radius } = req.body;
    if (!name || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ error: "Name, latitude, and longitude are required" });
    }

    const location = await storage.createLocation({
      tenantId: req.session.tenantId,
      name,
      address: address || null,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      radius: radius || 50,
    });
    res.status(201).json(location);
  } catch (error) {
    console.error("Create location error:", error);
    res.status(500).json({ error: "Failed to create location" });
  }
});

router.patch("/:id", authAdmin, async (req: Request, res: Response) => {
  try {
    const existing = await storage.getLocation(req.params.id);
    if (!existing || existing.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Location not found" });
    }

    const { name, address, latitude, longitude, radius } = req.body;
    const updates: LocationUpdateData = {};
    if (name !== undefined) updates.name = name;
    if (address !== undefined) updates.address = address;
    if (latitude !== undefined) updates.latitude = parseFloat(latitude);
    if (longitude !== undefined) updates.longitude = parseFloat(longitude);
    if (radius !== undefined) updates.radius = radius;

    res.json(await storage.updateLocation(req.params.id, updates));
  } catch {
    res.status(500).json({ error: "Failed to update location" });
  }
});

router.delete("/:id", authAdmin, async (req: Request, res: Response) => {
  try {
    const existing = await storage.getLocation(req.params.id);
    if (!existing || existing.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Location not found" });
    }
    await storage.deleteLocation(req.params.id);
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: "Failed to delete location" });
  }
});

router.get("/:id/operating-hours", authAll, async (req: Request, res: Response) => {
  try {
    const location = await storage.getLocation(req.params.id);
    if (!location || location.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Location not found" });
    }
    res.json(await storage.getLocationOperatingHours(req.params.id));
  } catch {
    res.status(500).json({ error: "Failed to fetch operating hours" });
  }
});

router.put("/:id/operating-hours", authAdmin, async (req: Request, res: Response) => {
  try {
    const location = await storage.getLocation(req.params.id);
    if (!location || location.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Location not found" });
    }

    const { hours } = req.body;
    if (!Array.isArray(hours)) {
      return res.status(400).json({ error: "hours must be an array" });
    }

    const formattedHours = hours.map((h: OperatingHoursEntry) => ({
      locationId: req.params.id,
      dayOfWeek: h.dayOfWeek,
      isOpen: h.isOpen ?? true,
      openTime: h.openTime || null,
      closeTime: h.closeTime || null,
    }));

    res.json(await storage.setLocationOperatingHours(req.params.id, formattedHours));
  } catch {
    res.status(500).json({ error: "Failed to update operating hours" });
  }
});

export default router;
