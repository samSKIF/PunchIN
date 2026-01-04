import { Router, Request, Response } from "express";
import { storage } from "../storage";
import { requireRole } from "../auth";
import type { 
  SkillCoverageMetric, 
  EmployeeSkillGap, 
  TrainingRecommendation,
  SkillsDistributionResponse 
} from "@shared/api-types";

const router = Router();
const authAdminManager = requireRole("tenant_admin", "manager");

interface OnTimeArrival {
  userId: string;
  fullName: string;
  scheduledStart: Date;
  actualStart: Date;
  difference: number;
}

interface LaborBySkill {
  skillName: string;
  color: string;
  scheduledHours: number;
  actualHours: number;
}

router.get("/data", authAdminManager, async (req: Request, res: Response) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(400).json({ error: "Tenant not found" });

    const { startDate, endDate } = req.query;
    if (!startDate || !endDate) {
      return res.status(400).json({ error: "Start date and end date are required" });
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);
    end.setHours(23, 59, 59, 999);

    const [timeEntriesData, schedulesData, , employees] = await Promise.all([
      storage.getTimeEntriesForDateRange(tenantId, start, end),
      storage.getSchedulesForDateRange(tenantId, start, end),
      storage.getSkillRolesByTenant(tenantId),
      storage.getManagersAndEmployeesByTenant(tenantId),
    ]);

    const scheduledHoursByDay: Record<string, number> = {};
    const actualHoursByDay: Record<string, number> = {};
    const scheduledClockInsByDay: Record<string, number> = {};
    const actualClockInsByDay: Record<string, number> = {};
    const onTimeArrivals: OnTimeArrival[] = [];
    const laborBySkill: Record<string, LaborBySkill> = {};

    for (const schedule of schedulesData) {
      if (!schedule.isPublished) continue;

      const dayKey = schedule.startTime.toISOString().split("T")[0];
      const hoursScheduled = (schedule.endTime.getTime() - schedule.startTime.getTime()) / (1000 * 60 * 60);

      scheduledHoursByDay[dayKey] = (scheduledHoursByDay[dayKey] || 0) + hoursScheduled;
      scheduledClockInsByDay[dayKey] = (scheduledClockInsByDay[dayKey] || 0) + 1;

      if (schedule.skillRoleId && schedule.skillRole) {
        if (!laborBySkill[schedule.skillRoleId]) {
          laborBySkill[schedule.skillRoleId] = {
            skillName: schedule.skillRole.name,
            color: schedule.skillRole.color || "#6366f1",
            scheduledHours: 0,
            actualHours: 0,
          };
        }
        laborBySkill[schedule.skillRoleId].scheduledHours += hoursScheduled;
      }
    }

    for (const entry of timeEntriesData) {
      const dayKey = entry.clockInTime.toISOString().split("T")[0];
      actualClockInsByDay[dayKey] = (actualClockInsByDay[dayKey] || 0) + 1;

      if (entry.clockOutTime) {
        let hoursWorked = (entry.clockOutTime.getTime() - entry.clockInTime.getTime()) / (1000 * 60 * 60);
        if (entry.breakStart && entry.breakEnd) {
          const breakHours = (entry.breakEnd.getTime() - entry.breakStart.getTime()) / (1000 * 60 * 60);
          hoursWorked -= breakHours;
        }
        actualHoursByDay[dayKey] = (actualHoursByDay[dayKey] || 0) + Math.max(0, hoursWorked);
      }

      const matchingSchedule = schedulesData.find(
        (s) => s.userId === entry.userId && s.isPublished && s.startTime.toISOString().split("T")[0] === dayKey
      );

      if (matchingSchedule) {
        const difference = (entry.clockInTime.getTime() - matchingSchedule.startTime.getTime()) / (1000 * 60);
        onTimeArrivals.push({
          userId: entry.userId,
          fullName: entry.user.fullName,
          scheduledStart: matchingSchedule.startTime,
          actualStart: entry.clockInTime,
          difference: Math.round(difference),
        });

        if (matchingSchedule.skillRoleId && entry.clockOutTime) {
          let hoursWorked = (entry.clockOutTime.getTime() - entry.clockInTime.getTime()) / (1000 * 60 * 60);
          if (entry.breakStart && entry.breakEnd) {
            const breakHours = (entry.breakEnd.getTime() - entry.breakStart.getTime()) / (1000 * 60 * 60);
            hoursWorked -= breakHours;
          }
          if (laborBySkill[matchingSchedule.skillRoleId]) {
            laborBySkill[matchingSchedule.skillRoleId].actualHours += Math.max(0, hoursWorked);
          }
        }
      }
    }

    const totalArrivals = onTimeArrivals.length;
    const onTimeCount = onTimeArrivals.filter((a) => a.difference <= 5).length;
    const earlyCount = onTimeArrivals.filter((a) => a.difference < -5).length;
    const lateCount = onTimeArrivals.filter((a) => a.difference > 5).length;

    res.json({
      scheduledHoursByDay,
      actualHoursByDay,
      scheduledClockInsByDay,
      actualClockInsByDay,
      onTimeStats: {
        total: totalArrivals,
        onTime: onTimeCount,
        early: earlyCount,
        late: lateCount,
        onTimePercentage: totalArrivals > 0 ? Math.round((onTimeCount / totalArrivals) * 100) : 0,
      },
      onTimeArrivals: onTimeArrivals.slice(0, 50),
      laborBySkill: Object.values(laborBySkill),
      summary: {
        totalScheduledHours: Object.values(scheduledHoursByDay).reduce((a, b) => a + b, 0),
        totalActualHours: Object.values(actualHoursByDay).reduce((a, b) => a + b, 0),
        totalScheduledShifts: Object.values(scheduledClockInsByDay).reduce((a, b) => a + b, 0),
        totalActualClockIns: Object.values(actualClockInsByDay).reduce((a, b) => a + b, 0),
        totalEmployees: employees.length,
      },
    });
  } catch (error) {
    console.error("Error fetching report data:", error);
    res.status(500).json({ error: "Failed to fetch report data" });
  }
});

