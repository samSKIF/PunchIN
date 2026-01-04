/**
 * Employee Routes
 * @module routes/employees
 * 
 * Handles employee CRUD operations and skill role assignments.
 */
import { Router, Request, Response } from "express";
import { storage } from "../storage";
import { requireRole, getSafeUser } from "../auth";
import type { CreateEmployeeResponse } from "@shared/api-types";
import employeeAvailabilityRouter from "./employee-availability";
import { asyncHandler, BadRequestError, NotFoundError, UnauthorizedError } from "../middleware/errorHandler";
import * as EmployeeService from "../services/EmployeeService";

const router = Router();
router.use(employeeAvailabilityRouter);

const authAll = requireRole("tenant_admin", "manager", "employee");
const authAdminManager = requireRole("tenant_admin", "manager");
const authAdmin = requireRole("tenant_admin");

router.get("/my-skill-roles", authAll, asyncHandler(async (req: Request, res: Response) => {
  if (!req.session.userId) throw new UnauthorizedError("Not authenticated");
  res.json(await storage.getUserSkillRoles(req.session.userId));
}));

router.get("/my-locations", authAll, asyncHandler(async (req: Request, res: Response) => {
  if (!req.session.userId) throw new UnauthorizedError("Not authenticated");
  res.json(await storage.getUserLocations(req.session.userId));
}));

router.get("/my-shifts", authAll, asyncHandler(async (req: Request, res: Response) => {
  if (!req.session.userId) throw new UnauthorizedError("Not authenticated");
  res.json(await storage.getUpcomingShiftsForUser(req.session.userId));
}));

router.get("/my-active-shift/:locationId", authAll, asyncHandler(async (req: Request, res: Response) => {
  if (!req.session.userId) throw new UnauthorizedError("Not authenticated");
  const activeShift = await storage.getActiveShiftForUser(req.session.userId, req.params.locationId);
  res.json({ hasActiveShift: !!activeShift, shift: activeShift });
}));

router.get("/employees", authAdminManager, asyncHandler(async (req: Request, res: Response) => {
  if (!req.session.tenantId) throw new BadRequestError("No tenant associated");
  const employees = await storage.getUsersByTenant(req.session.tenantId);
  res.json(employees.map(emp => getSafeUser(emp)));
}));

router.get("/employees/:id", authAdminManager, asyncHandler(async (req: Request, res: Response) => {
  const employee = await storage.getUser(req.params.id);
  if (!employee || employee.tenantId !== req.session.tenantId) throw new NotFoundError("Employee");
  res.json(getSafeUser(employee));
}));

router.post("/employees", authAdmin, asyncHandler(async (req: Request, res: Response) => {
  if (!req.session.tenantId) throw new BadRequestError("No tenant associated");
  const result = await EmployeeService.createEmployee(req.session.tenantId, req.body);
  const response: CreateEmployeeResponse = { employee: getSafeUser(result.employee) };
  if (result.defaultPassword) { response.defaultPassword = result.defaultPassword; response.message = "Manager created with default password."; }
  else if (result.generatedPin) { response.generatedPin = result.generatedPin; }
  res.status(201).json(response);
}));

router.patch("/employees/:id", authAdmin, asyncHandler(async (req: Request, res: Response) => {
  if (!req.session.tenantId) throw new BadRequestError("No tenant associated");
  const result = await EmployeeService.updateEmployee(req.session.tenantId, req.params.id, req.body);
  const response: CreateEmployeeResponse = { employee: getSafeUser(result.employee) };
  if (result.generatedPin) response.generatedPin = result.generatedPin;
  res.json(response);
}));

router.delete("/employees/:id", authAdmin, asyncHandler(async (req: Request, res: Response) => {
  const existing = await storage.getUser(req.params.id);
  if (!existing || existing.tenantId !== req.session.tenantId) throw new NotFoundError("Employee");
  await storage.deleteUser(req.params.id);
  res.json({ success: true });
}));

router.get("/employees/:id/skill-roles", authAdminManager, asyncHandler(async (req: Request, res: Response) => {
  const employee = await storage.getUser(req.params.id);
  if (!employee || employee.tenantId !== req.session.tenantId) throw new NotFoundError("Employee");
  res.json(await storage.getUserSkillRoles(req.params.id));
}));

router.put("/employees/:id/skill-roles", authAdmin, asyncHandler(async (req: Request, res: Response) => {
  const employee = await storage.getUser(req.params.id);
  if (!employee || employee.tenantId !== req.session.tenantId) throw new NotFoundError("Employee");
  const { skillRoleIds } = req.body;
  if (!Array.isArray(skillRoleIds)) throw new BadRequestError("skillRoleIds must be an array");
  await storage.setUserSkillRoles(req.params.id, skillRoleIds);
  res.json(await storage.getUserSkillRoles(req.params.id));
}));

router.get("/employees/:id/locations", authAdminManager, asyncHandler(async (req: Request, res: Response) => {
  const employee = await storage.getUser(req.params.id);
  if (!employee || employee.tenantId !== req.session.tenantId) throw new NotFoundError("Employee");
  res.json(await storage.getUserLocations(req.params.id));
}));

router.put("/employees/:id/locations", authAdmin, asyncHandler(async (req: Request, res: Response) => {
  const employee = await storage.getUser(req.params.id);
  if (!employee || employee.tenantId !== req.session.tenantId) throw new NotFoundError("Employee");
  const { locationIds } = req.body;
  if (!Array.isArray(locationIds)) throw new BadRequestError("locationIds must be an array");
  await storage.setUserLocations(req.params.id, locationIds);
  res.json(await storage.getUserLocations(req.params.id));
}));

router.get("/employees/:id/time-entries", authAdminManager, asyncHandler(async (req: Request, res: Response) => {
  const employee = await storage.getUser(req.params.id);
  if (!employee || employee.tenantId !== req.session.tenantId) throw new NotFoundError("Employee");
  const limit = parseInt(req.query.limit as string) || 50;
  const entries = await storage.getTimeEntriesByUser(req.params.id, limit);
  const entriesWithLocation = await Promise.all(entries.map(async (entry) => {
    const location = entry.locationId ? await storage.getLocation(entry.locationId) : null;
    return { ...entry, location };
  }));
  res.json(entriesWithLocation);
}));

export default router;
