import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Award, AlertTriangle, TrendingUp } from "lucide-react";

interface CoverageStatsCardsProps {
  totalEmployees: number;
  totalSkillRoles: number;
  employeesWithNoSkills: number;
  averageSkillsPerEmployee: number;
  criticalSkillGaps: number;
}

export function CoverageStatsCards({
  totalEmployees,
  totalSkillRoles,
  employeesWithNoSkills,
  averageSkillsPerEmployee,
  criticalSkillGaps,
}: CoverageStatsCardsProps) {
  const stats = [
    {
      title: "Total Employees",
      value: totalEmployees,
      icon: Users,
      testId: "stat-total-employees",
    },
    {
      title: "Skill Roles",
      value: totalSkillRoles,
      icon: Award,
      testId: "stat-skill-roles",
    },
    {
      title: "Untrained Employees",
      value: employeesWithNoSkills,
      icon: AlertTriangle,
      variant: employeesWithNoSkills > 0 ? "warning" : "default",
      testId: "stat-untrained",
    },
    {
      title: "Critical Gaps",
      value: criticalSkillGaps,
      icon: AlertTriangle,
      variant: criticalSkillGaps > 0 ? "danger" : "default",
      testId: "stat-critical-gaps",
    },
    {
      title: "Avg Skills/Employee",
      value: averageSkillsPerEmployee,
      icon: TrendingUp,
      testId: "stat-avg-skills",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
      {stats.map((stat) => (
        <Card key={stat.title} data-testid={stat.testId}>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {stat.title}
            </CardTitle>
            <stat.icon
              className={`h-4 w-4 ${
                stat.variant === "danger"
                  ? "text-destructive"
                  : stat.variant === "warning"
                  ? "text-yellow-500"
                  : "text-muted-foreground"
              }`}
            />
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold ${
                stat.variant === "danger"
                  ? "text-destructive"
                  : stat.variant === "warning"
                  ? "text-yellow-600 dark:text-yellow-400"
                  : ""
              }`}
            >
              {stat.value}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
