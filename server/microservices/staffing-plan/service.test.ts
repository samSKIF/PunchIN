import { describe, it, expect, vi, beforeEach } from "vitest";
import * as service from "./service";
import * as storage from "./storage";
import type { StaffingPlanWithDetails } from "./types";

vi.mock("./storage");

const mockSkillRole = {
  id: "skill-1",
  tenantId: "tenant-1",
  name: "Server",
  description: null,
  color: "#3b82f6",
  coverageTargetMode: "percentage",
  coverageTargetValue: 20,
  createdAt: new Date(),
};

const mockLocation = {
  id: "loc-1",
  tenantId: "tenant-1",
  name: "Main Restaurant",
  address: "123 Main St",
  latitude: null,
  longitude: null,
  radius: null,
  createdAt: new Date(),
};

const mockPlan = {
  id: "plan-1",
  tenantId: "tenant-1",
  name: "Morning Server Coverage",
  locationId: "loc-1",
  dayOfWeek: "monday" as const,
  skillRoleId: "skill-1",
  requiredCount: 3,
  startTime: "09:00",
  endTime: "17:00",
  priority: 1,
  isActive: true,
  createdAt: new Date(),
  skillRole: mockSkillRole,
  location: mockLocation,
} as StaffingPlanWithDetails;

describe("StaffingPlanService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createStaffingPlan", () => {
    it("should create a staffing plan", async () => {
      vi.mocked(storage.existsByBusinessKey).mockResolvedValue(false);
      vi.mocked(storage.createPlan).mockResolvedValue({
        ...mockPlan,
        skillRole: undefined as never,
        location: undefined as never,
      });
      vi.mocked(storage.getPlanById).mockResolvedValue(mockPlan);

      const result = await service.createStaffingPlan("tenant-1", {
        name: "Morning Server Coverage",
        dayOfWeek: "monday",
        skillRoleId: "skill-1",
        requiredCount: 3,
        startTime: "09:00",
        endTime: "17:00",
        locationId: "loc-1",
      });

      expect(result).toEqual(mockPlan);
      expect(storage.createPlan).toHaveBeenCalled();
    });

    it("should throw error if business key already exists", async () => {
      vi.mocked(storage.existsByBusinessKey).mockResolvedValue(true);

      await expect(
        service.createStaffingPlan("tenant-1", {
          name: "Morning Server Coverage",
          dayOfWeek: "monday",
          skillRoleId: "skill-1",
          requiredCount: 3,
          startTime: "09:00",
          endTime: "17:00",
        })
      ).rejects.toThrow("Staffing plan for this skill/day/time already exists");
    });

    it("should throw error for invalid time format", async () => {
      vi.mocked(storage.existsByBusinessKey).mockResolvedValue(false);

      await expect(
        service.createStaffingPlan("tenant-1", {
          name: "Bad Time",
          dayOfWeek: "monday",
          skillRoleId: "skill-1",
          requiredCount: 3,
          startTime: "9:00",
          endTime: "17:00",
        })
      ).rejects.toThrow("Invalid start time format");
    });

    it("should throw error for invalid required count", async () => {
      vi.mocked(storage.existsByBusinessKey).mockResolvedValue(false);

      await expect(
        service.createStaffingPlan("tenant-1", {
          name: "Zero Staff",
          dayOfWeek: "monday",
          skillRoleId: "skill-1",
          requiredCount: 0,
          startTime: "09:00",
          endTime: "17:00",
        })
      ).rejects.toThrow("Required count must be a positive integer");
    });
  });

  describe("getStaffingPlan", () => {
    it("should return plan by ID", async () => {
      vi.mocked(storage.getPlanById).mockResolvedValue(mockPlan);

      const result = await service.getStaffingPlan("tenant-1", "plan-1");

      expect(result).toEqual(mockPlan);
      expect(storage.getPlanById).toHaveBeenCalledWith("plan-1", "tenant-1");
    });

    it("should return null for non-existent plan", async () => {
      vi.mocked(storage.getPlanById).mockResolvedValue(null);

      const result = await service.getStaffingPlan("tenant-1", "non-existent");

      expect(result).toBeNull();
    });
  });

  describe("listStaffingPlans", () => {
    it("should list all plans", async () => {
      vi.mocked(storage.listPlans).mockResolvedValue([mockPlan]);

      const result = await service.listStaffingPlans("tenant-1");

      expect(result).toEqual([mockPlan]);
      expect(storage.listPlans).toHaveBeenCalledWith("tenant-1", undefined);
    });

    it("should filter by skill role", async () => {
      vi.mocked(storage.listPlans).mockResolvedValue([mockPlan]);

      await service.listStaffingPlans("tenant-1", { skillRoleId: "skill-1" });

      expect(storage.listPlans).toHaveBeenCalledWith("tenant-1", { skillRoleId: "skill-1" });
    });

    it("should filter by day of week", async () => {
      vi.mocked(storage.listPlans).mockResolvedValue([mockPlan]);

      await service.listStaffingPlans("tenant-1", { dayOfWeek: "monday" });

      expect(storage.listPlans).toHaveBeenCalledWith("tenant-1", { dayOfWeek: "monday" });
    });
  });

  describe("updateStaffingPlan", () => {
    it("should update plan fields", async () => {
      const updatedPlan = { ...mockPlan, name: "Updated Coverage" } as StaffingPlanWithDetails;
      vi.mocked(storage.getPlanById)
        .mockResolvedValueOnce(mockPlan)
        .mockResolvedValueOnce(updatedPlan);
      vi.mocked(storage.updatePlan).mockResolvedValue(updatedPlan);

      const result = await service.updateStaffingPlan("tenant-1", "plan-1", {
        name: "Updated Coverage",
      });

      expect(result).toMatchObject({ name: "Updated Coverage" });
    });

    it("should throw error for non-existent plan", async () => {
      vi.mocked(storage.getPlanById).mockResolvedValue(null);

      await expect(
        service.updateStaffingPlan("tenant-1", "non-existent", { name: "Updated" })
      ).rejects.toThrow("Staffing plan not found");
    });

    it("should throw error on business key conflict", async () => {
      vi.mocked(storage.getPlanById).mockResolvedValue(mockPlan);
      vi.mocked(storage.existsByBusinessKey).mockResolvedValue(true);

      await expect(
        service.updateStaffingPlan("tenant-1", "plan-1", { dayOfWeek: "tuesday" })
      ).rejects.toThrow("Staffing plan for this skill/day/time already exists");
    });

    it("should update required count without business key check", async () => {
      const updatedPlan = { ...mockPlan, requiredCount: 5 } as StaffingPlanWithDetails;
      vi.mocked(storage.getPlanById)
        .mockResolvedValueOnce(mockPlan)
        .mockResolvedValueOnce(updatedPlan);
      vi.mocked(storage.updatePlan).mockResolvedValue(updatedPlan);

      const result = await service.updateStaffingPlan("tenant-1", "plan-1", {
        requiredCount: 5,
      });

      expect(result).toMatchObject({ requiredCount: 5 });
      expect(storage.existsByBusinessKey).not.toHaveBeenCalled();
    });
  });

  describe("deleteStaffingPlan", () => {
    it("should delete plan", async () => {
      vi.mocked(storage.deletePlan).mockResolvedValue(true);

      await expect(service.deleteStaffingPlan("tenant-1", "plan-1")).resolves.toBeUndefined();
      expect(storage.deletePlan).toHaveBeenCalledWith("plan-1", "tenant-1");
    });

    it("should throw error for non-existent plan", async () => {
      vi.mocked(storage.deletePlan).mockResolvedValue(false);

      await expect(
        service.deleteStaffingPlan("tenant-1", "non-existent")
      ).rejects.toThrow("Staffing plan not found");
    });
  });

  describe("bulkCreateStaffingPlans", () => {
    it("should create multiple plans successfully", async () => {
      vi.mocked(storage.existsByBusinessKey).mockResolvedValue(false);
      vi.mocked(storage.createPlan).mockResolvedValue({
        ...mockPlan,
        skillRole: undefined as never,
        location: undefined as never,
      });
      vi.mocked(storage.getPlanById).mockResolvedValue(mockPlan);

      const result = await service.bulkCreateStaffingPlans("tenant-1", [
        { name: "Plan 1", dayOfWeek: "monday", skillRoleId: "skill-1", requiredCount: 2, startTime: "09:00", endTime: "17:00" },
        { name: "Plan 2", dayOfWeek: "tuesday", skillRoleId: "skill-2", requiredCount: 3, startTime: "09:00", endTime: "17:00" },
      ]);

      expect(result.created).toHaveLength(2);
      expect(result.errors).toHaveLength(0);
    });

    it("should reject duplicate business keys within batch", async () => {
      vi.mocked(storage.existsByBusinessKey).mockResolvedValue(false);
      vi.mocked(storage.createPlan).mockResolvedValue({
        ...mockPlan,
        skillRole: undefined as never,
        location: undefined as never,
      });
      vi.mocked(storage.getPlanById).mockResolvedValue(mockPlan);

      const result = await service.bulkCreateStaffingPlans("tenant-1", [
        { name: "Plan 1", dayOfWeek: "monday", skillRoleId: "skill-1", requiredCount: 2, startTime: "09:00", endTime: "17:00" },
        { name: "Plan 2", dayOfWeek: "monday", skillRoleId: "skill-1", requiredCount: 3, startTime: "09:00", endTime: "17:00" },
      ]);

      expect(result.created).toHaveLength(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain("Duplicate entry");
    });

    it("should reject entries that exist in database", async () => {
      vi.mocked(storage.existsByBusinessKey).mockResolvedValue(true);

      const result = await service.bulkCreateStaffingPlans("tenant-1", [
        { name: "Existing Plan", dayOfWeek: "monday", skillRoleId: "skill-1", requiredCount: 2, startTime: "09:00", endTime: "17:00" },
      ]);

      expect(result.created).toHaveLength(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].message).toContain("already exists");
    });

    it("should handle partial failures", async () => {
      vi.mocked(storage.existsByBusinessKey)
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true);
      vi.mocked(storage.createPlan).mockResolvedValue({
        ...mockPlan,
        skillRole: undefined as never,
        location: undefined as never,
      });
      vi.mocked(storage.getPlanById).mockResolvedValue(mockPlan);

      const result = await service.bulkCreateStaffingPlans("tenant-1", [
        { name: "Valid Plan", dayOfWeek: "monday", skillRoleId: "skill-1", requiredCount: 2, startTime: "09:00", endTime: "17:00" },
        { name: "Duplicate Plan", dayOfWeek: "tuesday", skillRoleId: "skill-2", requiredCount: 3, startTime: "09:00", endTime: "17:00" },
      ]);

      expect(result.created).toHaveLength(1);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].index).toBe(1);
    });
  });

  describe("getStaffingPlansByDay", () => {
    it("should return plans grouped by day", async () => {
      vi.mocked(storage.listPlans).mockResolvedValue([mockPlan]);

      const result = await service.getStaffingPlansByDay("tenant-1");

      expect(result).toHaveLength(7);
      expect(result[0].dayOfWeek).toBe("monday");
      expect(result[0].plans).toHaveLength(1);
      expect(result[0].totalRequired).toBe(3);
    });

    it("should return empty arrays for days without plans", async () => {
      vi.mocked(storage.listPlans).mockResolvedValue([]);

      const result = await service.getStaffingPlansByDay("tenant-1");

      expect(result).toHaveLength(7);
      result.forEach((day) => {
        expect(day.plans).toHaveLength(0);
        expect(day.totalRequired).toBe(0);
      });
    });

    it("should calculate total required correctly", async () => {
      const multipleMonday = [
        { ...mockPlan, requiredCount: 3 },
        { ...mockPlan, id: "plan-2", requiredCount: 2 },
      ];
      vi.mocked(storage.listPlans).mockResolvedValue(multipleMonday);

      const result = await service.getStaffingPlansByDay("tenant-1");

      const monday = result.find((d) => d.dayOfWeek === "monday");
      expect(monday?.totalRequired).toBe(5);
    });
  });
});
