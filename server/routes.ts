import type { Express } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import { storage } from "./storage";
import { 
  hashPassword, verifyPassword, hashPin, verifyPin, generatePin,
  requireAuth, requireRole, getSafeUser 
} from "./auth";
import { adminLoginSchema, employeeLoginSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Session middleware
  app.use(
    session({
      secret: process.env.SESSION_SECRET || "workpunch-session-secret-change-in-production",
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
      },
    })
  );

  // ==================== AUTH ROUTES ====================

  // Get current session
  app.get("/api/auth/session", async (req, res) => {
    if (!req.session.userId) {
      return res.status(401).json({ user: null });
    }
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({ user: null });
    }
    res.json({ user: getSafeUser(user) });
  });

  // Admin login (username + password)
  app.post("/api/auth/login/admin", async (req, res) => {
    try {
      const data = adminLoginSchema.parse(req.body);
      const user = await storage.getUserByUsername(data.username);
      
      if (!user || !user.passwordHash) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const passwordValid = await verifyPassword(data.password, user.passwordHash);
      if (!passwordValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      if (user.role !== "super_admin" && user.role !== "tenant_admin") {
        return res.status(403).json({ error: "Admin access required" });
      }

      if (!user.isActive) {
        return res.status(403).json({ error: "Account is inactive" });
      }

      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.tenantId = user.tenantId;

      res.json({ user: getSafeUser(user) });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data" });
      }
      res.status(500).json({ error: "Login failed" });
    }
  });

  // Employee login (username + PIN)
  app.post("/api/auth/login/employee", async (req, res) => {
    try {
      const data = employeeLoginSchema.parse(req.body);
      const user = await storage.getUserByUsername(data.username);
      
      if (!user || !user.pinHash) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const pinValid = await verifyPin(data.pin, user.pinHash);
      if (!pinValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      if (!user.isActive) {
        return res.status(403).json({ error: "Account is inactive" });
      }

      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.tenantId = user.tenantId;

      res.json({ user: getSafeUser(user) });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data" });
      }
      res.status(500).json({ error: "Login failed" });
    }
  });

  // Logout
  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true });
    });
  });

  // ==================== TENANT ROUTES (Super Admin) ====================

  // Get all tenants
  app.get("/api/tenants", requireRole("super_admin"), async (req, res) => {
    try {
      const tenants = await storage.getAllTenants();
      res.json(tenants);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tenants" });
    }
  });

  // Create tenant with admin user
  app.post("/api/tenants", requireRole("super_admin"), async (req, res) => {
    try {
      const { name, subscriptionStatus, adminUsername, adminPassword, adminFullName } = req.body;

      // Create tenant
      const tenant = await storage.createTenant({
        name,
        subscriptionStatus: subscriptionStatus || "trial",
      });

      // Create tenant admin user with hashed password
      const hashedPassword = await hashPassword(adminPassword);
      const adminUser = await storage.createUser({
        tenantId: tenant.id,
        username: adminUsername,
        fullName: adminFullName,
        passwordHash: hashedPassword,
        role: "tenant_admin",
        isActive: true,
      });

      res.status(201).json({ tenant, admin: getSafeUser(adminUser) });
    } catch (error) {
      console.error("Create tenant error:", error);
      res.status(500).json({ error: "Failed to create tenant" });
    }
  });

  // ==================== EMPLOYEE ROUTES (Tenant Admin) ====================

  // Get employees for current tenant
  app.get("/api/employees", requireRole("tenant_admin"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }
      const employees = await storage.getUsersByTenant(req.session.tenantId);
      res.json(employees.map(getSafeUser));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch employees" });
    }
  });

  // Create employee
  app.post("/api/employees", requireRole("tenant_admin"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }

      const { fullName, username, email, phone } = req.body;
      
      // Check if username exists
      const existing = await storage.getUserByUsername(username);
      if (existing) {
        return res.status(400).json({ error: "Username already exists" });
      }

      // Generate PIN and hash it
      const pin = generatePin();
      const hashedPin = await hashPin(pin);

      const employee = await storage.createUser({
        tenantId: req.session.tenantId,
        username,
        fullName,
        email: email || null,
        phone: phone || null,
        pinHash: hashedPin,
        role: "employee",
        isActive: true,
      });

      res.status(201).json({ 
        employee: getSafeUser(employee), 
        generatedPin: pin 
      });
    } catch (error) {
      console.error("Create employee error:", error);
      res.status(500).json({ error: "Failed to create employee" });
    }
  });

  // ==================== TIME ENTRY ROUTES (Employee) ====================

  // Get current time entry status
  app.get("/api/time-entries/current", requireRole("employee"), async (req, res) => {
    try {
      const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
      
      if (!currentEntry) {
        return res.json({ status: "not_clocked_in", currentEntry: null });
      }

      res.json({ status: currentEntry.status, currentEntry });
    } catch (error) {
      res.status(500).json({ error: "Failed to get current status" });
    }
  });

  // Get recent time entries
  app.get("/api/time-entries/recent", requireRole("employee"), async (req, res) => {
    try {
      const entries = await storage.getTimeEntriesByUser(req.session.userId!, 10);
      res.json(entries);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch time entries" });
    }
  });

  // Clock in
  app.post("/api/time-entries/clock_in", requireRole("employee"), async (req, res) => {
    try {
      const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
      if (currentEntry) {
        return res.status(400).json({ error: "Already clocked in" });
      }

      const user = await storage.getUser(req.session.userId!);
      if (!user || !user.tenantId) {
        return res.status(400).json({ error: "User not found" });
      }

      const { latitude, longitude, locationId } = req.body;

      const entry = await storage.createTimeEntry({
        tenantId: user.tenantId,
        userId: user.id,
        status: "clocked_in",
        clockInTime: new Date(),
        punchInLat: latitude ? parseFloat(latitude) : null,
        punchInLong: longitude ? parseFloat(longitude) : null,
        locationId: locationId || null,
      });

      res.status(201).json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to clock in" });
    }
  });

  // Clock out
  app.post("/api/time-entries/clock_out", requireRole("employee"), async (req, res) => {
    try {
      const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
      if (!currentEntry) {
        return res.status(400).json({ error: "Not clocked in" });
      }

      const entry = await storage.updateTimeEntry(currentEntry.id, {
        clockOutTime: new Date(),
        status: "clocked_out",
      });

      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to clock out" });
    }
  });

  // Start break
  app.post("/api/time-entries/start_break", requireRole("employee"), async (req, res) => {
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
    } catch (error) {
      res.status(500).json({ error: "Failed to start break" });
    }
  });

  // End break
  app.post("/api/time-entries/end_break", requireRole("employee"), async (req, res) => {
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
    } catch (error) {
      res.status(500).json({ error: "Failed to end break" });
    }
  });

  // ==================== LOCATION ROUTES (Tenant Admin) ====================

  // Get all locations for tenant
  app.get("/api/locations", requireRole("tenant_admin"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }
      const locations = await storage.getLocationsByTenant(req.session.tenantId);
      res.json(locations);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch locations" });
    }
  });

  // Get single location
  app.get("/api/locations/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const location = await storage.getLocation(req.params.id);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }
      res.json(location);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch location" });
    }
  });

  // Create location
  app.post("/api/locations", requireRole("tenant_admin"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }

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

  // Update location
  app.patch("/api/locations/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const existing = await storage.getLocation(req.params.id);
      if (!existing || existing.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }

      const { name, address, latitude, longitude, radius } = req.body;
      const updates: any = {};
      if (name !== undefined) updates.name = name;
      if (address !== undefined) updates.address = address;
      if (latitude !== undefined) updates.latitude = parseFloat(latitude);
      if (longitude !== undefined) updates.longitude = parseFloat(longitude);
      if (radius !== undefined) updates.radius = radius;

      const location = await storage.updateLocation(req.params.id, updates);
      res.json(location);
    } catch (error) {
      res.status(500).json({ error: "Failed to update location" });
    }
  });

  // Delete location
  app.delete("/api/locations/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const existing = await storage.getLocation(req.params.id);
      if (!existing || existing.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }

      await storage.deleteLocation(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete location" });
    }
  });

  // Get locations for employee (their scheduled location)
  app.get("/api/employee/locations", requireRole("employee"), async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user || !user.tenantId) {
        return res.status(400).json({ error: "User not found" });
      }
      const locations = await storage.getLocationsByTenant(user.tenantId);
      res.json(locations);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch locations" });
    }
  });

  return httpServer;
}
