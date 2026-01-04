import type { User } from "@shared/schema";
import type { 
  SkillCoverageMetric, 
  EmployeeSkillGap, 
  TrainingRecommendation 
} from "@shared/api-types";

interface EmployeeWithSkillRoles {
  user: User;
  skillRoleIds: string[];
}

interface SkillRoleData {
  id: string;
  name: string;
  color: string | null;
  coverageTargetMode: string | null;
  coverageTargetValue: number | null;
}

/**
 * Finds best training candidates for a skill based on existing skill overlap
 */
export function findTrainingCandidates(
  skillId: string,
  employeesWithSkills: EmployeeWithSkillRoles[],
  maxCandidates: number = 3
): string[] {
  return employeesWithSkills
    .filter(e => !e.skillRoleIds.includes(skillId))
    .sort((a, b) => {
      if (a.skillRoleIds.length === 0 && b.skillRoleIds.length > 0) return 1;
      if (b.skillRoleIds.length === 0 && a.skillRoleIds.length > 0) return -1;
      return a.skillRoleIds.length - b.skillRoleIds.length;
    })
    .slice(0, maxCandidates)
    .map(e => e.user.fullName);
}

/** Risk level colors matching CSS variables */
const RISK_COLORS = {
  critical: "hsl(0 84% 48%)",
  at_risk: "hsl(25 95% 53%)",
  adequate: "hsl(142 71% 45%)",
  well_covered: "hsl(217 91% 45%)",
};

/**
 * Calculates the required employee count based on coverage target settings
 */
function getTargetCount(skill: SkillRoleData, totalEmployees: number): number {
  const mode = skill.coverageTargetMode || "percentage";
  const value = skill.coverageTargetValue ?? 20;
  return mode === "percentage" ? Math.ceil(totalEmployees * value / 100) : value;
}

/**
 * Calculates skill coverage metrics for each skill role using configurable thresholds
 */
export function calculateSkillCoverage(
  skillRoles: SkillRoleData[],
  employeesWithSkills: EmployeeWithSkillRoles[],
  totalEmployees: number
): SkillCoverageMetric[] {
  return skillRoles.map(skill => {
    const count = employeesWithSkills.filter(e => e.skillRoleIds.includes(skill.id)).length;
    const ratio = totalEmployees > 0 ? count / totalEmployees : 0;
    const targetCount = getTargetCount(skill, totalEmployees);
    
    let riskLevel: SkillCoverageMetric["riskLevel"] = "adequate";
    if (count === 0 || count < targetCount * 0.5) {
      riskLevel = "critical";
    } else if (count < targetCount) {
      riskLevel = "at_risk";
    } else if (count >= targetCount * 1.2) {
      riskLevel = "well_covered";
    }
    
    return {
      skillId: skill.id,
      skillName: skill.name,
      color: skill.color || "#6366f1",
      employeeCount: count,
      coverageRatio: ratio,
      riskLevel,
      riskColor: RISK_COLORS[riskLevel],
      targetCount,
    };
  });
}

/**
 * Generates training recommendations based on skill gaps
 */
export function generateTrainingRecommendations(
  skillCoverage: SkillCoverageMetric[],
  employeesWithSkills: EmployeeWithSkillRoles[],
  maxRecommendations: number = 5
): TrainingRecommendation[] {
  return skillCoverage
    .filter(s => s.riskLevel === "critical" || s.riskLevel === "at_risk")
    .sort((a, b) => a.employeeCount - b.employeeCount)
    .slice(0, maxRecommendations)
    .map(skill => ({
      skillId: skill.skillId,
      skillName: skill.skillName,
      color: skill.color,
      priority: skill.riskLevel === "critical" ? "high" as const : "medium" as const,
      reason: skill.employeeCount === 0 
        ? "No employees trained - critical gap" 
        : skill.employeeCount < skill.targetCount
        ? `Need ${skill.targetCount - skill.employeeCount} more to meet target of ${skill.targetCount}`
        : `Only ${skill.employeeCount} employees trained - needs redundancy`,
      currentCount: skill.employeeCount,
      suggestedTrainees: findTrainingCandidates(skill.skillId, employeesWithSkills, 3),
    }));
}

/**
 * Gets employee gaps (employees with no skills)
 */
export function getEmployeeGaps(employeesWithSkills: EmployeeWithSkillRoles[]): EmployeeSkillGap[] {
  return employeesWithSkills
    .filter(e => e.skillRoleIds.length === 0)
    .map(e => ({
      employeeId: e.user.id,
      employeeName: e.user.fullName,
      skillCount: 0,
      skillIds: [],
    }));
}
