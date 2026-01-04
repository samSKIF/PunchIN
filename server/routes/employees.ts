import { Router, Request, Response } from "express";
import { storage } from "../storage";
import { requireRole, hashPassword, hashPin, generatePin, getSafeUser } from "../auth";
import type { CreateEmployeeResponse, EmployeeUpdateData } from "@shared/api-types";
import employeeAvailabilityRouter from "./employee-availability";

const router = Router();
router.use(employeeAvailabilityRouter);

const authAll = requireRole("tenant_admin", "manager", "employee");
const authAdminManager = requireRole("tenant_admin", "manager");
const authAdmin = requireRole("tenant_admin");
const DEFAULT_PASSWORD = "123456";

router.get("/my-skill-roles", authAll, async (req: Request, res: Response) => {
  try {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    res.json(await storage.getUserSkillRoles(req.session.userId));
  } catch { res.status(500).json({ error: "Failed to fetch your skill roles" }); }
});

router.get("/my-shifts", authAll, async (req: Request, res: Response) => {
  try {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    res.json(await storage.getUpcomingShiftsForUser(req.session.userId));
  } catch { res.status(500).json({ error: "Failed to fetch your upcoming shifts" }); }
});

router.get("/my-active-shift/:locationId", authAll, async (req: Request, res: Response) => {
  try {
    if (!req.session.userId) return res.status(401).json({ error: "Not authenticated" });
    const activeShift = await storage.getActiveShiftForUser(req.session.userId, req.params.locationId);
    res.json({ hasActiveShift: !!activeShift, shift: activeShift });
  } catch { res.status(500).json({ error: "Failed to check active shift" }); }
});

router.get("/employees", authAdminManager, async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });
    const employees = await storage.getUsersByTenant(req.session.tenantId);
    res.json(employees.map(emp => getSafeUser(emp)));
  } catch { res.status(500).json({ error: "Failed to fetch employees" }); }
});

router.get("/employees/:id", authAdminManager, async (req: Request, res: Response) => {
  try {
    const employee = await storage.getUser(req.params.id);
    if (!employee || employee.tenantId !== req.session.tenantId) {
      return res.status(404).json({ error: "Employee not found" });
    }
    res.json(getSafeUser(employee));
  } catch { res.status(500).json({ error: "Failed to fetch employee" }); }
});

router.post("/employees", authAdmin, async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });
    const { fullName, username, email, phone, jobTitle, hourlyRate, maxWeeklyHours, 
      overtimeAllowed, canEditOwnTimesheets, canManageSchedules, role: requestedRole, 
      hiringDate, profilePictureUrl, identityDocumentType, identityDocumentNumber, 
      identityDocumentUrl, managerViewScope } = req.body;

    if (!fullName || !username) return res.status(400).json({ error: "Full name and username are required" });
    
    const role: "employee" | "manager" = (requestedRole === "manager" || canManageSchedules) ? "manager" : "employee";
    if ((role === "manager" || requestedRole === "tenant_admin") && !email) {
      return res.status(400).json({ error: "Email is required for Manager and Admin roles" });
    }
    
    if (await storage.getUserByTenantAndUsername(req.session.tenantId, username)) {
      return res.status(400).json({ error: "This username is already taken" });
    }

    const pin = role !== "manager" ? generatePin() : null;
    const employee = await storage.createUser({
      tenantId: req.session.tenantId, username, fullName, email: email || null, phone: phone || null,
      pinHash: pin ? await hashPin(pin) : null, passwordHash: role === "manager" ? await hashPassword(DEFAULT_PASSWORD) : null,
      role, isActive: true, jobTitle: jobTitle || null,
      hourlyRate: hourlyRate ? parseFloat(hourlyRate) : null, maxWeeklyHours: maxWeeklyHours ? parseFloat(maxWeeklyHours) : 40.0,
      overtimeAllowed: overtimeAllowed || false, canEditOwnTimesheets: canEditOwnTimesheets || false,
      canManageSchedules: role === "manager" ? true : (canManageSchedules || false),
      hiringDate: hiringDate ? new Date(hiringDate) : null, profilePictureUrl: profilePictureUrl || null,
      identityDocumentType: identityDocumentType || null, identityDocumentNumber: identityDocumentNumber || null,
      identityDocumentUrl: identityDocumentUrl || null, managerViewScope: role === "manager" ? (managerViewScope || "OWN_TEAM") : null,
    });

    const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
    await storage.setEmployeeAvailability(employee.id, days.map(d => ({ userId: employee.id, dayOfWeek: d, isAvailable: true, startTime: "00:00", endTime: "23:59" })));

    const response: CreateEmployeeResponse = { employee: getSafeUser(employee) };
    if (role === "manager") { response.defaultPassword = DEFAULT_PASSWORD; response.message = "Manager created with default password."; }
    else if (pin) { response.generatedPin = pin; }
    res.status(201).json(response);
  } catch (error) { console.error("Create employee error:", error); res.status(500).json({ error: "Failed to create employee" }); }
});

