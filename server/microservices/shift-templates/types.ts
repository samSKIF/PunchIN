import type { ShiftTemplate, ShiftTemplateRequirement, SkillRole, DayOfWeek } from "@shared/schema";

/** Shift template with nested requirements and skill role details */
export interface ShiftTemplateWithRequirements extends ShiftTemplate {
  requirements: ShiftTemplateRequirementWithSkill[];
}

/** Requirement with skill role details */
export interface ShiftTemplateRequirementWithSkill extends ShiftTemplateRequirement {
  skillRole: SkillRole;
}

/** Request to create a new shift template */
export interface CreateShiftTemplateRequest {
  name: string;
  startTime: string;
  endTime: string;
  daysOfWeek?: DayOfWeek[] | null;
  locationId?: string | null;
  color?: string;
  isActive?: boolean;
  requirements?: CreateRequirementInput[];
}

/** Input for creating a requirement */
export interface CreateRequirementInput {
  skillRoleId: string;
  requiredCount: number;
  priority?: number;
}

/** Request to update an existing shift template */
export interface UpdateShiftTemplateRequest {
  name?: string;
  startTime?: string;
  endTime?: string;
  daysOfWeek?: DayOfWeek[] | null;
  locationId?: string | null;
  color?: string;
  isActive?: boolean;
  requirements?: CreateRequirementInput[];
}

/** Response for listing templates */
export interface ListShiftTemplatesResponse {
  templates: ShiftTemplateWithRequirements[];
  total: number;
}

/** Filters for querying templates */
export interface ShiftTemplateFilters {
  locationId?: string;
  isActive?: boolean;
  dayOfWeek?: DayOfWeek;
}
