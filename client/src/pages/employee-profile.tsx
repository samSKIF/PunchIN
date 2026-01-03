import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format, formatDistanceToNow, differenceInMinutes, differenceInHours } from "date-fns";
import { 
  ArrowLeft, Clock, MapPin, Building, Calendar, Mail, Phone, 
  User, Briefcase, DollarSign, Timer, Coffee, LogIn, LogOut,
  FileText, BadgeCheck, TrendingUp, Settings, Pencil, Upload, RefreshCw, Copy, Check, Tag, CalendarClock, Save, Banknote
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ThemeToggle } from "@/components/theme-toggle";
import { AdminLayout } from "@/components/admin-layout";
import { LoadingSpinner } from "@/components/loading-spinner";
import { ActiveBadge } from "@/components/status-badge";
import { useAuth } from "@/lib/auth-context";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { WeeklyScheduleEditor, getDefaultSchedule } from "@/components/weekly-schedule-editor";
import type { User as UserType, TimeEntry, Location, SkillRole, EmployeeAvailability, DayOfWeek } from "@shared/schema";

interface DaySchedule {
  dayOfWeek: DayOfWeek;
  isAvailable: boolean;
  startTime: string | null;
  endTime: string | null;
}

const editEmployeeSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.enum(["employee", "manager"]),
  jobTitle: z.string().optional(),
  hiringDate: z.string().optional(),
  profilePictureUrl: z.string().optional(),
  identityDocumentType: z.enum(["PASSPORT", "NATIONAL_ID", "OTHER"]).optional(),
  identityDocumentNumber: z.string().optional(),
  identityDocumentUrl: z.string().optional(),
  managerViewScope: z.enum(["OWN_TEAM", "ALL_EMPLOYEES"]).optional(),
  useCompanyWeeklyLimit: z.boolean().optional(),
  maxWeeklyHours: z.coerce.number().min(1).max(168).optional(),
  hourlyRate: z.coerce.number().min(0).optional().nullable(),
}).refine((data) => {
  if (data.role === "manager" && (!data.email || data.email === "")) {
    return false;
  }
  return true;
}, {
  message: "Email is required for Manager role",
  path: ["email"],
});

type EditEmployeeForm = z.infer<typeof editEmployeeSchema>;

