import { z } from "zod";
import type { ShiftTemplate, SkillRole, Location } from "@shared/schema";

export const requirementInputSchema = z.object({
  skillRoleId: z.string().min(1, "Skill role is required"),
  requiredCount: z.number().int().min(1, "At least 1 required"),
  priority: z.number().int().min(1).max(3).optional(),
});

export const shiftTemplateSchema = z.object({
  name: z.string().min(1, "Shift name is required"),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"),
  daysOfWeek: z.array(z.string()).nullable().optional(),
  locationId: z.string().nullable().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid color format").optional(),
  isActive: z.boolean().optional(),
  requirements: z.array(requirementInputSchema).optional(),
});

export type ShiftTemplateForm = z.infer<typeof shiftTemplateSchema>;
export type RequirementInput = z.infer<typeof requirementInputSchema>;

export interface ShiftTemplateWithRequirements extends ShiftTemplate {
  requirements?: Array<{
    id: string;
    templateId: string;
    skillRoleId: string;
    requiredCount: number;
    priority: number;
    createdAt: Date;
    skillRole?: SkillRole;
  }>;
  location?: Location | null;
}

export const presetColors = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
];

export const daysOfWeekOptions = [
  { value: "monday", label: "Mon" },
  { value: "tuesday", label: "Tue" },
  { value: "wednesday", label: "Wed" },
  { value: "thursday", label: "Thu" },
  { value: "friday", label: "Fri" },
  { value: "saturday", label: "Sat" },
  { value: "sunday", label: "Sun" },
];

export function formatTime12h(time24: string): string {
  const [hours, minutes] = time24.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${minutes.toString().padStart(2, "0")} ${period}`;
}

export type { ShiftTemplate, SkillRole, Location };
