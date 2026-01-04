import { useQuery } from "@tanstack/react-query";
import { LoadingSpinner } from "@/components/loading-spinner";
import { AlertCircle } from "lucide-react";
import { CoverageStatsCards } from "./skills/CoverageStatsCards";
import { SkillCoverageTable } from "./skills/SkillCoverageTable";
import { TrainingRecommendationsCard } from "./skills/TrainingRecommendations";
import { EmployeeGapsList } from "./skills/EmployeeGapsList";
import type { SkillsDistributionResponse } from "@shared/api-types";

export function SkillsSpreadReport() {
  const { data, isLoading, error } = useQuery<SkillsDistributionResponse>({
    queryKey: ["/api/reports/skills-distribution"],
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="skills-dashboard-loading">
        <LoadingSpinner />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-muted-foreground" data-testid="skills-dashboard-error">
        <AlertCircle className="h-8 w-8 mb-2" />
        <p>Failed to load skills data</p>
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="skills-dashboard">
      <div>
        <h1 className="text-2xl font-bold">Skills Intelligence Dashboard</h1>
        <p className="text-muted-foreground">
          Analyze skill coverage, identify training needs, and address staffing gaps
        </p>
      </div>

      <CoverageStatsCards
        totalEmployees={data.summary.totalEmployees}
        totalSkillRoles={data.summary.totalSkillRoles}
        employeesWithNoSkills={data.summary.employeesWithNoSkills}
        averageSkillsPerEmployee={data.summary.averageSkillsPerEmployee}
        criticalSkillGaps={data.summary.criticalSkillGaps}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SkillCoverageTable
          skillCoverage={data.skillCoverage}
          totalEmployees={data.summary.totalEmployees}
        />
        <div className="space-y-6">
          <TrainingRecommendationsCard recommendations={data.trainingRecommendations} />
          <EmployeeGapsList employeeGaps={data.employeeGaps} />
        </div>
      </div>
    </div>
  );
}