type SafeEmployee = Omit<UserType, 'passwordHash' | 'pinHash'>;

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
  const { toast } = useToast();
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [regeneratedPin, setRegeneratedPin] = useState<string | null>(null);
  const [copiedCredential, setCopiedCredential] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, string>>({});
  const [editFormTab, setEditFormTab] = useState<string>("role");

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
      // Map nested skillRole to flat structure
      return data.map((item: any) => item.skillRole);
    },
    enabled: !!id,
  });

  const { data: skillRoles } = useQuery<SkillRole[]>({
    queryKey: ["/api/skill-roles"],
  });

  const { data: tenantSettings } = useQuery<{ availabilityEditPermission: string; defaultWeeklyHoursLimit: number; currency: string }>({
    queryKey: ["/api/tenant/settings"],
  });

  const { data: employeeAvailabilityData } = useQuery<EmployeeAvailability[]>({
    queryKey: ["/api/employees", id, "availability"],
    queryFn: async () => {
      const response = await fetch(`/api/employees/${id}/availability`, {
        credentials: "include",
      });
      if (!response.ok) return [];
      return response.json();
    },
    enabled: !!id,
  });

  const [availability, setAvailability] = useState<DaySchedule[]>([]);
  const [availabilityDirty, setAvailabilityDirty] = useState(false);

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
      const response = await apiRequest("PUT", `/api/employees/${id}/availability`, { 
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
      queryClient.invalidateQueries({ queryKey: ["/api/employees", id, "availability"] });
      toast({
        title: "Availability saved",
        description: "The employee's availability has been updated.",
      });
      setAvailabilityDirty(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save availability.",
        variant: "destructive",
      });
    },
  });

  const handleAvailabilityChange = (newSchedule: any[]) => {
    const mapped: DaySchedule[] = newSchedule.map(d => ({
      dayOfWeek: d.dayOfWeek,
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
    (tenantSettings?.availabilityEditPermission === "admin_manager_employee" && (user?.role === "manager" || user?.id === id));

  const [selectedEmployeeSkillRoles, setSelectedEmployeeSkillRoles] = useState<string[]>([]);

  const editForm = useForm<EditEmployeeForm>({
    resolver: zodResolver(editEmployeeSchema),
    defaultValues: {
      fullName: "",
      username: "",
      email: "",
      phone: "",
      role: "employee",
      jobTitle: "",
      hiringDate: "",
      profilePictureUrl: "",
      identityDocumentType: undefined,
      identityDocumentNumber: "",
      identityDocumentUrl: "",
      managerViewScope: "OWN_TEAM",
      useCompanyWeeklyLimit: true,
      maxWeeklyHours: 40,
      hourlyRate: null,
    },
  });

  const watchedEditRole = useWatch({ control: editForm.control, name: "role" });
  const watchedUseCompanyWeeklyLimit = useWatch({ control: editForm.control, name: "useCompanyWeeklyLimit" });

  useEffect(() => {
    if (employee && isEditDialogOpen) {
      editForm.reset({
        fullName: employee.fullName,
        username: employee.username,
        email: employee.email || "",
        phone: employee.phone || "",
        role: employee.role as "employee" | "manager",
        jobTitle: employee.jobTitle || "",
        hiringDate: employee.hiringDate ? new Date(employee.hiringDate).toISOString().split("T")[0] : "",
        profilePictureUrl: employee.profilePictureUrl || "",
        identityDocumentType: (employee.identityDocumentType || undefined) as "PASSPORT" | "NATIONAL_ID" | "OTHER" | undefined,
        identityDocumentNumber: employee.identityDocumentNumber || "",
        identityDocumentUrl: employee.identityDocumentUrl || "",
        managerViewScope: (employee.managerViewScope || "OWN_TEAM") as "OWN_TEAM" | "ALL_EMPLOYEES",
        useCompanyWeeklyLimit: employee.useCompanyWeeklyLimit ?? true,
        maxWeeklyHours: employee.maxWeeklyHours || 40,
        hourlyRate: employee.hourlyRate || null,
      });
      // Initialize selected skill roles
      if (employeeSkillRoles) {
        setSelectedEmployeeSkillRoles(employeeSkillRoles.map(r => r.id));
      }
    }
  }, [employee, isEditDialogOpen, employeeSkillRoles]);

  const updateEmployeeMutation = useMutation({
    mutationFn: async (data: EditEmployeeForm & { id: string }) => {
      const { id: empId, ...updates } = data;
      const response = await apiRequest("PATCH", `/api/employees/${empId}`, updates);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to update employee");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/employees", id] });
      toast({
        title: "Employee updated",
        description: "The employee information has been updated.",
      });
      handleCloseEditDialog();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update employee. Please try again.",
        variant: "destructive",
      });
    },
  });

  const regeneratePinMutation = useMutation({
    mutationFn: async (employeeId: string) => {
      const response = await apiRequest("PATCH", `/api/employees/${employeeId}`, { regeneratePin: true });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to regenerate PIN");
      }
      return response.json();
    },
    onSuccess: (data) => {
      if (data.generatedPin) {
        setRegeneratedPin(data.generatedPin);
        toast({
          title: "PIN regenerated",
          description: "A new PIN has been generated for this employee.",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to regenerate PIN. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleCloseEditDialog = () => {
    setIsEditDialogOpen(false);
    setRegeneratedPin(null);
    setCopiedCredential(false);
    setUploadedFiles({});
    setEditFormTab("role");
    editForm.reset();
  };

  const handleCopyCredential = () => {
    if (regeneratedPin) {
      navigator.clipboard.writeText(regeneratedPin);
      setCopiedCredential(true);
      setTimeout(() => setCopiedCredential(false), 2000);
    }
  };

  const handleFileUpload = async (file: File, fieldName: string) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("fieldName", fieldName);

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error("Upload failed");
      }

      const data = await response.json();
      setUploadedFiles((prev) => ({ ...prev, [fieldName]: data.url }));
      editForm.setValue(fieldName as any, data.url);
      toast({
        title: "File uploaded",
        description: "The file has been uploaded successfully.",
      });
    } catch (error) {
      toast({
        title: "Upload failed",
        description: "Failed to upload file. Please try again.",
        variant: "destructive",
      });
    }
  };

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
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle={employee.fullName}>
      <div className="max-w-7xl mx-auto px-4 py-8">
        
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
                {isAdmin && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditDialogOpen(true)}
                    data-testid="button-edit-employee"
                  >
                    <Pencil className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                )}
              </div>
              <p className="text-muted-foreground mt-1">
                @{employee.username}
                {employee.jobTitle && ` • ${employee.jobTitle}`}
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
              <TabsTrigger value="availability" data-testid="tab-availability">Availability</TabsTrigger>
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
                    <div>
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">Job Title</p>
                      <p className="font-medium">{employee.jobTitle || "Not specified"}</p>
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

                    <div className="pt-2 border-t grid grid-cols-2 gap-4">
                      {employee.hourlyRate && (
                        <div className="flex items-center gap-2">
                          <Banknote className="h-4 w-4 text-muted-foreground" />
                          <span>{tenantSettings?.currency || "USD"} {employee.hourlyRate.toFixed(2)}/hr</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span>
                          {employee.useCompanyWeeklyLimit 
                            ? `${tenantSettings?.defaultWeeklyHoursLimit || 40}h/week (company default)`
                            : `${employee.maxWeeklyHours || 40}h/week (custom)`}
                        </span>
                      </div>
                    </div>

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

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Tag className="h-5 w-5" />
                    Skills
                  </CardTitle>
                  <CardDescription>
                    Assigned skills for scheduling
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {employeeSkillRoles && employeeSkillRoles.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {employeeSkillRoles.map((role) => (
                        <div
                          key={role.id}
                          className="flex items-center gap-3 p-3 rounded-md border bg-card"
                          data-testid={`skill-card-${role.id}`}
                        >
                          <div 
                            className="w-10 h-10 rounded-md flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: role.color || "#6366f1" }}
                          >
                            <Tag className="h-5 w-5 text-white" />
                          </div>
                          <span className="font-medium text-sm truncate">{role.name}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-6 text-muted-foreground">
                      <Tag className="h-10 w-10 mx-auto mb-3 opacity-40" />
                      <p className="text-sm">No skills assigned</p>
                    </div>
                  )}
                </CardContent>
              </Card>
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

            <TabsContent value="availability">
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
            </TabsContent>
          </Tabs>
        </div>

      <Dialog open={isEditDialogOpen} onOpenChange={(open) => !open && handleCloseEditDialog()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Employee</DialogTitle>
            <DialogDescription>
              Update employee information or regenerate their PIN.
            </DialogDescription>
          </DialogHeader>
          
          {regeneratedPin ? (
            <div className="space-y-4">
              <div className="text-center p-4 bg-accent rounded-lg">
                <p className="text-sm text-muted-foreground mb-2">New PIN for {employee.fullName}</p>
                <p className="text-4xl font-mono font-bold tracking-widest" data-testid="text-regenerated-pin">
                  {regeneratedPin}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={handleCopyCredential}
                  data-testid="button-copy-regenerated-pin"
                >
                  {copiedCredential ? (
                    <>
                      <Check className="h-4 w-4 mr-2" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 mr-2" />
                      Copy PIN
                    </>
                  )}
                </Button>
                <Button onClick={handleCloseEditDialog} data-testid="button-done-regenerated-pin">
                  Done
                </Button>
              </div>
              <p className="text-xs text-muted-foreground text-center">
                Make sure to save this PIN. It will only be shown once.
              </p>
            </div>
          ) : (
            <Form {...editForm}>
              <form
                onSubmit={editForm.handleSubmit((data) => {
                  // Validate skills: employees (non-managers) must have at least 1 skill if skills exist
                  if (data.role !== "manager" && skillRoles && skillRoles.length > 0 && selectedEmployeeSkillRoles.length === 0) {
                    toast({
                      title: "Skills Required",
                      description: "Employees must have at least one skill assigned.",
                      variant: "destructive",
                    });
                    setEditFormTab("skills");
                    return;
                  }
                  const mergedData = {
                    ...data,
                    id: employee.id,
                    profilePictureUrl: uploadedFiles.profilePictureUrl || data.profilePictureUrl,
                    identityDocumentUrl: uploadedFiles.identityDocumentUrl || data.identityDocumentUrl,
                    skillRoleIds: selectedEmployeeSkillRoles,
                  };
                  updateEmployeeMutation.mutate(mergedData);
                })}
                className="space-y-4"
              >
                <Tabs value={editFormTab} onValueChange={setEditFormTab} className="w-full">
                  <TabsList className="grid w-full grid-cols-4 mb-4">
                    <TabsTrigger value="role" data-testid="tab-role">
                      <Briefcase className="h-4 w-4 mr-2" />
                      Role
                    </TabsTrigger>
                    <TabsTrigger value="personal" data-testid="tab-personal">
                      <User className="h-4 w-4 mr-2" />
                      Personal
                    </TabsTrigger>
                    <TabsTrigger value="skills" data-testid="tab-skills">
                      <Tag className="h-4 w-4 mr-2" />
                      Skills
                    </TabsTrigger>
                    <TabsTrigger value="documents" data-testid="tab-documents">
                      <FileText className="h-4 w-4 mr-2" />
                      Documents
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="role" className="space-y-4 mt-0">
                    <FormField
                      control={editForm.control}
                      name="role"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>System Role</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger data-testid="select-edit-role">
                                <SelectValue placeholder="Select role" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="employee">Employee</SelectItem>
                              <SelectItem value="manager">Manager</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormDescription>
                            Managers can view and manage employees
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    {watchedEditRole === "manager" && (
                      <FormField
                        control={editForm.control}
                        name="managerViewScope"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Manager View Scope</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || "OWN_TEAM"}>
                              <FormControl>
                                <SelectTrigger data-testid="select-edit-viewscope">
                                  <SelectValue placeholder="Select scope" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="OWN_TEAM">Own Team Only</SelectItem>
                                <SelectItem value="ALL_EMPLOYEES">All Employees</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormDescription>
                              Controls which employees this manager can view
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    )}

                    <FormField
                      control={editForm.control}
                      name="jobTitle"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Job Title</FormLabel>
                          <FormControl>
                            <Input placeholder="e.g., Software Engineer" {...field} data-testid="input-edit-jobtitle" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={editForm.control}
                      name="hiringDate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Hiring Date</FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                              <Input 
                                type="date" 
                                className="pl-10"
                                {...field} 
                                data-testid="input-edit-hiringdate" 
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={editForm.control}
                      name="hourlyRate"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Hourly Rate</FormLabel>
                          <FormControl>
                            <div className="flex items-center gap-2">
                              <span className="text-muted-foreground">{tenantSettings?.currency || "USD"}</span>
                              <Input 
                                type="number" 
                                min={0}
                                step={0.01}
                                placeholder="0.00"
                                className="w-32"
                                {...field}
                                value={field.value ?? ""}
                                onChange={(e) => field.onChange(e.target.value === "" ? null : parseFloat(e.target.value))}
                                data-testid="input-edit-hourlyrate" 
                              />
                              <span className="text-sm text-muted-foreground">/hr</span>
                            </div>
                          </FormControl>
                          <FormDescription>
                            Employee's hourly wage rate
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <div className="border-t pt-4 mt-4">
                      <h4 className="font-medium mb-3">Weekly Hours Limit</h4>
                      <div className="space-y-4">
                        <FormField
                          control={editForm.control}
                          name="useCompanyWeeklyLimit"
                          render={({ field }) => (
                            <FormItem>
                              <div className="flex items-center gap-3">
                                <FormControl>
                                  <Select 
                                    onValueChange={(val) => field.onChange(val === "true")} 
                                    value={field.value ? "true" : "false"}
                                  >
                                    <SelectTrigger className="w-48" data-testid="select-weekly-hours-type">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="true">Use Company Default</SelectItem>
                                      <SelectItem value="false">Custom Limit</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </FormControl>
                              </div>
                              <FormDescription>
                                {field.value 
                                  ? "Employee will use the company-wide weekly hours limit set in Settings" 
                                  : "Employee has a custom weekly hours limit"}
                              </FormDescription>
                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        {!watchedUseCompanyWeeklyLimit && (
                          <FormField
                            control={editForm.control}
                            name="maxWeeklyHours"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Custom Weekly Hours Limit</FormLabel>
                                <FormControl>
                                  <div className="flex items-center gap-2">
                                    <Input 
                                      type="number" 
                                      min={1}
                                      max={168}
                                      step={0.5}
                                      className="w-24"
                                      {...field} 
                                      data-testid="input-custom-weekly-hours" 
                                    />
                                    <span className="text-sm text-muted-foreground">hours/week</span>
                                  </div>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        )}
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="personal" className="space-y-4 mt-0">
                    <FormField
                      control={editForm.control}
                      name="fullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name</FormLabel>
                          <FormControl>
                            <Input placeholder="John Smith" {...field} data-testid="input-edit-fullname" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={editForm.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Username</FormLabel>
                          <FormControl>
                            <Input placeholder="jsmith" {...field} data-testid="input-edit-username" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={editForm.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Email {watchedEditRole === "manager" ? "(Required)" : "(Optional)"}
                          </FormLabel>
                          <FormControl>
                            <Input type="email" placeholder="john@example.com" {...field} data-testid="input-edit-email" />
                          </FormControl>
                          {watchedEditRole === "manager" && (
                            <FormDescription>Email is required for manager login</FormDescription>
                          )}
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={editForm.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone (Optional)</FormLabel>
                          <FormControl>
                            <Input placeholder="+1 555 123 4567" {...field} data-testid="input-edit-phone" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={editForm.control}
                      name="profilePictureUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Profile Picture</FormLabel>
                          <FormControl>
                            <div className="flex items-center gap-3">
                              {(uploadedFiles.profilePictureUrl || field.value) && (
                                <Avatar className="h-12 w-12">
                                  <AvatarImage src={uploadedFiles.profilePictureUrl || field.value} />
                                  <AvatarFallback>{employee.fullName.charAt(0)}</AvatarFallback>
                                </Avatar>
                              )}
                              <label className="flex-1">
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleFileUpload(file, "profilePictureUrl");
                                  }}
                                />
                                <Button type="button" variant="outline" className="w-full" asChild>
                                  <span>
                                    <Upload className="h-4 w-4 mr-2" />
                                    {field.value ? "Change Picture" : "Upload Picture"}
                                  </span>
                                </Button>
                              </label>
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </TabsContent>

                  <TabsContent value="skills" className="space-y-4 mt-0">
                    {skillRoles && skillRoles.length > 0 ? (
                      <div>
                        <FormLabel>Skill Roles</FormLabel>
                        <FormDescription>
                          {watchedEditRole === "manager" 
                            ? "Optionally assign skills to this manager" 
                            : "Assign at least one skill to this employee (required for scheduling)"}
                        </FormDescription>
                        <div className="flex flex-wrap gap-2 mt-3">
                          {skillRoles.map((role) => {
                            const isSelected = selectedEmployeeSkillRoles.includes(role.id);
                            return (
                              <Badge
                                key={role.id}
                                variant={isSelected ? "default" : "outline"}
                                className="cursor-pointer toggle-elevate"
                                style={isSelected ? { backgroundColor: role.color || "#6366f1" } : undefined}
                                onClick={() => {
                                  if (isSelected) {
                                    setSelectedEmployeeSkillRoles(prev => prev.filter(id => id !== role.id));
                                  } else {
                                    setSelectedEmployeeSkillRoles(prev => [...prev, role.id]);
                                  }
                                }}
                                data-testid={`badge-skill-role-${role.id}`}
                              >
                                <Tag className="h-3 w-3 mr-1" />
                                {role.name}
                              </Badge>
                            );
                          })}
                        </div>
                        {watchedEditRole !== "manager" && selectedEmployeeSkillRoles.length === 0 && (
                          <p className="text-sm text-destructive mt-2">
                            Employees must have at least one skill assigned
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="text-center py-8 text-muted-foreground">
                        <Tag className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p className="font-medium">No skills configured</p>
                        <p className="text-sm">Create skill roles in Settings to assign them to employees</p>
                      </div>
                    )}
                  </TabsContent>

                  <TabsContent value="documents" className="space-y-4 mt-0">
                    <FormField
                      control={editForm.control}
                      name="identityDocumentType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Document Type</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value || ""}>
                            <FormControl>
                              <SelectTrigger data-testid="select-edit-id-type">
                                <SelectValue placeholder="Select document type" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="PASSPORT">Passport</SelectItem>
                              <SelectItem value="NATIONAL_ID">National ID</SelectItem>
                              <SelectItem value="OTHER">Other</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={editForm.control}
                      name="identityDocumentNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Document Number</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter document number" {...field} data-testid="input-edit-id-number" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={editForm.control}
                      name="identityDocumentUrl"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>ID Document Scan</FormLabel>
                          <FormControl>
                            <div className="flex items-center gap-3">
                              {(uploadedFiles.identityDocumentUrl || field.value) && (
                                <span className="text-sm text-muted-foreground truncate max-w-[150px]">
                                  Document uploaded
                                </span>
                              )}
                              <label className="flex-1">
                                <input
                                  type="file"
                                  accept="image/*,.pdf"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (file) handleFileUpload(file, "identityDocumentUrl");
                                  }}
                                />
                                <Button type="button" variant="outline" className="w-full" asChild>
                                  <span>
                                    <Upload className="h-4 w-4 mr-2" />
                                    {field.value ? "Change Document" : "Upload Scan"}
                                  </span>
                                </Button>
                              </label>
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </TabsContent>
                </Tabs>

                {employee.role === "employee" && (
                  <div className="pt-2 border-t">
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={() => regeneratePinMutation.mutate(employee.id)}
                      disabled={regeneratePinMutation.isPending}
                      data-testid="button-regenerate-pin"
                    >
                      <RefreshCw className={`h-4 w-4 mr-2 ${regeneratePinMutation.isPending ? "animate-spin" : ""}`} />
                      Regenerate PIN
                    </Button>
                  </div>
                )}

                <div className="flex gap-2 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={handleCloseEditDialog}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1"
                    disabled={updateEmployeeMutation.isPending}
                    data-testid="button-save-employee"
                  >
                    {updateEmployeeMutation.isPending ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </DialogContent>
      </Dialog>
      </div>
    </AdminLayout>
  );
}
