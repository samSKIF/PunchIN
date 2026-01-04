import { Clock } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { LoadingSpinner } from "@/components/loading-spinner";
import { SaveButton } from "./SaveButton";
import { SettingsSectionProps } from "./types";

interface WeeklyHoursSectionProps extends SettingsSectionProps {
  currentWeeklyLimit: number;
  onWeeklyLimitChange: (value: number) => void;
}

export function WeeklyHoursSection({
  isLoading,
  hasChanges,
  isPending,
  onSave,
  currentWeeklyLimit,
  onWeeklyLimitChange,
}: WeeklyHoursSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Weekly Hours Limit
        </CardTitle>
        <CardDescription>
          Set the default maximum weekly hours for all employees. Individual employees can have custom limits.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex justify-center py-8">
            <LoadingSpinner />
          </div>
        ) : (
          <>
            <div className="space-y-2">
              <Label htmlFor="weeklyHoursLimit">Default weekly hours limit</Label>
              <div className="flex items-center gap-4">
                <Input
                  id="weeklyHoursLimit"
                  type="number"
                  min={1}
                  max={168}
                  step={0.5}
                  value={currentWeeklyLimit}
                  onChange={(e) => onWeeklyLimitChange(parseFloat(e.target.value) || 40)}
                  className="w-32"
                  data-testid="input-weekly-hours-limit"
                />
                <span className="text-sm text-muted-foreground">hours per week</span>
              </div>
              <p className="text-sm text-muted-foreground">
                This is the company-wide default. Employees using the company default will have this limit applied.
                You can set custom limits for individual employees in their profile.
              </p>
            </div>
            <SaveButton
              hasChanges={hasChanges}
              isPending={isPending}
              onSave={onSave}
              testId="button-save-hours-settings"
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