/**
 * Get skills distribution analytics for dashboard
 * @route GET /api/reports/skills-distribution
 */
router.get("/skills-distribution", authAdminManager, async (req: Request, res: Response) => {
  try {
    const tenantId = req.session.tenantId;
    if (!tenantId) return res.status(400).json({ error: "Tenant not found" });

    const [skillRoles, employeesWithSkills] = await Promise.all([
      storage.getSkillRolesByTenant(tenantId),
      storage.getEmployeesWithSkillRoles(tenantId),
    ]);

    const totalEmployees = employeesWithSkills.length;
    const totalSkillRoles = skillRoles.length;

    // Calculate skill coverage metrics
    const skillCoverage: SkillCoverageMetric[] = skillRoles.map(skill => {
      const count = employeesWithSkills.filter(e => e.skillRoleIds.includes(skill.id)).length;
      const ratio = totalEmployees > 0 ? count / totalEmployees : 0;
      let riskLevel: SkillCoverageMetric["riskLevel"] = "adequate";
      if (count === 0) riskLevel = "critical";
      else if (count === 1) riskLevel = "low";
      else if (ratio > 0.5) riskLevel = "high";
      return {
        skillId: skill.id,
        skillName: skill.name,
        color: skill.color || "#6366f1",
        employeeCount: count,
        coverageRatio: ratio,
        riskLevel,
      };
    });

    // Employees with no skills
    const employeesWithNoSkills = employeesWithSkills.filter(e => e.skillRoleIds.length === 0);
    const employeeGaps: EmployeeSkillGap[] = employeesWithNoSkills.map(e => ({
      employeeId: e.user.id,
      employeeName: e.user.fullName,
      skillCount: 0,
      skillIds: [],
    }));

    // Training recommendations based on gaps
    const trainingRecommendations: TrainingRecommendation[] = skillCoverage
      .filter(s => s.riskLevel === "critical" || s.riskLevel === "low")
      .sort((a, b) => a.employeeCount - b.employeeCount)
      .slice(0, 5)
      .map(skill => ({
        skillId: skill.skillId,
        skillName: skill.skillName,
        color: skill.color,
        priority: skill.riskLevel === "critical" ? "high" : "medium",
        reason: skill.employeeCount === 0 
          ? "No employees trained" 
          : `Only ${skill.employeeCount} employee(s) trained - single point of failure`,
        currentCount: skill.employeeCount,
        suggestedTrainees: employeesWithNoSkills.slice(0, 3).map(e => e.user.fullName),
      }));

    // Calculate summary
    const totalSkillAssignments = employeesWithSkills.reduce((sum, e) => sum + e.skillRoleIds.length, 0);
    const averageSkillsPerEmployee = totalEmployees > 0 ? totalSkillAssignments / totalEmployees : 0;
    const criticalSkillGaps = skillCoverage.filter(s => s.riskLevel === "critical").length;

    // Skill distribution for charts
    const skillDistribution = skillCoverage.map(s => ({
      name: s.skillName,
      value: s.employeeCount,
      color: s.color,
    }));

    const response: SkillsDistributionResponse = {
      summary: {
        totalEmployees,
        totalSkillRoles,
        employeesWithNoSkills: employeesWithNoSkills.length,
        averageSkillsPerEmployee: Math.round(averageSkillsPerEmployee * 10) / 10,
        criticalSkillGaps,
      },
      skillCoverage,
      employeeGaps,
      trainingRecommendations,
      skillDistribution,
    };

    res.json(response);
  } catch (error) {
    console.error("Error fetching skills distribution:", error);
    res.status(500).json({ error: "Failed to fetch skills distribution data" });
  }
});

export default router;
