import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { UserX, AlertTriangle } from "lucide-react";
import type { EmployeeSkillGap } from "@shared/api-types";

interface EmployeeGapsListProps {
  employeeGaps: EmployeeSkillGap[];
}

export function EmployeeGapsList({ employeeGaps }: EmployeeGapsListProps) {
  if (employeeGaps.length === 0) {
    return (
      <Card data-testid="employee-gaps-list">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <UserX className="h-5 w-5" />
            Employees Without Skills
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <AlertTriangle className="h-8 w-8 mb-2" />
            <p>All employees have at least one skill assigned</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="employee-gaps-list">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <UserX className="h-5 w-5" />
          Employees Without Skills
        </CardTitle>
        <Badge variant="destructive">{employeeGaps.length}</Badge>
      </CardHeader>
      <CardContent>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {employeeGaps.map((emp) => (
            <div
              key={emp.employeeId}
              className="flex items-center justify-between p-2 rounded-md bg-muted/50"
              data-testid={`gap-employee-${emp.employeeId}`}
            >
              <span>{emp.employeeName}</span>
              <Badge variant="outline">No skills</Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
