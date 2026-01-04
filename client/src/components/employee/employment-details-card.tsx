/**
 * Employment Details Card Component
 * @module components/employee/employment-details-card
 */
import { Briefcase, Clock, Banknote } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDateDisplay } from "./employee-utils";
import type { SafeEmployee } from "./employee-types";

interface EmploymentDetailsCardProps {
  employee: SafeEmployee;
  currency?: string;
  defaultWeeklyHoursLimit?: number;
}

export function EmploymentDetailsCard({ 
  employee, 
  currency = "USD",
  defaultWeeklyHoursLimit = 40 
}: EmploymentDetailsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Briefcase className="h-5 w-5" />
          Employment Details
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="text-xs text-muted-foreground uppercase tracking-wider">Job Title</p>
          <p className="font-medium">{employee.jobTitle || "Not specified"}</p>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Role</p>
            <p className="font-medium capitalize">{employee.role.replace("_", " ")}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Hiring Date</p>
            <p className="font-medium">
              {employee.hiringDate ? formatDateDisplay(employee.hiringDate) : "Not specified"}
            </p>
          </div>
        </div>

        <div className="pt-2 border-t grid grid-cols-2 gap-4">
          {employee.hourlyRate && (
            <div className="flex items-center gap-2">
              <Banknote className="h-4 w-4 text-muted-foreground" />
              <span>{currency} {employee.hourlyRate.toFixed(2)}/hr</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span>
              {employee.useCompanyWeeklyLimit 
                ? `${defaultWeeklyHoursLimit}h/week (company default)`
                : `${employee.maxWeeklyHours || 40}h/week (custom)`}
            </span>
          </div>
        </div>

        <div className="pt-2 border-t flex flex-wrap gap-2">
          {employee.overtimeAllowed && (
            <Badge variant="secondary">Overtime Allowed</Badge>
          )}
          {employee.canEditOwnTimesheets && (
            <Badge variant="secondary">Can Edit Timesheets</Badge>
          )}
          {employee.canManageSchedules && (
            <Badge variant="secondary">Schedule Manager</Badge>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
