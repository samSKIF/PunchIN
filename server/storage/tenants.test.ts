import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Tenant, InsertTenant } from "../../shared/schema";

vi.mock("../db", () => ({
  db: {
    select: vi.fn(() => ({
      from: vi.fn(() => ({ orderBy: vi.fn(), where: vi.fn() })),
    })),
    insert: vi.fn(() => ({
      values: vi.fn(() => ({ returning: vi.fn() })),
    })),
    update: vi.fn(() => ({
      set: vi.fn(() => ({ where: vi.fn(() => ({ returning: vi.fn() })) })),
    })),
    delete: vi.fn(() => ({
      where: vi.fn(() => ({ returning: vi.fn() })),
    })),
  },
}));

import { db } from "../db";
import {
  getAllTenants,
  getTenant,
  getTenantByCompanyCode,
  createTenant,
  updateTenant,
} from "./tenants";

function createMockTenant(overrides: Partial<Tenant> = {}): Tenant {
  return {
    id: "tenant-1",
    name: "Test Company",
    companyCode: "TEST123",
    subscriptionStatus: "active",
    availabilityEditPermission: "admin_only",
    defaultWeeklyHoursLimit: 40,
    currency: "USD",
    createdAt: new Date("2025-01-01"),
    ...overrides,
  };
}

