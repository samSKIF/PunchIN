/**
 * Employee Routes Integration Tests
 * @module routes/employees.test
 * 
 * Tests employee endpoints with supertest.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import express, { type Express } from "express";
import session from "express-session";
import { errorHandler } from "../middleware/errorHandler";

vi.mock("../services/EmployeeService", () => ({
  createEmployee: vi.fn(),
  updateEmployee: vi.fn(),
}));

vi.mock("../storage", () => ({
  storage: {
    getUser: vi.fn(),
    getUsersByTenant: vi.fn(),
    deleteUser: vi.fn(),
    getUserSkillRoles: vi.fn(),
    setUserSkillRoles: vi.fn(),
    getUpcomingShiftsForUser: vi.fn(),
    getActiveShiftForUser: vi.fn(),
    getTimeEntriesByUser: vi.fn(),
    getLocation: vi.fn(),
  },
}));

vi.mock("../auth", () => ({
  requireRole: vi.fn(() => (req: express.Request, _res: express.Response, next: express.NextFunction) => {
    req.session.userId = "test-user";
    req.session.tenantId = "test-tenant";
    req.session.role = "tenant_admin";
    next();
  }),
  getSafeUser: vi.fn((user) => ({ id: user.id, username: user.username, role: user.role, fullName: user.fullName })),
}));

import employeesRouter from "./employees";
import * as EmployeeService from "../services/EmployeeService";
import { storage } from "../storage";

function createApp(): Express {
  const app = express();
  app.use(express.json());
  app.use(session({ secret: "test", resave: false, saveUninitialized: false }));
  app.use("/api", employeesRouter);
  app.use(errorHandler);
  return app;
}

describe("Employee Routes", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  describe("GET /api/employees", () => {
    it("returns list of employees", async () => {
      const employees = [
        { id: "1", username: "emp1", fullName: "Emp One", role: "employee" },
        { id: "2", username: "emp2", fullName: "Emp Two", role: "manager" },
      ];
      vi.mocked(storage.getUsersByTenant).mockResolvedValue(employees as never);
      const app = createApp();
      const res = await request(app).get("/api/employees");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(2);
    });
  });

  describe("GET /api/employees/:id", () => {
    it("returns 404 for non-existent employee", async () => {
      vi.mocked(storage.getUser).mockResolvedValue(null);
      const app = createApp();
      const res = await request(app).get("/api/employees/nonexistent");
      expect(res.status).toBe(404);
    });

    it("returns 404 for employee in different tenant", async () => {
      vi.mocked(storage.getUser).mockResolvedValue({ id: "1", tenantId: "other-tenant" } as never);
      const app = createApp();
      const res = await request(app).get("/api/employees/1");
      expect(res.status).toBe(404);
    });

    it("returns employee for valid request", async () => {
      const emp = { id: "1", username: "emp1", fullName: "Emp One", role: "employee", tenantId: "test-tenant" };
      vi.mocked(storage.getUser).mockResolvedValue(emp as never);
      const app = createApp();
      const res = await request(app).get("/api/employees/1");
      expect(res.status).toBe(200);
      expect(res.body.id).toBe("1");
    });
  });

  describe("POST /api/employees", () => {
    it("creates employee successfully", async () => {
      const emp = { id: "new", username: "newuser", fullName: "New User", role: "employee" };
      vi.mocked(EmployeeService.createEmployee).mockResolvedValue({ employee: emp, generatedPin: "1234" } as never);
      const app = createApp();
      const res = await request(app).post("/api/employees").send({ fullName: "New User", username: "newuser" });
      expect(res.status).toBe(201);
      expect(res.body.employee).toBeDefined();
      expect(res.body.generatedPin).toBe("1234");
    });

    it("handles validation error", async () => {
      vi.mocked(EmployeeService.createEmployee).mockRejectedValue(new Error("Full name required"));
      const app = createApp();
      const res = await request(app).post("/api/employees").send({});
      expect(res.status).toBe(500);
    });
  });

  describe("PATCH /api/employees/:id", () => {
    it("updates employee successfully", async () => {
      const emp = { id: "1", username: "emp1", fullName: "Updated Name", role: "employee" };
      vi.mocked(EmployeeService.updateEmployee).mockResolvedValue({ employee: emp } as never);
      const app = createApp();
      const res = await request(app).patch("/api/employees/1").send({ fullName: "Updated Name" });
      expect(res.status).toBe(200);
      expect(res.body.employee).toBeDefined();
    });
  });

  describe("DELETE /api/employees/:id", () => {
    it("returns 404 for non-existent employee", async () => {
      vi.mocked(storage.getUser).mockResolvedValue(null);
      const app = createApp();
      const res = await request(app).delete("/api/employees/nonexistent");
      expect(res.status).toBe(404);
    });

    it("deletes employee successfully", async () => {
      vi.mocked(storage.getUser).mockResolvedValue({ id: "1", tenantId: "test-tenant" } as never);
      vi.mocked(storage.deleteUser).mockResolvedValue(true as never);
      const app = createApp();
      const res = await request(app).delete("/api/employees/1");
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe("GET /api/employees/:id/skill-roles", () => {
    it("returns skill roles for employee", async () => {
      vi.mocked(storage.getUser).mockResolvedValue({ id: "1", tenantId: "test-tenant" } as never);
      vi.mocked(storage.getUserSkillRoles).mockResolvedValue([{ id: "sr1", name: "Cashier" }] as never);
      const app = createApp();
      const res = await request(app).get("/api/employees/1/skill-roles");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe("PUT /api/employees/:id/skill-roles", () => {
    it("returns 400 for invalid input", async () => {
      vi.mocked(storage.getUser).mockResolvedValue({ id: "1", tenantId: "test-tenant" } as never);
      const app = createApp();
      const res = await request(app).put("/api/employees/1/skill-roles").send({ skillRoleIds: "not-an-array" });
      expect(res.status).toBe(400);
    });

    it("updates skill roles successfully", async () => {
      vi.mocked(storage.getUser).mockResolvedValue({ id: "1", tenantId: "test-tenant" } as never);
      vi.mocked(storage.setUserSkillRoles).mockResolvedValue(undefined);
      vi.mocked(storage.getUserSkillRoles).mockResolvedValue([{ id: "sr1", name: "Cashier" }] as never);
      const app = createApp();
      const res = await request(app).put("/api/employees/1/skill-roles").send({ skillRoleIds: ["sr1"] });
      expect(res.status).toBe(200);
    });
  });

  describe("GET /api/my-skill-roles", () => {
    it("returns skill roles for current user", async () => {
      vi.mocked(storage.getUserSkillRoles).mockResolvedValue([{ id: "sr1", name: "Cashier" }] as never);
      const app = createApp();
      const res = await request(app).get("/api/my-skill-roles");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe("GET /api/my-shifts", () => {
    it("returns upcoming shifts for current user", async () => {
      vi.mocked(storage.getUpcomingShiftsForUser).mockResolvedValue([{ id: "s1", date: "2025-01-04" }] as never);
      const app = createApp();
      const res = await request(app).get("/api/my-shifts");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});
