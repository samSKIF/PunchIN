import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { differenceInMinutes } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AdminLayout } from "@/components/admin-layout";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import {
  StatsCards,
  ProfileHeader,
  PersonalInfoCard,
  EmploymentDetailsCard,
  SkillsSection,
  LocationsSection,
  TimeHistoryTab,
  AvailabilityTab,
  EditEmployeeDialog,
  type SafeEmployee,
  type TimeEntryWithLocation,
} from "@/components/employee";
import type { SkillRole, Location, UserLocation } from "@shared/schema";

export default function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  const isAdmin = user?.role === "tenant_admin";

  const { data: employee, isLoading: isLoadingEmployee } = useQuery<SafeEmployee>({
    queryKey: ["/api/employees", id],
    queryFn: async () => {
      const response = await fetch(`/api/employees/${id}`);
      if (!response.ok) throw new Error("Failed to fetch employee");
      return response.json();
    },
    enabled: !!id,
  });

  const { data: timeEntries, isLoading: isLoadingEntries } = useQuery<TimeEntryWithLocation[]>({
    queryKey: ["/api/employees", id, "time-entries"],
    queryFn: async () => {
      const response = await fetch(`/api/employees/${id}/time-entries?limit=100`);
      if (!response.ok) throw new Error("Failed to fetch time entries");
      return response.json();
    },
    enabled: !!id,
  });

  const { data: employeeSkillRoles } = useQuery<SkillRole[]>({
    queryKey: ["/api/employees", id, "skill-roles"],
    queryFn: async () => {
      const response = await fetch(`/api/employees/${id}/skill-roles`);
      if (!response.ok) throw new Error("Failed to fetch skill roles");
      const data = await response.json();
      return data.map((item: { skillRole: SkillRole }) => item.skillRole);
    },
    enabled: !!id,
  });

  const { data: skillRoles } = useQuery<SkillRole[]>({
    queryKey: ["/api/skill-roles"],
  });

  const { data: employeeLocations } = useQuery<Array<UserLocation & { location: Location }>>({
    queryKey: ["/api/employees", id, "locations"],
    enabled: !!id,
  });

  const { data: tenantSettings } = useQuery<{
    availabilityEditPermission: string;
    defaultWeeklyHoursLimit: number;
    currency: string;
  }>({
    queryKey: ["/api/tenant/settings"],
  });

  const isLoading = isLoadingEmployee || isLoadingEntries;

  const stats = {
    totalHoursThisWeek: 0,
    totalHoursThisMonth: 0,
    averageShiftLength: 0,
    totalShifts: 0,
  };

  if (timeEntries) {
    const now = new Date();
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - now.getDay());
    weekStart.setHours(0, 0, 0, 0);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    let totalMinutes = 0;
    let completedShifts = 0;

    timeEntries.forEach((entry) => {
      if (entry.clockOutTime) {
        const duration = differenceInMinutes(new Date(entry.clockOutTime), new Date(entry.clockInTime));
        totalMinutes += duration;
        completedShifts++;

        const entryDate = new Date(entry.clockInTime);
        if (entryDate >= weekStart) {
          stats.totalHoursThisWeek += duration / 60;
        }
        if (entryDate >= monthStart) {
          stats.totalHoursThisMonth += duration / 60;
        }
      }
    });

    stats.totalShifts = completedShifts;
    stats.averageShiftLength = completedShifts > 0 ? totalMinutes / completedShifts / 60 : 0;
  }

  if (isLoading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[50vh]">
          <LoadingSpinner />
        </div>
      </AdminLayout>
    );
  }

  if (!employee) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center h-[50vh]">
          <Card className="max-w-md">
            <CardHeader>
              <CardTitle>Employee Not Found</CardTitle>
              <CardDescription>
                The employee you're looking for doesn't exist or you don't have permission to view them.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button onClick={() => setLocation("/admin")} data-testid="button-back-to-dashboard">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Dashboard
              </Button>
            </CardContent>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle={employee.fullName}>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <ProfileHeader
          employee={employee}
          isAdmin={isAdmin}
          onEdit={() => setIsEditDialogOpen(true)}
        />

        <div className="mt-20">
          <StatsCards
            totalHoursThisWeek={stats.totalHoursThisWeek}
            totalHoursThisMonth={stats.totalHoursThisMonth}
            averageShiftLength={stats.averageShiftLength}
            totalShifts={stats.totalShifts}
          />

          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList>
              <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
              <TabsTrigger value="history" data-testid="tab-history">Time History</TabsTrigger>
              <TabsTrigger value="availability" data-testid="tab-availability">Availability</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <PersonalInfoCard employee={employee} />
                <EmploymentDetailsCard
                  employee={employee}
                  currency={tenantSettings?.currency}
                  defaultWeeklyHoursLimit={tenantSettings?.defaultWeeklyHoursLimit}
                />
              </div>
              <SkillsSection skillRoles={employeeSkillRoles} />
              <LocationsSection locations={employeeLocations?.map(ul => ul.location)} />
            </TabsContent>

            <TabsContent value="history">
              <TimeHistoryTab entries={timeEntries} />
            </TabsContent>

            <TabsContent value="availability">
              <AvailabilityTab
                employeeId={id!}
                user={user}
                tenantSettings={tenantSettings}
              />
            </TabsContent>
          </Tabs>
        </div>

        <EditEmployeeDialog
          employee={employee}
          isOpen={isEditDialogOpen}
          onClose={() => setIsEditDialogOpen(false)}
          skillRoles={skillRoles}
          employeeSkillRoles={employeeSkillRoles}
          tenantSettings={tenantSettings}
        />
      </div>
    </AdminLayout>
  );
}
