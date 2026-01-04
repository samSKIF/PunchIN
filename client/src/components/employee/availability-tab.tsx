import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CalendarClock, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { WeeklyScheduleEditor, getDefaultSchedule } from "@/components/weekly-schedule-editor";
import type { DaySchedule } from "./employee-types";
import type { EmployeeAvailability, User } from "@shared/schema";

interface AvailabilityTabProps {
  employeeId: string;
  user: User | null;
  tenantSettings?: { availabilityEditPermission?: string };
}

export function AvailabilityTab({ employeeId, user, tenantSettings }: AvailabilityTabProps) {
  const { toast } = useToast();
  const [availability, setAvailability] = useState<DaySchedule[]>([]);
  const [availabilityDirty, setAvailabilityDirty] = useState(false);

  const { data: employeeAvailabilityData } = useQuery<EmployeeAvailability[]>({
    queryKey: ["/api/employees", employeeId, "availability"],
    queryFn: async () => {
      const response = await fetch(`/api/employees/${employeeId}/availability`, {
        credentials: "include",
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!employeeId,
  });

  useEffect(() => {
    if (employeeAvailabilityData && employeeAvailabilityData.length > 0) {
      const mapped: DaySchedule[] = employeeAvailabilityData.map((a) => ({
        dayOfWeek: a.dayOfWeek,
        isAvailable: a.isAvailable,
        startTime: a.startTime,
        endTime: a.endTime,
      }));
      setAvailability(mapped);
    } else {
      const defaultAvail = getDefaultSchedule().map(d => ({
        dayOfWeek: d.dayOfWeek,
        isAvailable: d.isOpen,
        startTime: d.openTime,
        endTime: d.closeTime,
      }));
      setAvailability(defaultAvail);
    }
    setAvailabilityDirty(false);
  }, [employeeAvailabilityData]);

  const saveAvailabilityMutation = useMutation({
    mutationFn: async (data: DaySchedule[]) => {
      const response = await apiRequest("PUT", `/api/employees/${employeeId}/availability`, {
        availability: data.map(a => ({
          dayOfWeek: a.dayOfWeek,
          isAvailable: a.isAvailable,
          startTime: a.startTime,
          endTime: a.endTime,
        }))
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees", employeeId, "availability"] });
      toast({ title: "Availability saved", description: "The employee's availability has been updated." });
      setAvailabilityDirty(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to save availability.", variant: "destructive" });
    },
  });

  const handleAvailabilityChange = (newSchedule: { dayOfWeek: string; isOpen?: boolean; isAvailable?: boolean; openTime?: string | null; startTime?: string | null; closeTime?: string | null; endTime?: string | null }[]) => {
    const mapped: DaySchedule[] = newSchedule.map(d => ({
      dayOfWeek: d.dayOfWeek as DaySchedule["dayOfWeek"],
      isAvailable: d.isOpen ?? d.isAvailable ?? true,
      startTime: d.openTime ?? d.startTime ?? "09:00",
      endTime: d.closeTime ?? d.endTime ?? "17:00",
    }));
    setAvailability(mapped);
    setAvailabilityDirty(true);
  };

  const canEditAvailability =
    user?.role === "tenant_admin" ||
    (tenantSettings?.availabilityEditPermission === "admin_manager" && user?.role === "manager") ||
    (tenantSettings?.availabilityEditPermission === "admin_manager_employee" && (user?.role === "manager" || user?.id === employeeId));

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5" />
            Weekly Availability
          </CardTitle>
          <CardDescription>
            {canEditAvailability
              ? "Configure the days and hours this employee is available to work"
              : "View the days and hours this employee is available to work"}
          </CardDescription>
        </div>
        {canEditAvailability && availabilityDirty && (
          <Button
            onClick={() => saveAvailabilityMutation.mutate(availability)}
            disabled={saveAvailabilityMutation.isPending}
            data-testid="button-save-availability"
          >
            {saveAvailabilityMutation.isPending ? (
              <LoadingSpinner className="h-4 w-4 mr-2" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Save Changes
          </Button>
        )}
      </CardHeader>
      <CardContent>
        <WeeklyScheduleEditor
          schedule={availability.map(a => ({
            dayOfWeek: a.dayOfWeek,
            isOpen: a.isAvailable,
            openTime: a.startTime,
            closeTime: a.endTime,
          }))}
          onChange={handleAvailabilityChange}
          disabled={!canEditAvailability}
          openLabel="Available"
          closedLabel="Off"
          startTimeLabel="From"
          endTimeLabel="To"
        />
        {!canEditAvailability && (
          <p className="text-sm text-muted-foreground mt-4">
            Contact your manager or administrator to change your availability.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
