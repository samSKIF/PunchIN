import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import type { SkillCoverageMetric } from "@shared/api-types";

interface SkillCoverageTableProps {
  skillCoverage: SkillCoverageMetric[];
  totalEmployees: number;
}

function getRiskBadgeVariant(riskLevel: SkillCoverageMetric["riskLevel"]) {
  switch (riskLevel) {
    case "critical":
      return "destructive";
    case "low":
      return "outline";
    case "adequate":
      return "secondary";
    case "high":
      return "default";
    default:
      return "secondary";
  }
}

function getRiskLabel(riskLevel: SkillCoverageMetric["riskLevel"]) {
  switch (riskLevel) {
    case "critical":
      return "No Coverage";
    case "low":
      return "At Risk";
    case "adequate":
      return "Adequate";
    case "high":
      return "Well Covered";
    default:
      return riskLevel;
  }
}

export function SkillCoverageTable({ skillCoverage, totalEmployees }: SkillCoverageTableProps) {
  const sortedSkills = [...skillCoverage].sort((a, b) => a.employeeCount - b.employeeCount);

  return (
    <Card data-testid="skill-coverage-table">
      <CardHeader>
        <CardTitle className="text-lg">Skill Coverage Analysis</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {sortedSkills.map((skill) => (
            <div
              key={skill.skillId}
              className="flex items-center gap-4"
              data-testid={`skill-row-${skill.skillId}`}
            >
              <div
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: skill.color }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-medium truncate">{skill.skillName}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm text-muted-foreground">
                      {skill.employeeCount} / {totalEmployees}
                    </span>
                    <Badge variant={getRiskBadgeVariant(skill.riskLevel)}>
                      {getRiskLabel(skill.riskLevel)}
                    </Badge>
                  </div>
                </div>
                <Progress
                  value={skill.coverageRatio * 100}
                  className="h-2"
                />
              </div>
            </div>
          ))}
          {skillCoverage.length === 0 && (
            <p className="text-muted-foreground text-center py-4">
              No skill roles defined yet
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
