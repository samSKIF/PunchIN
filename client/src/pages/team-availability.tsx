import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { UserCog, Calendar, Clock, ChevronRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AdminLayout } from "@/components/admin-layout";
import { EmptyState } from "@/components/empty-state";
import { LoadingSpinner } from "@/components/loading-spinner";
import type { User, EmployeeAvailability } from "@shared/schema";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_KEYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

interface EmployeeWithAvailability extends User {
  availability?: EmployeeAvailability[];
}

export default function TeamAvailabilityPage() {
  const [, setLocation] = useLocation();

  const { data: employees = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/employees"],
  });

  const { data: allAvailability = [] } = useQuery<EmployeeAvailability[]>({
    queryKey: ["/api/employee-availability"],
  });

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getEmployeeAvailability = (employeeId: string) => {
    return allAvailability.filter(a => a.userId === employeeId);
  };

  const formatTimeRange = (start: string, end: string) => {
    return `${start.slice(0, 5)} - ${end.slice(0, 5)}`;
  };

  const getAvailabilitySummary = (employeeId: string) => {
    const avail = getEmployeeAvailability(employeeId);
    const availableDays = avail.filter(a => a.isAvailable).length;
    return {
      daysAvailable: availableDays,
      hasAvailability: avail.length > 0,
    };
  };

  if (isLoading) {
    return (
      <AdminLayout pageTitle="Team Availability">
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle="Team Availability">
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Availability Overview</h2>
            <p className="text-sm text-muted-foreground">
              View when each team member is available to work
            </p>
          </div>
        </div>

        {employees.length === 0 ? (
          <EmptyState
            icon={UserCog}
            title="No team members"
            description="Add team members to see their availability."
          />
        ) : (
          <div className="space-y-4">
            {employees.map((employee) => {
              const availability = getEmployeeAvailability(employee.id);
              const summary = getAvailabilitySummary(employee.id);

              return (
                <Card 
                  key={employee.id}
                  className="cursor-pointer hover-elevate"
                  onClick={() => setLocation(`/admin/employees/${employee.id}`)}
                  data-testid={`card-availability-${employee.id}`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={employee.profilePictureUrl || undefined} />
                          <AvatarFallback>{getInitials(employee.fullName)}</AvatarFallback>
                        </Avatar>
                        <div>
                          <CardTitle className="text-base">{employee.fullName}</CardTitle>
                          <CardDescription>{employee.jobTitle || "No job title"}</CardDescription>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {summary.hasAvailability ? (
                          <Badge variant="outline">
                            {summary.daysAvailable} days available
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Not set</Badge>
                        )}
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="pt-0">
                    {summary.hasAvailability ? (
                      <div className="grid grid-cols-7 gap-1">
                        {DAY_LABELS.map((day, index) => {
                          const dayKey = DAY_KEYS[index];
                          const dayAvail = availability.find(a => a.dayOfWeek === dayKey);
                          const isAvailable = dayAvail?.isAvailable;
                          
                          return (
                            <div
                              key={index}
                              className={`text-center p-2 rounded-md ${
                                isAvailable 
                                  ? "bg-primary/10 text-primary" 
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <div className="text-xs font-medium">{day}</div>
                              {isAvailable && dayAvail?.startTime && (
                                <div className="text-[10px] mt-0.5">
                                  {dayAvail.startTime.slice(0, 5)}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No availability configured. Click to set up.
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