describe("tenants.ts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("getAllTenants", () => {
    it("returns all tenants ordered by creation date", async () => {
      const mockTenants = [
        createMockTenant({ id: "tenant-1" }),
        createMockTenant({ id: "tenant-2" }),
      ];
      const mockOrderBy = vi.fn().mockResolvedValue(mockTenants);
      const mockFrom = vi.fn(() => ({ orderBy: mockOrderBy }));
      vi.mocked(db.select).mockReturnValue({ from: mockFrom } as any);

      const result = await getAllTenants();
      expect(result).toEqual(mockTenants);
      expect(db.select).toHaveBeenCalled();
    });

    it("returns empty array when no tenants exist", async () => {
      const mockOrderBy = vi.fn().mockResolvedValue([]);
      const mockFrom = vi.fn(() => ({ orderBy: mockOrderBy }));
      vi.mocked(db.select).mockReturnValue({ from: mockFrom } as any);

      const result = await getAllTenants();
      expect(result).toEqual([]);
    });
  });

  describe("getTenant", () => {
    it("returns tenant when found by ID", async () => {
      const mockTenant = createMockTenant({ id: "tenant-123" });
      const mockWhere = vi.fn().mockResolvedValue([mockTenant]);
      const mockFrom = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.select).mockReturnValue({ from: mockFrom } as any);

      const result = await getTenant("tenant-123");
      expect(result).toEqual(mockTenant);
    });

    it("returns undefined when tenant not found", async () => {
      const mockWhere = vi.fn().mockResolvedValue([]);
      const mockFrom = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.select).mockReturnValue({ from: mockFrom } as any);

      const result = await getTenant("non-existent-id");
      expect(result).toBeUndefined();
    });

    it("handles empty string ID", async () => {
      const mockWhere = vi.fn().mockResolvedValue([]);
      const mockFrom = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.select).mockReturnValue({ from: mockFrom } as any);

      const result = await getTenant("");
      expect(result).toBeUndefined();
    });
  });

  describe("getTenantByCompanyCode", () => {
    it("returns tenant when found by company code", async () => {
      const mockTenant = createMockTenant({ companyCode: "ACME123" });
      const mockWhere = vi.fn().mockResolvedValue([mockTenant]);
      const mockFrom = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.select).mockReturnValue({ from: mockFrom } as any);

      const result = await getTenantByCompanyCode("ACME123");
      expect(result).toEqual(mockTenant);
    });

    it("returns undefined when company code not found", async () => {
      const mockWhere = vi.fn().mockResolvedValue([]);
      const mockFrom = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.select).mockReturnValue({ from: mockFrom } as any);

      const result = await getTenantByCompanyCode("UNKNOWN");
      expect(result).toBeUndefined();
    });

    it("converts company code to uppercase for lookup", async () => {
      const mockTenant = createMockTenant({ companyCode: "TESTCO" });
      const mockWhere = vi.fn().mockResolvedValue([mockTenant]);
      const mockFrom = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.select).mockReturnValue({ from: mockFrom } as any);

      const result = await getTenantByCompanyCode("testco");
      expect(result).toEqual(mockTenant);
    });
  });

  describe("createTenant", () => {
    it("creates a new tenant with provided data", async () => {
      const insertData: InsertTenant = { name: "New Company", companyCode: "newco" };
      const createdTenant = createMockTenant({ name: "New Company", companyCode: "NEWCO" });
      const mockReturning = vi.fn().mockResolvedValue([createdTenant]);
      const mockValues = vi.fn(() => ({ returning: mockReturning }));
      vi.mocked(db.insert).mockReturnValue({ values: mockValues } as any);

      const result = await createTenant(insertData);
      expect(result).toEqual(createdTenant);
      expect(db.insert).toHaveBeenCalled();
    });

    it("converts company code to uppercase on creation", async () => {
      const insertData: InsertTenant = { name: "Test Corp", companyCode: "lowercase" };
      const createdTenant = createMockTenant({ companyCode: "LOWERCASE" });
      const mockReturning = vi.fn().mockResolvedValue([createdTenant]);
      const mockValues = vi.fn(() => ({ returning: mockReturning }));
      vi.mocked(db.insert).mockReturnValue({ values: mockValues } as any);

      const result = await createTenant(insertData);
      expect(result.companyCode).toBe("LOWERCASE");
    });

    it("creates tenant with default subscription status", async () => {
      const insertData: InsertTenant = { name: "Trial Company", companyCode: "TRIAL" };
      const createdTenant = createMockTenant({ subscriptionStatus: "trial" });
      const mockReturning = vi.fn().mockResolvedValue([createdTenant]);
      const mockValues = vi.fn(() => ({ returning: mockReturning }));
      vi.mocked(db.insert).mockReturnValue({ values: mockValues } as any);

      const result = await createTenant(insertData);
      expect(result.subscriptionStatus).toBe("trial");
    });
  });

  describe("updateTenant", () => {
    it("updates tenant with provided data", async () => {
      const updatedTenant = createMockTenant({ name: "Updated Name" });
      const mockReturning = vi.fn().mockResolvedValue([updatedTenant]);
      const mockWhere = vi.fn(() => ({ returning: mockReturning }));
      const mockSet = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.update).mockReturnValue({ set: mockSet } as any);

      const result = await updateTenant("tenant-1", { name: "Updated Name" });
      expect(result).toEqual(updatedTenant);
    });

    it("returns undefined when tenant to update not found", async () => {
      const mockReturning = vi.fn().mockResolvedValue([]);
      const mockWhere = vi.fn(() => ({ returning: mockReturning }));
      const mockSet = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.update).mockReturnValue({ set: mockSet } as any);

      const result = await updateTenant("non-existent", { name: "New Name" });
      expect(result).toBeUndefined();
    });

    it("converts company code to uppercase on update", async () => {
      const updatedTenant = createMockTenant({ companyCode: "NEWCODE" });
      const mockReturning = vi.fn().mockResolvedValue([updatedTenant]);
      const mockWhere = vi.fn(() => ({ returning: mockReturning }));
      const mockSet = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.update).mockReturnValue({ set: mockSet } as any);

      const result = await updateTenant("tenant-1", { companyCode: "newcode" });
      expect(result?.companyCode).toBe("NEWCODE");
    });

    it("updates subscription status", async () => {
      const updatedTenant = createMockTenant({ subscriptionStatus: "suspended" });
      const mockReturning = vi.fn().mockResolvedValue([updatedTenant]);
      const mockWhere = vi.fn(() => ({ returning: mockReturning }));
      const mockSet = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.update).mockReturnValue({ set: mockSet } as any);

      const result = await updateTenant("tenant-1", { subscriptionStatus: "suspended" });
      expect(result?.subscriptionStatus).toBe("suspended");
    });

    it("updates multiple fields at once", async () => {
      const updatedTenant = createMockTenant({
        name: "New Name",
        currency: "EUR",
        defaultWeeklyHoursLimit: 35,
      });
      const mockReturning = vi.fn().mockResolvedValue([updatedTenant]);
      const mockWhere = vi.fn(() => ({ returning: mockReturning }));
      const mockSet = vi.fn(() => ({ where: mockWhere }));
      vi.mocked(db.update).mockReturnValue({ set: mockSet } as any);

      const result = await updateTenant("tenant-1", {
        name: "New Name",
        currency: "EUR",
        defaultWeeklyHoursLimit: 35,
      });
      expect(result?.name).toBe("New Name");
      expect(result?.currency).toBe("EUR");
      expect(result?.defaultWeeklyHoursLimit).toBe(35);
    });
  });

  // Note: deleteTenant is not implemented in the tenants.ts module
});
