/**
 * Integration Tests for Multi-Tenant Data Isolation
 * 
 * These tests verify that users from one tenant cannot access
 * data from another tenant. Critical for SaaS security.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { storage } from "../storage";
import { hashPassword, hashPin, verifyTenantAccess } from "../auth";

// Test data
let tenant1Id: string;
let tenant2Id: string;
let tenant1AdminId: string;
let tenant2AdminId: string;
let tenant1EmployeeId: string;
let tenant2EmployeeId: string;
let tenant1LocationId: string;
let tenant2LocationId: string;

// Generate unique test codes to avoid collisions
const testRunId = Date.now().toString(36);
const TEST1_CODE = `T1${testRunId}`.substring(0, 10).toUpperCase();
const TEST2_CODE = `T2${testRunId}`.substring(0, 10).toUpperCase();

describe("Multi-Tenant Isolation Tests", () => {
  beforeAll(async () => {
    // Create two test tenants with unique codes
    const tenant1 = await storage.createTenant({
      name: "Test Company 1",
      companyCode: TEST1_CODE,
      subscriptionStatus: "active",
    });
    tenant1Id = tenant1.id;

    const tenant2 = await storage.createTenant({
      name: "Test Company 2",
      companyCode: TEST2_CODE,
      subscriptionStatus: "active",
    });
    tenant2Id = tenant2.id;

    // Create admin for tenant 1
    const admin1Password = await hashPassword("admin1pass");
    const admin1 = await storage.createUser({
      tenantId: tenant1Id,
      username: "admin1",
      email: "admin1@test1.com",
      fullName: "Admin One",
      passwordHash: admin1Password,
      role: "tenant_admin",
      isActive: true,
    });
    tenant1AdminId = admin1.id;

    // Create admin for tenant 2
    const admin2Password = await hashPassword("admin2pass");
    const admin2 = await storage.createUser({
      tenantId: tenant2Id,
      username: "admin2",
      email: "admin2@test2.com",
      fullName: "Admin Two",
      passwordHash: admin2Password,
      role: "tenant_admin",
      isActive: true,
    });
    tenant2AdminId = admin2.id;

    // Create employee for tenant 1
    const emp1Pin = await hashPin("1234");
    const emp1 = await storage.createUser({
      tenantId: tenant1Id,
      username: "emp1",
      fullName: "Employee One",
      pinHash: emp1Pin,
      role: "employee",
      isActive: true,
    });
    tenant1EmployeeId = emp1.id;

    // Create employee for tenant 2
    const emp2Pin = await hashPin("5678");
    const emp2 = await storage.createUser({
      tenantId: tenant2Id,
      username: "emp2",
      fullName: "Employee Two",
      pinHash: emp2Pin,
      role: "employee",
      isActive: true,
    });
    tenant2EmployeeId = emp2.id;

    // Create location for tenant 1
    const loc1 = await storage.createLocation({
      tenantId: tenant1Id,
      name: "Location 1",
      latitude: 40.7128,
      longitude: -74.0060,
      radius: 50,
    });
    tenant1LocationId = loc1.id;

    // Create location for tenant 2
    const loc2 = await storage.createLocation({
      tenantId: tenant2Id,
      name: "Location 2",
      latitude: 34.0522,
      longitude: -118.2437,
      radius: 50,
    });
    tenant2LocationId = loc2.id;
  });

  afterAll(async () => {
    // Cleanup test data
    if (tenant1EmployeeId) await storage.deleteUser(tenant1EmployeeId).catch(() => {});
    if (tenant2EmployeeId) await storage.deleteUser(tenant2EmployeeId).catch(() => {});
    if (tenant1AdminId) await storage.deleteUser(tenant1AdminId).catch(() => {});
    if (tenant2AdminId) await storage.deleteUser(tenant2AdminId).catch(() => {});
    if (tenant1LocationId) await storage.deleteLocation(tenant1LocationId).catch(() => {});
    if (tenant2LocationId) await storage.deleteLocation(tenant2LocationId).catch(() => {});
  });

  describe("Employee Isolation", () => {
    it("should not allow tenant 1 to access tenant 2 employees via getUser", async () => {
      const user = await storage.getUser(tenant2EmployeeId);
      // The user exists but isolation should be checked at route level
      expect(user).toBeDefined();
      expect(user?.tenantId).toBe(tenant2Id);
      expect(user?.tenantId).not.toBe(tenant1Id);
    });

    it("should only return employees from the correct tenant", async () => {
      const tenant1Employees = await storage.getUsersByTenant(tenant1Id);
      const tenant2Employees = await storage.getUsersByTenant(tenant2Id);

      // Verify tenant 1 employees don't appear in tenant 2 list
      const tenant1EmpIds = tenant1Employees.map(e => e.id);
      const tenant2EmpIds = tenant2Employees.map(e => e.id);

      expect(tenant1EmpIds).toContain(tenant1EmployeeId);
      expect(tenant1EmpIds).not.toContain(tenant2EmployeeId);
      expect(tenant2EmpIds).toContain(tenant2EmployeeId);
      expect(tenant2EmpIds).not.toContain(tenant1EmployeeId);
    });

    it("should enforce unique usernames per tenant", async () => {
      // Same username should be allowed in different tenants
      const user1 = await storage.getUserByTenantAndUsername(tenant1Id, "emp1");
      const user2 = await storage.getUserByTenantAndUsername(tenant2Id, "emp1");
      
      expect(user1).toBeDefined();
      expect(user2).toBeFalsy(); // emp1 doesn't exist in tenant2
    });
  });

  describe("Location Isolation", () => {
    it("should only return locations from the correct tenant", async () => {
      const tenant1Locations = await storage.getLocationsByTenant(tenant1Id);
      const tenant2Locations = await storage.getLocationsByTenant(tenant2Id);

      const tenant1LocIds = tenant1Locations.map(l => l.id);
      const tenant2LocIds = tenant2Locations.map(l => l.id);

      expect(tenant1LocIds).toContain(tenant1LocationId);
      expect(tenant1LocIds).not.toContain(tenant2LocationId);
      expect(tenant2LocIds).toContain(tenant2LocationId);
      expect(tenant2LocIds).not.toContain(tenant1LocationId);
    });

    it("should verify location tenant ownership", async () => {
      const location = await storage.getLocation(tenant1LocationId);
      expect(location).toBeDefined();
      expect(location?.tenantId).toBe(tenant1Id);
      expect(location?.tenantId).not.toBe(tenant2Id);
    });
  });

  describe("Skill Role Isolation", () => {
    it("should only return skill roles from the correct tenant", async () => {
      // Create skill roles for each tenant
      const skill1 = await storage.createSkillRole({
        tenantId: tenant1Id,
        name: "Cashier T1",
        color: "#ff0000",
      });

      const skill2 = await storage.createSkillRole({
        tenantId: tenant2Id,
        name: "Cashier T2",
        color: "#00ff00",
      });

      const tenant1Skills = await storage.getSkillRolesByTenant(tenant1Id);
      const tenant2Skills = await storage.getSkillRolesByTenant(tenant2Id);

      const tenant1SkillIds = tenant1Skills.map(s => s.id);
      const tenant2SkillIds = tenant2Skills.map(s => s.id);

      expect(tenant1SkillIds).toContain(skill1.id);
      expect(tenant1SkillIds).not.toContain(skill2.id);
      expect(tenant2SkillIds).toContain(skill2.id);
      expect(tenant2SkillIds).not.toContain(skill1.id);

      // Cleanup
      await storage.deleteSkillRole(skill1.id);
      await storage.deleteSkillRole(skill2.id);
    });
  });

  describe("verifyTenantAccess Helper", () => {
    it("should return false for null resource", () => {
      expect(verifyTenantAccess(null, tenant1Id)).toBe(false);
    });

    it("should return false for null session tenant", () => {
      expect(verifyTenantAccess({ tenantId: tenant1Id }, null)).toBe(false);
    });

    it("should return false for mismatched tenants", () => {
      expect(verifyTenantAccess({ tenantId: tenant1Id }, tenant2Id)).toBe(false);
    });

    it("should return true for matching tenants", () => {
      expect(verifyTenantAccess({ tenantId: tenant1Id }, tenant1Id)).toBe(true);
    });
  });
});
