import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Plus, Building } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AdminLayout } from "@/components/admin-layout";
import { useAuth } from "@/lib/auth-context";
import {
  DashboardStats,
  ActiveTimeEntriesList,
  EmployeeTable,
  EditEmployeeDialog,
  CreateEmployeeDialog,
} from "@/components/employee";
import type { User, TimeEntry, Location, SkillRole } from "@shared/schema";

interface ActiveTimeEntry extends TimeEntry {
  user: User;
  location: Location | null;
}

export default function TenantAdminDashboard() {
  const [, setLocation] = useLocation();
  const { user, tenant } = useAuth();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<User | null>(null);

  const isAdmin = user?.role === "tenant_admin";

  const { data: employees, isLoading } = useQuery<User[]>({
    queryKey: ["/api/employees"],
  });

  const { data: locations } = useQuery<Location[]>({
    queryKey: ["/api/locations"],
  });

  const { data: activeTimeEntries } = useQuery<ActiveTimeEntry[]>({
    queryKey: ["/api/time-entries/active"],
    refetchInterval: 30000,
  });

  const { data: skillRoles } = useQuery<SkillRole[]>({
    queryKey: ["/api/skill-roles"],
  });

  const { data: employeeSkillRoles } = useQuery<SkillRole[]>({
    queryKey: ["/api/employees", selectedEmployee?.id, "skill-roles"],
    enabled: !!selectedEmployee?.id && isEditDialogOpen,
  });

  const handleEditEmployee = (employee: User) => {
    setSelectedEmployee(employee);
    setIsEditDialogOpen(true);
  };

  const handleCloseEditDialog = () => {
    setIsEditDialogOpen(false);
    setSelectedEmployee(null);
  };

  const handleViewEmployee = (userId: string) => {
    setLocation(`/team/${userId}`);
  };

  const locationStats = locations?.map(loc => ({
    ...loc,
    clockedInCount: activeTimeEntries?.filter(e => e.locationId === loc.id).length || 0,
  })) || [];

  return (
    <AdminLayout
      title={tenant?.companyName || "Dashboard"}
      subtitle="Manage your team and time tracking"
      actions={
        isAdmin && (
          <Button onClick={() => setIsCreateDialogOpen(true)} data-testid="button-add-employee">
            <Plus className="h-4 w-4 mr-2" />
            Add Employee
          </Button>
        )
      }
    >
      <div className="space-y-6">
        <DashboardStats
          employees={employees}
          activeTimeEntries={activeTimeEntries}
          locations={locations}
        />

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            <ActiveTimeEntriesList
              entries={activeTimeEntries}
              onEmployeeClick={handleViewEmployee}
            />

            <EmployeeTable
              employees={employees}
              isLoading={isLoading}
              onViewEmployee={handleViewEmployee}
              onEditEmployee={handleEditEmployee}
              isAdmin={isAdmin}
            />
          </div>

          <Card className="h-fit">
            <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Building className="h-5 w-5" />
                Locations
              </CardTitle>
              <Badge variant="outline" className="text-blue-600 border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-800">
                {locations?.length || 0}
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              {locationStats.length > 0 ? (
                <div className="divide-y">
                  {locationStats.map((loc) => (
                    <div
                      key={loc.id}
                      className="flex items-center gap-3 px-6 py-3"
                      data-testid={`row-location-${loc.id}`}
                    >
                      <div className="p-2 rounded-lg bg-blue-50 dark:bg-blue-900/20">
                        <Building className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{loc.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {loc.clockedInCount} currently working
                        </p>
                      </div>
                      <Badge variant="secondary" className="ml-2">
                        {loc.clockedInCount}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-6 py-8 text-center text-sm text-muted-foreground">
                  No locations configured
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <CreateEmployeeDialog
          isOpen={isCreateDialogOpen}
          onClose={() => setIsCreateDialogOpen(false)}
          skillRoles={skillRoles}
        />

        {selectedEmployee && (
          <EditEmployeeDialog
            employee={selectedEmployee}
            isOpen={isEditDialogOpen}
            onClose={handleCloseEditDialog}
            skillRoles={skillRoles}
            employeeSkillRoles={employeeSkillRoles}
          />
        )}
      </div>
    </AdminLayout>
  );
}
