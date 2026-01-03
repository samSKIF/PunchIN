import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Settings as SettingsIcon, Users, Shield, Save, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin-layout";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface TenantSettings {
  availabilityEditPermission: "admin_only" | "admin_manager" | "admin_manager_employee";
  defaultWeeklyHoursLimit: number;
}

const permissionLabels = {
  admin_only: "Admin Only",
  admin_manager: "Admin & Managers",
  admin_manager_employee: "Admin, Managers & Employees",
};

const permissionDescriptions = {
  admin_only: "Only tenant administrators can edit employee availability",
  admin_manager: "Administrators and managers can edit employee availability",
  admin_manager_employee: "Administrators, managers, and employees themselves can edit availability",
};

export default function SettingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedPermission, setSelectedPermission] = useState<string | null>(null);
  const [weeklyHoursLimit, setWeeklyHoursLimit] = useState<number | null>(null);

  const isAdmin = user?.role === "tenant_admin";

  const { data: settings, isLoading } = useQuery<TenantSettings>({
    queryKey: ["/api/tenant/settings"],
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<TenantSettings>) => {
      const response = await apiRequest("PATCH", "/api/tenant/settings", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tenant/settings"] });
      toast({
        title: "Settings saved",
        description: "Your tenant settings have been updated.",
      });
      setSelectedPermission(null);
      setWeeklyHoursLimit(null);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  const currentPermission = selectedPermission ?? settings?.availabilityEditPermission ?? "admin_only";
  const currentWeeklyLimit = weeklyHoursLimit ?? settings?.defaultWeeklyHoursLimit ?? 40;
  const permissionChanged = selectedPermission !== null && selectedPermission !== settings?.availabilityEditPermission;
  const hoursChanged = weeklyHoursLimit !== null && weeklyHoursLimit !== settings?.defaultWeeklyHoursLimit;
  const hasChanges = permissionChanged || hoursChanged;

  const handleSave = () => {
    if (hasChanges) {
      const updates: Partial<TenantSettings> = {};
      if (permissionChanged) {
        updates.availabilityEditPermission = selectedPermission as TenantSettings["availabilityEditPermission"];
      }
      if (hoursChanged && weeklyHoursLimit !== null) {
        updates.defaultWeeklyHoursLimit = weeklyHoursLimit;
      }
      updateSettingsMutation.mutate(updates);
    }
  };

  if (!isAdmin) {
    return (
      <AdminLayout pageTitle="Settings">
        <div className="max-w-4xl mx-auto px-4 py-6">
          <Card>
            <CardContent className="pt-6">
              <p className="text-muted-foreground">Only administrators can access settings.</p>
            </CardContent>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle="Settings">
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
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
                  <Select
                    value={currentPermission}
                    onValueChange={setSelectedPermission}
                  >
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

                <div className="flex justify-end pt-4">
                  <Button
                    onClick={handleSave}
                    disabled={!hasChanges || updateSettingsMutation.isPending}
                    data-testid="button-save-settings"
                  >
                    {updateSettingsMutation.isPending ? (
                      <LoadingSpinner className="h-4 w-4 mr-2" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    Save Changes
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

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
                      onChange={(e) => setWeeklyHoursLimit(parseFloat(e.target.value) || 40)}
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

                <div className="flex justify-end pt-4">
                  <Button
                    onClick={handleSave}
                    disabled={!hasChanges || updateSettingsMutation.isPending}
                    data-testid="button-save-hours-settings"
                  >
                    {updateSettingsMutation.isPending ? (
                      <LoadingSpinner className="h-4 w-4 mr-2" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    Save Changes
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>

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
      </div>
    </AdminLayout>
  );
}
