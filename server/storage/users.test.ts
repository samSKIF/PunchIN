import { describe, it, expect, vi, beforeEach } from "vitest";
import type { User } from "../../shared/schema";

vi.mock("../db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

import { db } from "../db";
import {
  getUser,
  getUserByUsername,
  getUserByEmail,
  getUserByTenantAndUsername,
  getUsersByTenant,
  createUser,
  updateUser,
  deleteUser,
} from "./users";

function createMockUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-1",
    tenantId: "tenant-1",
    username: "testuser",
    fullName: "Test User",
    email: "test@example.com",
    phone: "555-1234",
    passwordHash: "hashed_password",
    pinHash: "hashed_pin",
    role: "employee",
    isActive: true,
    jobTitle: "Developer",
    hourlyRate: 25.0,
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
    createdAt: new Date(),
    ...overrides,
  } as User;
}

function mockSelectChain(result: User | User[] | undefined) {
  const data = Array.isArray(result) ? result : result ? [result] : [];
  const whereResult = { orderBy: vi.fn().mockResolvedValue(data), then: (r: (v: User[]) => void) => r(data) };
  const chain = { from: vi.fn().mockReturnThis(), where: vi.fn().mockReturnValue(whereResult), orderBy: vi.fn().mockResolvedValue(data) };
  (db.select as ReturnType<typeof vi.fn>).mockReturnValue(chain);
  return chain;
}

function mockInsertChain(result: User) {
  const chain = { values: vi.fn().mockReturnThis(), returning: vi.fn().mockResolvedValue([result]) };
  (db.insert as ReturnType<typeof vi.fn>).mockReturnValue(chain);
}

function mockUpdateChain(result: User | undefined) {
  const chain = { set: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), returning: vi.fn().mockResolvedValue(result ? [result] : []) };
  (db.update as ReturnType<typeof vi.fn>).mockReturnValue(chain);
}

function mockDeleteChain() {
  (db.delete as ReturnType<typeof vi.fn>).mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) });
}

describe("users storage", () => {
  beforeEach(() => vi.clearAllMocks());

  describe("getUser", () => {
    it("returns user when found", async () => {
      const mockUser = createMockUser({ id: "user-123" });
      mockSelectChain(mockUser);
      const result = await getUser("user-123");
      expect(result).toEqual(mockUser);
      expect(db.select).toHaveBeenCalled();
    });

    it("returns undefined when user not found", async () => {
      mockSelectChain(undefined);
      expect(await getUser("nonexistent-id")).toBeUndefined();
    });
  });

  describe("getUserByUsername", () => {
    it("returns user when username exists", async () => {
      const mockUser = createMockUser({ username: "johndoe" });
      mockSelectChain(mockUser);
      const result = await getUserByUsername("johndoe");
      expect(result).toEqual(mockUser);
    });

    it("returns undefined when username not found", async () => {
      mockSelectChain(undefined);
      expect(await getUserByUsername("unknown")).toBeUndefined();
    });
  });

  describe("getUserByEmail", () => {
    it("returns user when email exists", async () => {
      const mockUser = createMockUser({ email: "john@example.com" });
      mockSelectChain(mockUser);
      expect(await getUserByEmail("john@example.com")).toEqual(mockUser);
    });

    it("returns undefined when email not found", async () => {
      mockSelectChain(undefined);
      expect(await getUserByEmail("notfound@example.com")).toBeUndefined();
    });
  });

  describe("getUserByTenantAndUsername", () => {
    it("returns user when tenant and username match", async () => {
      const mockUser = createMockUser({ tenantId: "tenant-1", username: "john" });
      mockSelectChain(mockUser);
      expect(await getUserByTenantAndUsername("tenant-1", "john")).toEqual(mockUser);
    });

    it("returns user with case-insensitive username match", async () => {
      const mockUser = createMockUser({ tenantId: "tenant-1", username: "John" });
      mockSelectChain(mockUser);
      expect(await getUserByTenantAndUsername("tenant-1", "JOHN")).toEqual(mockUser);
    });

    it("returns undefined when no match found", async () => {
      mockSelectChain(undefined);
      expect(await getUserByTenantAndUsername("tenant-1", "unknown")).toBeUndefined();
    });
  });

  describe("getUsersByTenant", () => {
    it("returns list of employees and managers for tenant", async () => {
      const users = [createMockUser({ id: "1", role: "employee" }), createMockUser({ id: "2", role: "manager" })];
      mockSelectChain(users);
      const result = await getUsersByTenant("tenant-1");
      expect(result).toHaveLength(2);
      expect(result[0].role).toBe("employee");
    });

    it("returns empty array when no users found", async () => {
      mockSelectChain([]);
      expect(await getUsersByTenant("empty-tenant")).toEqual([]);
    });
  });

  describe("createUser", () => {
    it("creates and returns new user", async () => {
      const newUser = createMockUser({ id: "new-user-id", username: "newuser" });
      mockInsertChain(newUser);
      const result = await createUser({ tenantId: "tenant-1", username: "newuser", fullName: "New User", role: "employee" });
      expect(result).toEqual(newUser);
      expect(db.insert).toHaveBeenCalled();
    });

    it("creates user with all fields", async () => {
      const fullUser = createMockUser({ email: "full@example.com", hourlyRate: 50.0 });
      mockInsertChain(fullUser);
      const result = await createUser({ tenantId: "tenant-1", username: "fulluser", fullName: "Full User", email: "full@example.com", hourlyRate: 50.0, role: "employee" });
      expect(result.email).toBe("full@example.com");
      expect(result.hourlyRate).toBe(50.0);
    });
  });

  describe("updateUser", () => {
    it("updates user and returns updated data", async () => {
      const updatedUser = createMockUser({ fullName: "Updated Name" });
      mockUpdateChain(updatedUser);
      const result = await updateUser("user-1", { fullName: "Updated Name" });
      expect(result?.fullName).toBe("Updated Name");
      expect(db.update).toHaveBeenCalled();
    });

    it("updates multiple fields", async () => {
      const updatedUser = createMockUser({ fullName: "New Name", email: "new@example.com", isActive: false });
      mockUpdateChain(updatedUser);
      const result = await updateUser("user-1", { fullName: "New Name", email: "new@example.com", isActive: false });
      expect(result?.fullName).toBe("New Name");
      expect(result?.isActive).toBe(false);
    });

    it("returns undefined when user not found", async () => {
      mockUpdateChain(undefined);
      expect(await updateUser("nonexistent", { fullName: "Test" })).toBeUndefined();
    });
  });

  describe("deleteUser", () => {
    it("deletes user and returns true", async () => {
      mockDeleteChain();
      expect(await deleteUser("user-1")).toBe(true);
      expect(db.delete).toHaveBeenCalled();
    });

    it("returns true even for nonexistent user", async () => {
      mockDeleteChain();
      expect(await deleteUser("nonexistent")).toBe(true);
    });
  });
});
