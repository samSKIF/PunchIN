export type ReportType = "scheduled-hours" | "clock-ins" | "on-time" | "labor-skill" | "skills-spread";
export type DatePreset = "this-week" | "last-week" | "this-month" | "last-month" | "custom";

export interface DateRange {
  start: Date;
  end: Date;
}

export interface ReportData {
  scheduledHoursByDay: Record<string, number>;
  actualHoursByDay: Record<string, number>;
  scheduledClockInsByDay: Record<string, number>;
  actualClockInsByDay: Record<string, number>;
  onTimeStats: {
    total: number;
    onTime: number;
    early: number;
    late: number;
    onTimePercentage: number;
  };
  onTimeArrivals: Array<{
    userId: string;
    fullName: string;
    scheduledStart: string;
    actualStart: string;
    difference: number;
  }>;
  laborBySkill: Array<{
    skillName: string;
    color: string;
    scheduledHours: number;
    actualHours: number;
  }>;
  summary: {
    totalScheduledHours: number;
    totalActualHours: number;
    totalScheduledShifts: number;
    totalActualClockIns: number;
    totalEmployees: number;
  };
}

export interface ChartDataPoint {
  date: string;
  dayLabel: string;
  scheduledHours: number;
  actualHours: number;
  scheduledClockIns: number;
  actualClockIns: number;
}

export const reportTitles: Record<ReportType, string> = {
  "scheduled-hours": "Scheduled vs Actual Hours",
  "clock-ins": "Scheduled vs Actual Clock-Ins",
  "on-time": "On-Time Arrival",
  "labor-skill": "Labor By Skill",
  "skills-spread": "Skills Distribution",
};