router.patch("/employees/:id", authAdmin, async (req: Request, res: Response) => {
  try {
    const existing = await storage.getUser(req.params.id);
    if (!existing || existing.tenantId !== req.session.tenantId) return res.status(404).json({ error: "Employee not found" });

    const { fullName, username, email, phone, jobTitle, hourlyRate, maxWeeklyHours, overtimeAllowed, 
      canEditOwnTimesheets, canManageSchedules, isActive, password, regeneratePin, role: requestedRole,
      hiringDate, profilePictureUrl, identityDocumentType, identityDocumentNumber, 
      identityDocumentUrl, managerViewScope, skillRoleIds } = req.body;

    const updates: EmployeeUpdateData = {};
    let newRole = requestedRole !== undefined ? requestedRole : (canManageSchedules !== undefined ? (canManageSchedules ? "manager" : "employee") : existing.role);
    const finalEmail = email !== undefined ? email : existing.email;
    if ((newRole === "manager" || newRole === "tenant_admin") && !finalEmail) {
      return res.status(400).json({ error: "Email is required for Manager and Admin roles" });
    }
    
    if (fullName !== undefined) updates.fullName = fullName;
    if (username !== undefined && username !== existing.username) {
      if (await storage.getUserByTenantAndUsername(req.session.tenantId!, username)) {
        return res.status(400).json({ error: "Username already exists in this company" });
      }
      updates.username = username;
    }
    if (email !== undefined) updates.email = email || null;
    if (phone !== undefined) updates.phone = phone || null;
    if (isActive !== undefined) updates.isActive = isActive;
    if (jobTitle !== undefined) updates.jobTitle = jobTitle || null;
    if (hourlyRate !== undefined) updates.hourlyRate = hourlyRate ? parseFloat(hourlyRate) : null;
    if (maxWeeklyHours !== undefined) updates.maxWeeklyHours = maxWeeklyHours ? parseFloat(maxWeeklyHours) : 40.0;
    if (overtimeAllowed !== undefined) updates.overtimeAllowed = overtimeAllowed;
    if (canEditOwnTimesheets !== undefined) updates.canEditOwnTimesheets = canEditOwnTimesheets;
    if (requestedRole !== undefined) { updates.role = requestedRole; if (requestedRole === "manager") updates.canManageSchedules = true; }
    else if (canManageSchedules !== undefined) { updates.canManageSchedules = canManageSchedules; updates.role = canManageSchedules ? "manager" : "employee"; }
    if (hiringDate !== undefined) updates.hiringDate = hiringDate ? new Date(hiringDate) : null;
    if (profilePictureUrl !== undefined) updates.profilePictureUrl = profilePictureUrl || null;
    if (identityDocumentType !== undefined) updates.identityDocumentType = identityDocumentType || null;
    if (identityDocumentNumber !== undefined) updates.identityDocumentNumber = identityDocumentNumber || null;
    if (identityDocumentUrl !== undefined) updates.identityDocumentUrl = identityDocumentUrl || null;
    if (managerViewScope !== undefined) updates.managerViewScope = managerViewScope || "OWN_TEAM";
    if (password) updates.passwordHash = await hashPassword(password);
    
    let newPin: string | null = null;
    if (regeneratePin) { newPin = generatePin(); updates.pinHash = await hashPin(newPin); }

    const employee = await storage.updateUser(req.params.id, updates);
    if (Array.isArray(skillRoleIds)) await storage.setUserSkillRoles(req.params.id, skillRoleIds);
    
    const response: CreateEmployeeResponse = { employee: getSafeUser(employee!) };
    if (newPin) response.generatedPin = newPin;
    res.json(response);
  } catch { res.status(500).json({ error: "Failed to update employee" }); }
});

router.delete("/employees/:id", authAdmin, async (req: Request, res: Response) => {
  try {
    const existing = await storage.getUser(req.params.id);
    if (!existing || existing.tenantId !== req.session.tenantId) return res.status(404).json({ error: "Employee not found" });
    await storage.deleteUser(req.params.id);
    res.json({ success: true });
  } catch { res.status(500).json({ error: "Failed to delete employee" }); }
});

router.get("/employees/:id/skill-roles", authAdminManager, async (req: Request, res: Response) => {
  try {
    const employee = await storage.getUser(req.params.id);
    if (!employee || employee.tenantId !== req.session.tenantId) return res.status(404).json({ error: "Employee not found" });
    res.json(await storage.getUserSkillRoles(req.params.id));
  } catch { res.status(500).json({ error: "Failed to fetch employee skill roles" }); }
});

router.put("/employees/:id/skill-roles", authAdmin, async (req: Request, res: Response) => {
  try {
    const employee = await storage.getUser(req.params.id);
    if (!employee || employee.tenantId !== req.session.tenantId) return res.status(404).json({ error: "Employee not found" });
    const { skillRoleIds } = req.body;
    if (!Array.isArray(skillRoleIds)) return res.status(400).json({ error: "skillRoleIds must be an array" });
    await storage.setUserSkillRoles(req.params.id, skillRoleIds);
    res.json(await storage.getUserSkillRoles(req.params.id));
  } catch { res.status(500).json({ error: "Failed to update employee skill roles" }); }
});

router.get("/employees/:id/time-entries", authAdminManager, async (req: Request, res: Response) => {
  try {
    const employee = await storage.getUser(req.params.id);
    if (!employee || employee.tenantId !== req.session.tenantId) return res.status(404).json({ error: "Employee not found" });
    const limit = parseInt(req.query.limit as string) || 50;
    const entries = await storage.getTimeEntriesByUser(req.params.id, limit);
    const entriesWithLocation = await Promise.all(entries.map(async (entry) => {
      const location = entry.locationId ? await storage.getLocation(entry.locationId) : null;
      return { ...entry, location };
    }));
    res.json(entriesWithLocation);
  } catch { res.status(500).json({ error: "Failed to fetch time entries" }); }
});

export default router;
