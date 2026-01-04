import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  TenantSettings,
  AvailabilityPermissionsSection,
  CurrencySection,
  WeeklyHoursSection,
  PermissionExplanationCard,
} from "@/components/settings";

export default function SettingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedPermission, setSelectedPermission] = useState<string | null>(null);
  const [weeklyHoursLimit, setWeeklyHoursLimit] = useState<number | null>(null);
  const [selectedCurrency, setSelectedCurrency] = useState<string | null>(null);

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
      setSelectedCurrency(null);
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
  const currentCurrency = selectedCurrency ?? settings?.currency ?? "USD";
  
  const permissionChanged = selectedPermission !== null && selectedPermission !== settings?.availabilityEditPermission;
  const hoursChanged = weeklyHoursLimit !== null && weeklyHoursLimit !== settings?.defaultWeeklyHoursLimit;
  const currencyChanged = selectedCurrency !== null && selectedCurrency !== settings?.currency;
  const hasChanges = permissionChanged || hoursChanged || currencyChanged;

  const handleSave = () => {
    if (hasChanges) {
      const updates: Partial<TenantSettings> = {};
      if (permissionChanged) {
        updates.availabilityEditPermission = selectedPermission as TenantSettings["availabilityEditPermission"];
      }
      if (hoursChanged && weeklyHoursLimit !== null) {
        updates.defaultWeeklyHoursLimit = weeklyHoursLimit;
      }
      if (currencyChanged && selectedCurrency !== null) {
        updates.currency = selectedCurrency;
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

  const sectionProps = {
    isLoading,
    hasChanges,
    isPending: updateSettingsMutation.isPending,
    onSave: handleSave,
  };

  return (
    <AdminLayout pageTitle="Settings">
      <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <AvailabilityPermissionsSection
          {...sectionProps}
          currentPermission={currentPermission}
          onPermissionChange={setSelectedPermission}
        />
        <CurrencySection
          {...sectionProps}
          currentCurrency={currentCurrency}
          onCurrencyChange={setSelectedCurrency}
        />
        <WeeklyHoursSection
          {...sectionProps}
          currentWeeklyLimit={currentWeeklyLimit}
          onWeeklyLimitChange={setWeeklyHoursLimit}
        />
        <PermissionExplanationCard />
      </div>
    </AdminLayout>
  );
}
