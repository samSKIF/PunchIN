import { Shield } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { LoadingSpinner } from "@/components/loading-spinner";
import { SaveButton } from "./SaveButton";
import { permissionLabels, permissionDescriptions, SettingsSectionProps } from "./types";

interface AvailabilityPermissionsSectionProps extends SettingsSectionProps {
  currentPermission: string;
  onPermissionChange: (value: string) => void;
}

export function AvailabilityPermissionsSection({
  isLoading,
  hasChanges,
  isPending,
  onSave,
  currentPermission,
  onPermissionChange,
}: AvailabilityPermissionsSectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="h-5 w-5" />
          Availability Permissions
        </CardTitle>
        <CardDescription>
          Control who can edit employee work availability schedules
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
              <Label>Who can edit employee availability?</Label>
              <Select value={currentPermission} onValueChange={onPermissionChange}>
                <SelectTrigger data-testid="select-permission">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin_only" data-testid="option-admin-only">
                    {permissionLabels.admin_only}
                  </SelectItem>
                  <SelectItem value="admin_manager" data-testid="option-admin-manager">
                    {permissionLabels.admin_manager}
                  </SelectItem>
                  <SelectItem value="admin_manager_employee" data-testid="option-admin-manager-employee">
                    {permissionLabels.admin_manager_employee}
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                {permissionDescriptions[currentPermission as keyof typeof permissionDescriptions]}
              </p>
            </div>
            <SaveButton
              hasChanges={hasChanges}
              isPending={isPending}
              onSave={onSave}
              testId="button-save-settings"
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
