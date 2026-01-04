import { Users } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function PermissionExplanationCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Permission Levels Explained
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="p-3 rounded-md bg-muted/50">
            <p className="font-medium">Admin Only</p>
            <p className="text-sm text-muted-foreground mt-1">
              Most restrictive. Only tenant administrators can modify when employees are available to work.
              Employees and managers can only view availability.
            </p>
          </div>
          <div className="p-3 rounded-md bg-muted/50">
            <p className="font-medium">Admin & Managers</p>
            <p className="text-sm text-muted-foreground mt-1">
              Moderately flexible. Managers can update availability for employees they supervise 
              (based on department or view scope). Employees can only view their own availability.
            </p>
          </div>
          <div className="p-3 rounded-md bg-muted/50">
            <p className="font-medium">Admin, Managers & Employees</p>
            <p className="text-sm text-muted-foreground mt-1">
              Most flexible. Employees can update their own availability directly. 
              Useful when employees have varying schedules and need to self-manage.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
