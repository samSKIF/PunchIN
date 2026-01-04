import type { StaffingPlan, SkillRole, Location, DayOfWeek } from "@shared/schema";

/** Staffing plan with related skill role and location details */
export interface StaffingPlanWithDetails extends StaffingPlan {
  skillRole: SkillRole;
  location: Location | null;
}

/** Request to create a new staffing plan entry */
export interface CreateStaffingPlanRequest {
  name: string;
  locationId?: string | null;
  dayOfWeek: DayOfWeek;
  skillRoleId: string;
  requiredCount: number;
  startTime: string;
  endTime: string;
  priority?: number;
  isActive?: boolean;
}

/** Request to update an existing staffing plan entry */
export interface UpdateStaffingPlanRequest {
  name?: string;
  locationId?: string | null;
  dayOfWeek?: DayOfWeek;
  skillRoleId?: string;
  requiredCount?: number;
  startTime?: string;
  endTime?: string;
  priority?: number;
  isActive?: boolean;
}

/** Response for listing staffing plans */
export interface ListStaffingPlansResponse {
  plans: StaffingPlanWithDetails[];
  total: number;
}

/** Filters for querying staffing plans */
export interface StaffingPlanFilters {
  locationId?: string;
  skillRoleId?: string;
  dayOfWeek?: DayOfWeek;
  isActive?: boolean;
}

/** Grouped staffing plan view by day */
export interface StaffingPlansByDay {
  dayOfWeek: DayOfWeek;
  plans: StaffingPlanWithDetails[];
  totalRequired: number;
}

/** Request to create multiple staffing plan entries at once */
export interface BulkCreateStaffingPlanRequest {
  entries: CreateStaffingPlanRequest[];
}

/** Response from bulk create operation */
export interface BulkCreateStaffingPlanResponse {
  created: StaffingPlanWithDetails[];
  errors: { index: number; message: string }[];
}
