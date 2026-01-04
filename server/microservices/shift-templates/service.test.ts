import { describe, it, expect, vi, beforeEach } from "vitest";
import * as service from "./service";
import * as storage from "./storage";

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

const mockRequirement = {
  id: "req-1",
  templateId: "template-1",
  skillRoleId: "skill-1",
  requiredCount: 2,
  priority: 1,
  createdAt: new Date(),
  skillRole: mockSkillRole,
};

const mockTemplate = {
  id: "template-1",
  tenantId: "tenant-1",
  name: "Morning Shift",
  startTime: "08:00",
  endTime: "16:00",
  daysOfWeek: ["monday", "tuesday", "wednesday", "thursday", "friday"] as string[],
  locationId: "loc-1",
  color: "#6366f1",
  isActive: true,
  createdAt: new Date(),
  requirements: [mockRequirement],
};

describe("ShiftTemplateService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("createShiftTemplate", () => {
    it("should create a template with requirements", async () => {
      vi.mocked(storage.isNameUnique).mockResolvedValue(true);
      vi.mocked(storage.createTemplate).mockResolvedValue({
        ...mockTemplate,
        requirements: undefined as never,
      });
      vi.mocked(storage.createRequirements).mockResolvedValue([]);
      vi.mocked(storage.getTemplateById).mockResolvedValue(mockTemplate);

      const result = await service.createShiftTemplate("tenant-1", {
        name: "Morning Shift",
        startTime: "08:00",
        endTime: "16:00",
        daysOfWeek: ["monday", "tuesday", "wednesday", "thursday", "friday"],
        requirements: [{ skillRoleId: "skill-1", requiredCount: 2 }],
      });

      expect(result).toEqual(mockTemplate);
      expect(storage.createTemplate).toHaveBeenCalled();
      expect(storage.createRequirements).toHaveBeenCalled();
    });

    it("should throw error if name already exists", async () => {
      vi.mocked(storage.isNameUnique).mockResolvedValue(false);

      await expect(
        service.createShiftTemplate("tenant-1", {
          name: "Morning Shift",
          startTime: "08:00",
          endTime: "16:00",
        })
      ).rejects.toThrow('Template name "Morning Shift" already exists');
    });

    it("should create template without requirements", async () => {
      vi.mocked(storage.isNameUnique).mockResolvedValue(true);
      vi.mocked(storage.createTemplate).mockResolvedValue({
        ...mockTemplate,
        requirements: undefined as never,
      });
      vi.mocked(storage.getTemplateById).mockResolvedValue({
        ...mockTemplate,
        requirements: [],
      });

      const result = await service.createShiftTemplate("tenant-1", {
        name: "Morning Shift",
        startTime: "08:00",
        endTime: "16:00",
      });

      expect(result.requirements).toEqual([]);
      expect(storage.createRequirements).not.toHaveBeenCalled();
    });
  });

  describe("getShiftTemplate", () => {
    it("should return template by ID", async () => {
      vi.mocked(storage.getTemplateById).mockResolvedValue(mockTemplate);

      const result = await service.getShiftTemplate("tenant-1", "template-1");

      expect(result).toEqual(mockTemplate);
      expect(storage.getTemplateById).toHaveBeenCalledWith("template-1", "tenant-1");
    });

    it("should return null for non-existent template", async () => {
      vi.mocked(storage.getTemplateById).mockResolvedValue(null);

      const result = await service.getShiftTemplate("tenant-1", "non-existent");

      expect(result).toBeNull();
    });
  });

  describe("listShiftTemplates", () => {
    it("should list all templates", async () => {
      vi.mocked(storage.listTemplates).mockResolvedValue([mockTemplate]);

      const result = await service.listShiftTemplates("tenant-1");

      expect(result).toEqual([mockTemplate]);
      expect(storage.listTemplates).toHaveBeenCalledWith("tenant-1", undefined);
    });

    it("should filter by location", async () => {
      vi.mocked(storage.listTemplates).mockResolvedValue([mockTemplate]);

      await service.listShiftTemplates("tenant-1", { locationId: "loc-1" });

      expect(storage.listTemplates).toHaveBeenCalledWith("tenant-1", { locationId: "loc-1" });
    });
  });

  describe("updateShiftTemplate", () => {
    it("should update template fields", async () => {
      vi.mocked(storage.getTemplateById)
        .mockResolvedValueOnce(mockTemplate)
        .mockResolvedValueOnce({ ...mockTemplate, name: "Updated Shift" });
      vi.mocked(storage.updateTemplate).mockResolvedValue({ ...mockTemplate, name: "Updated Shift" });

      const result = await service.updateShiftTemplate("tenant-1", "template-1", {
        name: "Updated Shift",
      });

      expect(result?.name).toBe("Updated Shift");
    });

    it("should return null for non-existent template", async () => {
      vi.mocked(storage.getTemplateById).mockResolvedValue(null);

      const result = await service.updateShiftTemplate("tenant-1", "non-existent", {
        name: "Updated",
      });

      expect(result).toBeNull();
    });

    it("should throw error on name conflict", async () => {
      vi.mocked(storage.getTemplateById).mockResolvedValue(mockTemplate);
      vi.mocked(storage.isNameUnique).mockResolvedValue(false);

      await expect(
        service.updateShiftTemplate("tenant-1", "template-1", { name: "Duplicate Name" })
      ).rejects.toThrow('Template name "Duplicate Name" already exists');
    });

    it("should replace requirements when provided", async () => {
      vi.mocked(storage.getTemplateById).mockResolvedValue(mockTemplate);
      vi.mocked(storage.isNameUnique).mockResolvedValue(true);
      vi.mocked(storage.updateTemplate).mockResolvedValue(mockTemplate);
      vi.mocked(storage.deleteRequirementsByTemplate).mockResolvedValue();
      vi.mocked(storage.createRequirements).mockResolvedValue([]);

      await service.updateShiftTemplate("tenant-1", "template-1", {
        requirements: [{ skillRoleId: "skill-2", requiredCount: 3 }],
      });

      expect(storage.deleteRequirementsByTemplate).toHaveBeenCalledWith("template-1");
      expect(storage.createRequirements).toHaveBeenCalled();
    });
  });

  describe("deleteShiftTemplate", () => {
    it("should delete template", async () => {
      vi.mocked(storage.deleteTemplate).mockResolvedValue(true);

      const result = await service.deleteShiftTemplate("tenant-1", "template-1");

      expect(result).toBe(true);
      expect(storage.deleteTemplate).toHaveBeenCalledWith("template-1", "tenant-1");
    });

    it("should return false for non-existent template", async () => {
      vi.mocked(storage.deleteTemplate).mockResolvedValue(false);

      const result = await service.deleteShiftTemplate("tenant-1", "non-existent");

      expect(result).toBe(false);
    });
  });

  describe("getTemplatesForDate", () => {
    it("should filter templates by day of week", async () => {
      vi.mocked(storage.listTemplates).mockResolvedValue([mockTemplate]);

      const monday = new Date("2026-01-05"); // Monday
      const result = await service.getTemplatesForDate("tenant-1", monday);

      expect(result).toEqual([mockTemplate]);
      expect(storage.listTemplates).toHaveBeenCalledWith("tenant-1", {
        dayOfWeek: "monday",
        locationId: undefined,
        isActive: true,
      });
    });

    it("should filter by location when provided", async () => {
      vi.mocked(storage.listTemplates).mockResolvedValue([]);

      const monday = new Date("2026-01-05");
      await service.getTemplatesForDate("tenant-1", monday, "loc-1");

      expect(storage.listTemplates).toHaveBeenCalledWith("tenant-1", {
        dayOfWeek: "monday",
        locationId: "loc-1",
        isActive: true,
      });
    });
  });
});
