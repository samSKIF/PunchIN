import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { format, formatDistanceToNow, differenceInMinutes, differenceInHours } from "date-fns";
import { 
  ArrowLeft, Clock, MapPin, Building, Calendar, Mail, Phone, 
  User, Briefcase, DollarSign, Timer, Coffee, LogIn, LogOut,
  FileText, BadgeCheck, TrendingUp, Settings
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoadingSpinner } from "@/components/loading-spinner";
import { ActiveBadge } from "@/components/status-badge";
import { useAuth } from "@/lib/auth-context";
import type { User as UserType, TimeEntry, Location, Department } from "@shared/schema";

interface EmployeeWithDepartment extends Omit<UserType, 'passwordHash' | 'pinHash'> {
  department: Department | null;
}

interface TimeEntryWithLocation extends TimeEntry {
  location: Location | null;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function formatDuration(startTime: Date | string, endTime?: Date | string | null): string {
  const start = new Date(startTime);
  const end = endTime ? new Date(endTime) : new Date();
  const totalMinutes = differenceInMinutes(end, start);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function formatTimeDisplay(date: Date | string): string {
  return format(new Date(date), "h:mm a");
}

function formatDateDisplay(date: Date | string): string {
  return format(new Date(date), "MMM d, yyyy");
}

function getStatusColor(status: string): string {
  switch (status) {
    case "clocked_in":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
    case "on_break":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400";
    case "clocked_out":
      return "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-400";
    default:
      return "bg-gray-100 text-gray-800";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "clocked_in":
      return "Working";
    case "on_break":
      return "On Break";
    case "clocked_out":
      return "Completed";
    default:
      return status;
  }
}

export default function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { user, tenant, logout } = useAuth();

  const { data: employee, isLoading: isLoadingEmployee } = useQuery<EmployeeWithDepartment>({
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

  const isLoading = isLoadingEmployee || isLoadingEntries;

  // Calculate stats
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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Employee Not Found</CardTitle>
            <CardDescription>The employee you're looking for doesn't exist or you don't have permission to view them.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => setLocation("/admin")} data-testid="button-back-to-dashboard">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Dashboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background border-b">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">PunchPlex</span>
          </div>
          <nav className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setLocation("/admin")}
              data-testid="nav-dashboard"
            >
              Dashboard
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setLocation("/admin")}
              data-testid="nav-employees"
            >
              Employees
            </Button>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" data-testid="nav-settings">
                  <Settings className="h-5 w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setLocation("/admin/departments")} data-testid="nav-departments">
                  <Building className="h-4 w-4 mr-2" />
                  Departments
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLocation("/admin/locations")} data-testid="nav-locations">
                  <MapPin className="h-4 w-4 mr-2" />
                  Locations
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => { logout(); setLocation("/"); }} data-testid="button-logout">
                  <LogOut className="h-4 w-4 mr-2" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setLocation("/admin")}
            className="gap-1"
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Employees
          </Button>
        </div>
        
        <div className="relative mb-8">
          <div className="h-32 bg-gradient-to-r from-primary/20 via-primary/10 to-transparent rounded-xl" />
          
          <div className="absolute -bottom-16 left-8 flex items-end gap-6">
            <Avatar className="h-32 w-32 border-4 border-background shadow-xl">
              {employee.profilePictureUrl ? (
                <AvatarImage src={employee.profilePictureUrl} alt={employee.fullName} />
              ) : null}
              <AvatarFallback className="text-3xl bg-primary text-primary-foreground">
                {getInitials(employee.fullName)}
              </AvatarFallback>
            </Avatar>
            
            <div className="pb-2">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-3xl font-bold" data-testid="text-employee-name">
                  {employee.fullName}
                </h1>
                <ActiveBadge isActive={employee.isActive} />
                <Badge variant="outline" className="capitalize">
                  {employee.role.replace("_", " ")}
                </Badge>
              </div>
              <p className="text-muted-foreground mt-1">
                @{employee.username}
                {employee.jobTitle && ` • ${employee.jobTitle}`}
                {employee.department && ` • ${employee.department.name}`}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-20">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                    <Timer className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold" data-testid="stat-hours-week">
                      {stats.totalHoursThisWeek.toFixed(1)}h
                    </p>
                    <p className="text-xs text-muted-foreground">This Week</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                    <TrendingUp className="h-5 w-5 text-green-600 dark:text-green-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold" data-testid="stat-hours-month">
                      {stats.totalHoursThisMonth.toFixed(1)}h
                    </p>
                    <p className="text-xs text-muted-foreground">This Month</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
                    <Clock className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold" data-testid="stat-avg-shift">
                      {stats.averageShiftLength.toFixed(1)}h
                    </p>
                    <p className="text-xs text-muted-foreground">Avg Shift</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                    <Calendar className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold" data-testid="stat-total-shifts">
                      {stats.totalShifts}
                    </p>
                    <p className="text-xs text-muted-foreground">Total Shifts</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList>
              <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
              <TabsTrigger value="history" data-testid="tab-history">Time History</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <User className="h-5 w-5" />
                      Personal Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider">Full Name</p>
                        <p className="font-medium">{employee.fullName}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider">Username</p>
                        <p className="font-medium">@{employee.username}</p>
                      </div>
                    </div>
                    
                    {employee.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        <span>{employee.email}</span>
                      </div>
                    )}
                    
                    {employee.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        <span>{employee.phone}</span>
                      </div>
                    )}
                    
                    {employee.identityDocumentType && (
                      <div className="pt-2 border-t">
                        <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Identity Document</p>
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span>{employee.identityDocumentType.replace("_", " ")}</span>
                          {employee.identityDocumentNumber && (
                            <span className="text-muted-foreground">• {employee.identityDocumentNumber}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Briefcase className="h-5 w-5" />
                      Employment Details
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider">Job Title</p>
                        <p className="font-medium">{employee.jobTitle || "Not specified"}</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wider">Department</p>
                        <p className="font-medium">{employee.department?.name || "Not assigned"}</p>
                      </div>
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

                    {(employee.hourlyRate || employee.maxWeeklyHours) && (
                      <div className="pt-2 border-t grid grid-cols-2 gap-4">
                        {employee.hourlyRate && (
                          <div className="flex items-center gap-2">
                            <DollarSign className="h-4 w-4 text-muted-foreground" />
                            <span>${employee.hourlyRate.toFixed(2)}/hr</span>
                          </div>
                        )}
                        {employee.maxWeeklyHours && (
                          <div className="flex items-center gap-2">
                            <Clock className="h-4 w-4 text-muted-foreground" />
                            <span>{employee.maxWeeklyHours}h/week max</span>
                          </div>
                        )}
                      </div>
                    )}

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
              </div>
            </TabsContent>

            <TabsContent value="history">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    Time Entries
                  </CardTitle>
                  <CardDescription>
                    Complete history of clock in/out records
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {timeEntries && timeEntries.length > 0 ? (
                    <div className="space-y-4">
                      {timeEntries.map((entry, index) => {
                        const isNewDay = index === 0 || 
                          formatDateDisplay(entry.clockInTime) !== formatDateDisplay(timeEntries[index - 1].clockInTime);
                        
                        return (
                          <div key={entry.id}>
                            {isNewDay && (
                              <div className="flex items-center gap-2 mb-4 mt-6 first:mt-0">
                                <Calendar className="h-4 w-4 text-muted-foreground" />
                                <span className="text-sm font-medium text-muted-foreground">
                                  {formatDateDisplay(entry.clockInTime)}
                                </span>
                                <Separator className="flex-1" />
                              </div>
                            )}
                            
                            <div 
                              className="relative pl-8 pb-4 border-l-2 border-muted ml-2 last:border-l-0"
                              data-testid={`entry-${entry.id}`}
                            >
                              <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-background border-2 border-primary" />
                              
                              <div className="bg-muted/30 rounded-lg p-4">
                                <div className="flex items-start justify-between gap-4 flex-wrap">
                                  <div className="flex items-center gap-3">
                                    <Badge className={getStatusColor(entry.status)}>
                                      {getStatusLabel(entry.status)}
                                    </Badge>
                                    {entry.location && (
                                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                                        <MapPin className="h-3 w-3" />
                                        {entry.location.name}
                                      </div>
                                    )}
                                  </div>
                                  
                                  {entry.clockOutTime && (
                                    <div className="text-right">
                                      <p className="text-lg font-mono font-bold">
                                        {formatDuration(entry.clockInTime, entry.clockOutTime)}
                                      </p>
                                      <p className="text-xs text-muted-foreground">Duration</p>
                                    </div>
                                  )}
                                </div>
                                
                                <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                  <div className="flex items-center gap-2">
                                    <LogIn className="h-4 w-4 text-green-600" />
                                    <div>
                                      <p className="text-xs text-muted-foreground">Clock In</p>
                                      <p className="font-medium">{formatTimeDisplay(entry.clockInTime)}</p>
                                    </div>
                                  </div>
                                  
                                  {entry.clockOutTime ? (
                                    <div className="flex items-center gap-2">
                                      <LogOut className="h-4 w-4 text-red-600" />
                                      <div>
                                        <p className="text-xs text-muted-foreground">Clock Out</p>
                                        <p className="font-medium">{formatTimeDisplay(entry.clockOutTime)}</p>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2">
                                      <Timer className="h-4 w-4 text-primary animate-pulse" />
                                      <div>
                                        <p className="text-xs text-muted-foreground">In Progress</p>
                                        <p className="font-medium text-primary">{formatDuration(entry.clockInTime)}</p>
                                      </div>
                                    </div>
                                  )}
                                  
                                  {entry.breakStart && (
                                    <div className="flex items-center gap-2">
                                      <Coffee className="h-4 w-4 text-amber-600" />
                                      <div>
                                        <p className="text-xs text-muted-foreground">Break Start</p>
                                        <p className="font-medium">{formatTimeDisplay(entry.breakStart)}</p>
                                      </div>
                                    </div>
                                  )}
                                  
                                  {entry.breakEnd && (
                                    <div className="flex items-center gap-2">
                                      <Coffee className="h-4 w-4 text-green-600" />
                                      <div>
                                        <p className="text-xs text-muted-foreground">Break End</p>
                                        <p className="font-medium">{formatTimeDisplay(entry.breakEnd)}</p>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-muted-foreground">
                      <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No time entries recorded yet</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
