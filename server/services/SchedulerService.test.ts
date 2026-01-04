import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  checkShiftOverlap,
  checkWeeklyHoursLimit,
  checkAvailabilityConflict,
  isDateInPast,
  validateShiftAssignment,
} from "./SchedulerService";

vi.mock("../storage", () => ({
  storage: {
    getEmployeeAvailability: vi.fn(),
    getSchedulesByUserAndDateRange: vi.fn(),
    getUser: vi.fn(),
    getTenant: vi.fn(),
  },
}));

import { storage } from "../storage";

describe("SchedulerService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("isDateInPast", () => {
    it("returns true for yesterday", () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      expect(isDateInPast(yesterday)).toBe(true);
    });

    it("returns false for today", () => {
      const today = new Date();
      expect(isDateInPast(today)).toBe(false);
    });

    it("returns false for tomorrow", () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      expect(isDateInPast(tomorrow)).toBe(false);
    });
  });

  describe("checkShiftOverlap", () => {
    it("returns null when no existing schedules", async () => {
      vi.mocked(storage.getSchedulesByUserAndDateRange).mockResolvedValue([]);
      
      const result = await checkShiftOverlap(
        "user-1",
        new Date("2025-01-10T09:00:00"),
        new Date("2025-01-10T17:00:00")
      );
      
      expect(result).toBeNull();
    });

    it("detects overlapping shifts", async () => {
      vi.mocked(storage.getSchedulesByUserAndDateRange).mockResolvedValue([
        {
          id: "schedule-1",
          startTime: new Date("2025-01-10T08:00:00"),
          endTime: new Date("2025-01-10T12:00:00"),
          userId: "user-1",
          tenantId: "tenant-1",
          locationId: "loc-1",
          skillRoleId: null,
          notes: null,
          isPublished: false,
        },
      ]);
      
      const result = await checkShiftOverlap(
        "user-1",
        new Date("2025-01-10T10:00:00"),
        new Date("2025-01-10T14:00:00")
      );
      
      expect(result).toContain("overlaps with existing schedule");
    });

    it("allows non-overlapping shifts", async () => {
      vi.mocked(storage.getSchedulesByUserAndDateRange).mockResolvedValue([
        {
          id: "schedule-1",
          startTime: new Date("2025-01-10T08:00:00"),
          endTime: new Date("2025-01-10T12:00:00"),
          userId: "user-1",
          tenantId: "tenant-1",
          locationId: "loc-1",
          skillRoleId: null,
          notes: null,
          isPublished: false,
        },
      ]);
      
      const result = await checkShiftOverlap(
        "user-1",
        new Date("2025-01-10T13:00:00"),
        new Date("2025-01-10T17:00:00")
      );
      
      expect(result).toBeNull();
    });

    it("excludes specified schedule from overlap check", async () => {
      vi.mocked(storage.getSchedulesByUserAndDateRange).mockResolvedValue([
        {
          id: "schedule-1",
          startTime: new Date("2025-01-10T09:00:00"),
          endTime: new Date("2025-01-10T17:00:00"),
          userId: "user-1",
          tenantId: "tenant-1",
          locationId: "loc-1",
          skillRoleId: null,
          notes: null,
          isPublished: false,
        },
      ]);
      
      const result = await checkShiftOverlap(
        "user-1",
        new Date("2025-01-10T09:00:00"),
        new Date("2025-01-10T17:00:00"),
        "schedule-1"
      );
      
      expect(result).toBeNull();
    });

    it("detects identical duplicate shifts", async () => {
      vi.mocked(storage.getSchedulesByUserAndDateRange).mockResolvedValue([
        {
          id: "schedule-1",
          startTime: new Date("2025-01-10T09:00:00"),
          endTime: new Date("2025-01-10T17:00:00"),
          userId: "user-1",
          tenantId: "tenant-1",
          locationId: "loc-1",
          skillRoleId: null,
          notes: null,
          isPublished: false,
        },
      ]);
      
      const result = await checkShiftOverlap(
        "user-1",
        new Date("2025-01-10T09:00:00"),
        new Date("2025-01-10T17:00:00")
      );
      
      expect(result).toContain("identical shift");
    });
  });

  describe("checkWeeklyHoursLimit", () => {
    it("returns null when user not found", async () => {
      vi.mocked(storage.getUser).mockResolvedValue(undefined);
      
      const result = await checkWeeklyHoursLimit(
        "user-1",
        new Date("2025-01-10T09:00:00"),
        new Date("2025-01-10T17:00:00")
      );
      
      expect(result).toBeNull();
    });

    it("allows shift within weekly limit", async () => {
      vi.mocked(storage.getUser).mockResolvedValue({
        id: "user-1",
        tenantId: "tenant-1",
        maxWeeklyHours: 40,
        useCompanyWeeklyLimit: false,
      } as any);
      vi.mocked(storage.getSchedulesByUserAndDateRange).mockResolvedValue([]);
      
      const result = await checkWeeklyHoursLimit(
        "user-1",
        new Date("2025-01-10T09:00:00"),
        new Date("2025-01-10T17:00:00")
      );
      
      expect(result).toBeNull();
    });

    it("detects weekly hours limit exceeded", async () => {
      vi.mocked(storage.getUser).mockResolvedValue({
        id: "user-1",
        tenantId: "tenant-1",
        maxWeeklyHours: 40,
        useCompanyWeeklyLimit: false,
      } as any);
      vi.mocked(storage.getSchedulesByUserAndDateRange).mockResolvedValue([
        {
          id: "s1",
          startTime: new Date("2025-01-06T09:00:00"),
          endTime: new Date("2025-01-06T17:00:00"),
        },
        {
          id: "s2",
          startTime: new Date("2025-01-07T09:00:00"),
          endTime: new Date("2025-01-07T17:00:00"),
        },
        {
          id: "s3",
          startTime: new Date("2025-01-08T09:00:00"),
          endTime: new Date("2025-01-08T17:00:00"),
        },
        {
          id: "s4",
          startTime: new Date("2025-01-09T09:00:00"),
          endTime: new Date("2025-01-09T17:00:00"),
        },
        {
          id: "s5",
          startTime: new Date("2025-01-10T09:00:00"),
          endTime: new Date("2025-01-10T17:00:00"),
        },
      ] as any);
      
      const result = await checkWeeklyHoursLimit(
        "user-1",
        new Date("2025-01-11T09:00:00"),
        new Date("2025-01-11T17:00:00")
      );
      
      expect(result).toContain("exceed weekly hours limit");
    });

    it("uses company weekly limit when configured", async () => {
      vi.mocked(storage.getUser).mockResolvedValue({
        id: "user-1",
        tenantId: "tenant-1",
        useCompanyWeeklyLimit: true,
      } as any);
      vi.mocked(storage.getTenant).mockResolvedValue({
        id: "tenant-1",
        defaultWeeklyHoursLimit: 35,
      } as any);
      vi.mocked(storage.getSchedulesByUserAndDateRange).mockResolvedValue([
        {
          id: "s1",
          startTime: new Date("2025-01-06T09:00:00"),
          endTime: new Date("2025-01-06T17:00:00"),
        },
        {
          id: "s2",
          startTime: new Date("2025-01-07T09:00:00"),
          endTime: new Date("2025-01-07T17:00:00"),
        },
        {
          id: "s3",
          startTime: new Date("2025-01-08T09:00:00"),
          endTime: new Date("2025-01-08T17:00:00"),
        },
        {
          id: "s4",
          startTime: new Date("2025-01-09T09:00:00"),
          endTime: new Date("2025-01-09T17:00:00"),
        },
      ] as any);
      
      const result = await checkWeeklyHoursLimit(
        "user-1",
        new Date("2025-01-10T09:00:00"),
        new Date("2025-01-10T17:00:00")
      );
      
      expect(result).toContain("exceed weekly hours limit");
      expect(result).toContain("35h");
    });
  });

  describe("checkAvailabilityConflict", () => {
    it("returns null when no availability set", async () => {
      vi.mocked(storage.getEmployeeAvailability).mockResolvedValue([]);
      
      const result = await checkAvailabilityConflict(
        "user-1",
        new Date("2025-01-10T09:00:00"),
        new Date("2025-01-10T17:00:00")
      );
      
      expect(result).toBeNull();
    });

    it("allows shift within availability window", async () => {
      vi.mocked(storage.getEmployeeAvailability).mockResolvedValue([
        {
          id: "avail-1",
          userId: "user-1",
          dayOfWeek: "friday",
          isAvailable: true,
          startTime: "08:00",
          endTime: "18:00",
        },
      ] as any);
      
      const result = await checkAvailabilityConflict(
        "user-1",
        new Date("2025-01-10T09:00:00"),
        new Date("2025-01-10T17:00:00")
      );
      
      expect(result).toBeNull();
    });

    it("detects shift outside availability window", async () => {
      vi.mocked(storage.getEmployeeAvailability).mockResolvedValue([
        {
          id: "avail-1",
          userId: "user-1",
          dayOfWeek: "friday",
          isAvailable: true,
          startTime: "09:00",
          endTime: "14:00",
        },
      ] as any);
      
      const result = await checkAvailabilityConflict(
        "user-1",
        new Date("2025-01-10T09:00:00"),
        new Date("2025-01-10T17:00:00")
      );
      
      expect(result).toContain("outside employee's available hours");
    });

    it("detects unavailable day", async () => {
      vi.mocked(storage.getEmployeeAvailability).mockResolvedValue([
        {
          id: "avail-1",
          userId: "user-1",
          dayOfWeek: "friday",
          isAvailable: false,
          startTime: null,
          endTime: null,
        },
      ] as any);
      
      const result = await checkAvailabilityConflict(
        "user-1",
        new Date("2025-01-10T09:00:00"),
        new Date("2025-01-10T17:00:00")
      );
      
      expect(result).toContain("not available on friday");
    });
  });

  describe("validateShiftAssignment", () => {
    it("rejects past dates", async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(9, 0, 0, 0);
      
      const yesterdayEnd = new Date(yesterday);
      yesterdayEnd.setHours(17, 0, 0, 0);
      
      const result = await validateShiftAssignment(
        "user-1",
        yesterday,
        yesterdayEnd
      );
      
      expect(result).toContain("past");
    });

    it("allows open shifts (null userId) without validation", async () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);
      
      const tomorrowEnd = new Date(tomorrow);
      tomorrowEnd.setHours(17, 0, 0, 0);
      
      const result = await validateShiftAssignment(
        null,
        tomorrow,
        tomorrowEnd
      );
      
      expect(result).toBeNull();
    });
  });
});
