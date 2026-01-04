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

/**
 * Calculates skill coverage metrics for each skill role
 */
export function calculateSkillCoverage(
  skillRoles: SkillRoleData[],
  employeesWithSkills: EmployeeWithSkillRoles[],
  totalEmployees: number
): SkillCoverageMetric[] {
  return skillRoles.map(skill => {
    const count = employeesWithSkills.filter(e => e.skillRoleIds.includes(skill.id)).length;
    const ratio = totalEmployees > 0 ? count / totalEmployees : 0;
    
    let riskLevel: SkillCoverageMetric["riskLevel"] = "adequate";
    if (count === 0) riskLevel = "critical";
    else if (count <= 2) riskLevel = "low";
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
    .filter(s => s.riskLevel === "critical" || s.riskLevel === "low")
    .sort((a, b) => a.employeeCount - b.employeeCount)
    .slice(0, maxRecommendations)
    .map(skill => ({
      skillId: skill.skillId,
      skillName: skill.skillName,
      color: skill.color,
      priority: skill.riskLevel === "critical" ? "high" as const : "medium" as const,
      reason: skill.employeeCount === 0 
        ? "No employees trained - critical gap" 
        : skill.employeeCount === 1
        ? "Single point of failure - needs backup"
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
