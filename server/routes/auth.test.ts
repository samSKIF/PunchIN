/**
 * Auth Routes Integration Tests
 * @module routes/auth.test
 * 
 * Tests authentication endpoints with supertest.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import express, { type Express } from "express";
import session from "express-session";
import { errorHandler } from "../middleware/errorHandler";

vi.mock("../services/AuthService", () => ({
  validateSuperAdminLogin: vi.fn(),
  validateAdminLogin: vi.fn(),
  validateEmployeeLogin: vi.fn(),
  validateEmployeePasswordLogin: vi.fn(),
  checkAuthMethods: vi.fn(),
}));

vi.mock("../storage", () => ({
  storage: {
    getUser: vi.fn(),
    getTenant: vi.fn(),
    getWebauthnCredentialsByUser: vi.fn(),
    getWebauthnCredentialByCredentialId: vi.fn(),
    deleteWebauthnCredential: vi.fn(),
  },
}));

vi.mock("../auth", () => ({
  requireAuth: vi.fn((req, res, next) => { req.session.userId = "test-user"; next(); }),
  getSafeUser: vi.fn((user) => ({ id: user.id, username: user.username, role: user.role })),
}));

import authRouter from "./auth";
import * as AuthService from "../services/AuthService";
import { storage } from "../storage";

function createApp(): Express {
  const app = express();
  app.use(express.json());
  app.use(session({ secret: "test", resave: false, saveUninitialized: false }));
  app.use("/auth", authRouter);
  app.use(errorHandler);
  return app;
}

describe("Auth Routes", () => {
  beforeEach(() => { vi.clearAllMocks(); });

  describe("GET /auth/session", () => {
    it("returns null user when not logged in", async () => {
      const app = createApp();
      const res = await request(app).get("/auth/session");
      expect(res.status).toBe(401);
      expect(res.body.user).toBeNull();
    });
  });

  describe("POST /auth/login/super-admin", () => {
    it("returns 401 for invalid credentials", async () => {
      const { UnauthorizedError } = await import("../middleware/errorHandler");
      vi.mocked(AuthService.validateSuperAdminLogin).mockRejectedValue(new UnauthorizedError("Invalid credentials"));
      const app = createApp();
      const res = await request(app).post("/auth/login/super-admin").send({ username: "admin", password: "wrong" });
      expect(res.status).toBe(401);
      expect(res.body.error).toBe("Invalid credentials");
    });

    it("returns 200 for valid super admin credentials", async () => {
      const user = { id: "1", username: "superadmin", role: "super_admin", tenantId: null };
      vi.mocked(AuthService.validateSuperAdminLogin).mockResolvedValue(user as never);
      const app = createApp();
      const res = await request(app).post("/auth/login/super-admin").send({ username: "superadmin", password: "pass" });
      expect(res.status).toBe(200);
      expect(res.body.user).toBeDefined();
      expect(res.body.user.id).toBe("1");
    });

    it("returns 400 for invalid request body", async () => {
      const app = createApp();
      const res = await request(app).post("/auth/login/super-admin").send({});
      expect(res.status).toBe(400);
    });
  });

  describe("POST /auth/login/admin", () => {
    it("returns 401 for invalid credentials", async () => {
      const { UnauthorizedError } = await import("../middleware/errorHandler");
      vi.mocked(AuthService.validateAdminLogin).mockRejectedValue(new UnauthorizedError("Invalid credentials"));
      const app = createApp();
      const res = await request(app).post("/auth/login/admin").send({ email: "bad@test.com", password: "pass" });
      expect(res.status).toBe(401);
    });

    it("returns 200 for valid admin credentials", async () => {
      const user = { id: "1", email: "admin@test.com", role: "tenant_admin", tenantId: "t1" };
      const tenant = { id: "t1", name: "Test Co" };
      vi.mocked(AuthService.validateAdminLogin).mockResolvedValue({ user, tenant } as never);
      const app = createApp();
      const res = await request(app).post("/auth/login/admin").send({ email: "admin@test.com", password: "pass" });
      expect(res.status).toBe(200);
      expect(res.body.tenant).toBeDefined();
    });
  });

  describe("POST /auth/login/employee", () => {
    it("returns 401 for invalid credentials", async () => {
      const { UnauthorizedError } = await import("../middleware/errorHandler");
      vi.mocked(AuthService.validateEmployeeLogin).mockRejectedValue(new UnauthorizedError("Invalid credentials"));
      const app = createApp();
      const res = await request(app).post("/auth/login/employee").send({ companyCode: "BAD", username: "emp", pin: "1234" });
      expect(res.status).toBe(401);
    });

    it("returns 200 for valid employee PIN login", async () => {
      const tenant = { id: "t1", name: "Test Co", companyCode: "TEST" };
      const user = { id: "1", username: "emp", role: "employee", tenantId: "t1" };
      vi.mocked(AuthService.validateEmployeeLogin).mockResolvedValue({ user, tenant } as never);
      const app = createApp();
      const res = await request(app).post("/auth/login/employee").send({ companyCode: "TEST", username: "emp", pin: "1234" });
      expect(res.status).toBe(200);
      expect(res.body.user).toBeDefined();
    });
  });

  describe("POST /auth/login/employee-password", () => {
    it("returns 200 for valid employee password login", async () => {
      const tenant = { id: "t1", name: "Test Co" };
      const user = { id: "1", username: "emp", role: "employee", tenantId: "t1" };
      vi.mocked(AuthService.validateEmployeePasswordLogin).mockResolvedValue({ user, tenant } as never);
      const app = createApp();
      const res = await request(app).post("/auth/login/employee-password").send({ companyCode: "TEST", username: "emp", password: "pass123" });
      expect(res.status).toBe(200);
    });
  });

  describe("POST /auth/check-methods", () => {
    it("returns 400 when missing company code", async () => {
      const app = createApp();
      const res = await request(app).post("/auth/check-methods").send({ username: "emp" });
      expect(res.status).toBe(400);
    });

    it("returns auth methods for valid user", async () => {
      vi.mocked(AuthService.checkAuthMethods).mockResolvedValue({ hasPin: true, hasPassword: false, hasWebauthn: false });
      const app = createApp();
      const res = await request(app).post("/auth/check-methods").send({ companyCode: "TEST", username: "emp" });
      expect(res.status).toBe(200);
      expect(res.body.hasPin).toBe(true);
      expect(res.body.hasPassword).toBe(false);
    });
  });

  describe("GET /auth/webauthn/credentials", () => {
    it("returns credentials for authenticated user", async () => {
      const creds = [{ id: "c1", deviceName: "Phone", deviceType: "platform", createdAt: new Date() }];
      vi.mocked(storage.getWebauthnCredentialsByUser).mockResolvedValue(creds as never);
      const app = createApp();
      const res = await request(app).get("/auth/webauthn/credentials");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe("POST /auth/logout", () => {
    it("returns success on logout", async () => {
      const app = createApp();
      const res = await request(app).post("/auth/logout");
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
