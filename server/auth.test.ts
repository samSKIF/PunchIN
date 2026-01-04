import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  hashPassword,
  verifyPassword,
  hashPin,
  verifyPin,
  generatePin,
  getSafeUser,
  verifyTenantAccess,
} from "./auth";
import type { User } from "../shared/schema";

vi.mock("bcrypt", () => ({
  default: {
    hash: vi.fn((input: string, saltRounds: number) => 
      Promise.resolve(`hashed_${input}_${saltRounds}`)
    ),
    compare: vi.fn((input: string, hash: string) => 
      Promise.resolve(hash === `hashed_${input}_10`)
    ),
  },
}));

function createMockUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-1",
    tenantId: "tenant-1",
    username: "testuser",
    fullName: "Test User",
    email: "test@example.com",
    phone: "555-1234",
    passwordHash: "secret_password_hash",
    pinHash: "secret_pin_hash",
    role: "employee",
    isActive: true,
    jobTitle: "Developer",
    hourlyRate: "25.00",
    maxWeeklyHours: 40,
    useCompanyWeeklyLimit: false,
    overtimeAllowed: false,
    canEditOwnTimesheets: false,
    canManageSchedules: false,
    hiringDate: null,
    profilePictureUrl: null,
    identityDocumentType: null,
    identityDocumentNumber: null,
    identityDocumentUrl: null,
    managerViewScope: null,
    ...overrides,
  } as User;
}

describe("auth.ts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("hashPassword", () => {
    it("returns a hash string", async () => {
      const password = "mySecurePassword123";
      const hash = await hashPassword(password);
      
      expect(typeof hash).toBe("string");
      expect(hash.length).toBeGreaterThan(0);
    });

    it("returns a hash different from the input password", async () => {
      const password = "mySecurePassword123";
      const hash = await hashPassword(password);
      
      expect(hash).not.toBe(password);
    });

    it("produces different output than the raw input", async () => {
      const password = "testPassword";
      const hash = await hashPassword(password);
      
      expect(hash).toContain("hashed_");
      expect(hash).not.toEqual(password);
    });
  });

  describe("verifyPassword", () => {
    it("returns true when password matches the hash", async () => {
      const password = "correctPassword";
      const hash = await hashPassword(password);
      
      const result = await verifyPassword(password, hash);
      
      expect(result).toBe(true);
    });

    it("returns false when password does not match the hash", async () => {
      const password = "correctPassword";
      const wrongPassword = "wrongPassword";
      const hash = await hashPassword(password);
      
      const result = await verifyPassword(wrongPassword, hash);
      
      expect(result).toBe(false);
    });

    it("returns false for empty password against valid hash", async () => {
      const password = "somePassword";
      const hash = await hashPassword(password);
      
      const result = await verifyPassword("", hash);
      
      expect(result).toBe(false);
    });
  });

  describe("hashPin", () => {
    it("returns a hash string for a 4-digit PIN", async () => {
      const pin = "1234";
      const hash = await hashPin(pin);
      
      expect(typeof hash).toBe("string");
      expect(hash.length).toBeGreaterThan(0);
    });

    it("returns a hash different from the input PIN", async () => {
      const pin = "5678";
      const hash = await hashPin(pin);
      
      expect(hash).not.toBe(pin);
    });

    it("handles various PIN formats", async () => {
      const pin = "0000";
      const hash = await hashPin(pin);
      
      expect(hash).toContain("hashed_");
      expect(hash).not.toEqual(pin);
    });
  });

  describe("verifyPin", () => {
    it("returns true when PIN matches the hash", async () => {
      const pin = "1234";
      const hash = await hashPin(pin);
      
      const result = await verifyPin(pin, hash);
      
      expect(result).toBe(true);
    });

    it("returns false when PIN does not match the hash", async () => {
      const pin = "1234";
      const wrongPin = "5678";
      const hash = await hashPin(pin);
      
      const result = await verifyPin(wrongPin, hash);
      
      expect(result).toBe(false);
    });

    it("returns false for similar but not exact PINs", async () => {
      const pin = "1234";
      const similarPin = "1235";
      const hash = await hashPin(pin);
      
      const result = await verifyPin(similarPin, hash);
      
      expect(result).toBe(false);
    });
  });

  describe("generatePin", () => {
    it("generates a 4-digit string", () => {
      const pin = generatePin();
      
      expect(typeof pin).toBe("string");
      expect(pin.length).toBe(4);
    });

    it("generates only numeric characters", () => {
      const pin = generatePin();
      
      expect(/^\d{4}$/.test(pin)).toBe(true);
    });

    it("generates PINs in valid range (1000-9999)", () => {
      for (let i = 0; i < 100; i++) {
        const pin = generatePin();
        const numericPin = parseInt(pin, 10);
        
        expect(numericPin).toBeGreaterThanOrEqual(1000);
        expect(numericPin).toBeLessThanOrEqual(9999);
      }
    });

    it("generates different PINs on multiple calls (statistical test)", () => {
      const pins = new Set<string>();
      
      for (let i = 0; i < 50; i++) {
        pins.add(generatePin());
      }
      
      expect(pins.size).toBeGreaterThan(1);
    });
  });

  describe("getSafeUser", () => {
    it("removes passwordHash from user object", () => {
      const user = createMockUser({ passwordHash: "super_secret_hash" });
      
      const safeUser = getSafeUser(user);
      
      expect(safeUser).not.toHaveProperty("passwordHash");
    });

    it("removes pinHash from user object", () => {
      const user = createMockUser({ pinHash: "secret_pin_hash" });
      
      const safeUser = getSafeUser(user);
      
      expect(safeUser).not.toHaveProperty("pinHash");
    });

    it("preserves all other user properties", () => {
      const user = createMockUser({
        id: "test-id",
        username: "testuser",
        fullName: "Test User",
        email: "test@example.com",
        role: "tenant_admin",
        tenantId: "tenant-123",
      });
      
      const safeUser = getSafeUser(user);
      
      expect(safeUser.id).toBe("test-id");
      expect(safeUser.username).toBe("testuser");
      expect(safeUser.fullName).toBe("Test User");
      expect(safeUser.email).toBe("test@example.com");
      expect(safeUser.role).toBe("tenant_admin");
      expect(safeUser.tenantId).toBe("tenant-123");
    });

    it("handles user with null passwordHash and pinHash", () => {
      const user = createMockUser({ 
        passwordHash: null, 
        pinHash: null 
      });
      
      const safeUser = getSafeUser(user);
      
      expect(safeUser).not.toHaveProperty("passwordHash");
      expect(safeUser).not.toHaveProperty("pinHash");
      expect(safeUser.id).toBe("user-1");
    });
  });

  describe("verifyTenantAccess", () => {
    it("returns false when resource is null", () => {
      const result = verifyTenantAccess(null, "tenant-1");
      
      expect(result).toBe(false);
    });

    it("returns false when resource is undefined", () => {
      const result = verifyTenantAccess(undefined, "tenant-1");
      
      expect(result).toBe(false);
    });

    it("returns false when sessionTenantId is null", () => {
      const resource = { tenantId: "tenant-1" };
      
      const result = verifyTenantAccess(resource, null);
      
      expect(result).toBe(false);
    });

    it("returns false when sessionTenantId is undefined", () => {
      const resource = { tenantId: "tenant-1" };
      
      const result = verifyTenantAccess(resource, undefined);
      
      expect(result).toBe(false);
    });

    it("returns true when resource tenantId matches sessionTenantId", () => {
      const resource = { tenantId: "tenant-123" };
      
      const result = verifyTenantAccess(resource, "tenant-123");
      
      expect(result).toBe(true);
    });

    it("returns false when resource tenantId does not match sessionTenantId", () => {
      const resource = { tenantId: "tenant-123" };
      
      const result = verifyTenantAccess(resource, "tenant-456");
      
      expect(result).toBe(false);
    });

    it("returns false when resource has null tenantId", () => {
      const resource = { tenantId: null };
      
      const result = verifyTenantAccess(resource, "tenant-1");
      
      expect(result).toBe(false);
    });

    it("handles resource with additional properties", () => {
      const resource = { 
        tenantId: "tenant-1", 
        id: "resource-1", 
        name: "Test Resource" 
      };
      
      const result = verifyTenantAccess(resource, "tenant-1");
      
      expect(result).toBe(true);
    });

    it("returns false when both resource tenantId and sessionTenantId are null", () => {
      const resource = { tenantId: null };
      
      const result = verifyTenantAccess(resource, null);
      
      expect(result).toBe(false);
    });
  });
});
