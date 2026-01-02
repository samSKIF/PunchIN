import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Users, Plus, LogOut, Search, Clock, Copy, Check, MapPin, Building, UserCog, Pencil, RefreshCw, Upload, FileText, Calendar, Coffee, PlayCircle, Link2, Settings, Tag } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { ActiveBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { User, Department, TimeEntry, Location, SkillRole } from "@shared/schema";

interface ActiveTimeEntry extends TimeEntry {
  user: User;
  location: Location | null;
}

function formatDuration(startTime: Date): string {
  const now = new Date();
  const diff = now.getTime() - new Date(startTime).getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function formatTime(date: Date | string): string {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const createEmployeeSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.enum(["employee", "manager"]),
  departmentId: z.string().optional(),
  jobTitle: z.string().optional(),
  hiringDate: z.string().optional(),
  profilePictureUrl: z.string().optional(),
  identityDocumentType: z.enum(["PASSPORT", "NATIONAL_ID", "OTHER"]).optional(),
  identityDocumentNumber: z.string().optional(),
  identityDocumentUrl: z.string().optional(),
  managerViewScope: z.enum(["OWN_TEAM", "ALL_EMPLOYEES"]).optional(),
}).refine((data) => {
  if (data.role === "manager" && (!data.email || data.email === "")) {
    return false;
  }
  return true;
}, {
  message: "Email is required for Manager role",
  path: ["email"],
});

type CreateEmployeeForm = z.infer<typeof createEmployeeSchema>;

const editEmployeeSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.enum(["employee", "manager"]),
  departmentId: z.string().optional(),
  jobTitle: z.string().optional(),
  hiringDate: z.string().optional(),
  profilePictureUrl: z.string().optional(),
  identityDocumentType: z.enum(["PASSPORT", "NATIONAL_ID", "OTHER"]).optional(),
  identityDocumentNumber: z.string().optional(),
  identityDocumentUrl: z.string().optional(),
  managerViewScope: z.enum(["OWN_TEAM", "ALL_EMPLOYEES"]).optional(),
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

interface EmployeeWithDept extends User {
  department?: Department | null;
}

export default function TenantAdminDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, tenant, logout } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeWithDept | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [newEmployeePin, setNewEmployeePin] = useState<string | null>(null);
  const [newManagerPassword, setNewManagerPassword] = useState<string | null>(null);
  const [regeneratedPin, setRegeneratedPin] = useState<string | null>(null);
  const [copiedCredential, setCopiedCredential] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<Record<string, string>>({});
  const [copiedLoginUrl, setCopiedLoginUrl] = useState(false);
  const [activeTab, setActiveTab] = useState<"dashboard" | "employees">("dashboard");
  const [selectedEmployeeSkillRoles, setSelectedEmployeeSkillRoles] = useState<string[]>([]);
  const [editFormTab, setEditFormTab] = useState<string>("role");
  
  const isAdmin = user?.role === "tenant_admin";

  const { data: employees, isLoading } = useQuery<EmployeeWithDept[]>({
    queryKey: ["/api/employees"],
  });

  const { data: departments } = useQuery<Department[]>({
    queryKey: ["/api/departments"],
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

  const { data: employeeSkillRoles, refetch: refetchEmployeeSkillRoles } = useQuery<SkillRole[]>({
    queryKey: ["/api/employees", selectedEmployee?.id, "skill-roles"],
    enabled: !!selectedEmployee?.id && isEditDialogOpen,
  });

  useEffect(() => {
    if (employeeSkillRoles) {
      setSelectedEmployeeSkillRoles(employeeSkillRoles.map(sr => sr.id));
    }
  }, [employeeSkillRoles]);

  const createEmployeeMutation = useMutation({
    mutationFn: async (data: CreateEmployeeForm) => {
      const response = await apiRequest("POST", "/api/employees", data);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to create employee");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      if (data.defaultPassword) {
        setNewManagerPassword(data.defaultPassword);
        setNewEmployeePin(null);
      } else {
        setNewEmployeePin(data.generatedPin);
        setNewManagerPassword(null);
      }
      toast({
        title: data.defaultPassword ? "Manager created" : "Employee created",
        description: data.message || "The new account has been added successfully.",
      });
      form.reset();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create employee. Please try again.",
        variant: "destructive",
      });
    },
  });

  const form = useForm<CreateEmployeeForm>({
    resolver: zodResolver(createEmployeeSchema),
    defaultValues: {
      fullName: "",
      username: "",
      email: "",
      phone: "",
      role: "employee",
      departmentId: "",
      jobTitle: "",
      hiringDate: "",
      profilePictureUrl: "",
      identityDocumentType: undefined,
      identityDocumentNumber: "",
      identityDocumentUrl: "",
      managerViewScope: "OWN_TEAM",
    },
  });

  const editForm = useForm<EditEmployeeForm>({
    resolver: zodResolver(editEmployeeSchema),
    defaultValues: {
      fullName: "",
      username: "",
      email: "",
      phone: "",
      role: "employee",
      departmentId: "",
      jobTitle: "",
      hiringDate: "",
      profilePictureUrl: "",
      identityDocumentType: undefined,
      identityDocumentNumber: "",
      identityDocumentUrl: "",
      managerViewScope: "OWN_TEAM",
    },
  });

  const watchedRole = useWatch({ control: form.control, name: "role" });
  const watchedEditRole = useWatch({ control: editForm.control, name: "role" });

  useEffect(() => {
    if (selectedEmployee && isEditDialogOpen) {
      editForm.reset({
        fullName: selectedEmployee.fullName,
        username: selectedEmployee.username,
        email: selectedEmployee.email || "",
        phone: selectedEmployee.phone || "",
        role: selectedEmployee.role as "employee" | "manager",
        departmentId: selectedEmployee.departmentId || "",
        jobTitle: selectedEmployee.jobTitle || "",
        hiringDate: selectedEmployee.hiringDate ? new Date(selectedEmployee.hiringDate).toISOString().split("T")[0] : "",
        profilePictureUrl: selectedEmployee.profilePictureUrl || "",
        identityDocumentType: (selectedEmployee.identityDocumentType || undefined) as "PASSPORT" | "NATIONAL_ID" | "OTHER" | undefined,
        identityDocumentNumber: selectedEmployee.identityDocumentNumber || "",
        identityDocumentUrl: selectedEmployee.identityDocumentUrl || "",
        managerViewScope: (selectedEmployee.managerViewScope || "OWN_TEAM") as "OWN_TEAM" | "ALL_EMPLOYEES",
      });
    }
  }, [selectedEmployee, isEditDialogOpen]);

  const updateEmployeeMutation = useMutation({
    mutationFn: async (data: EditEmployeeForm & { id: string; skillRoleIds?: string[] }) => {
      const { id, skillRoleIds, ...updates } = data;
      const response = await apiRequest("PATCH", `/api/employees/${id}`, updates);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to update employee");
      }
      if (skillRoleIds !== undefined) {
        const skillRolesResponse = await apiRequest("PUT", `/api/employees/${id}/skill-roles`, { skillRoleIds });
        if (!skillRolesResponse.ok) {
          const errorData = await skillRolesResponse.json();
          throw new Error(errorData.error || "Failed to update skill roles");
        }
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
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

  const handleLogout = () => {
    logout();
    setLocation("/");
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setNewEmployeePin(null);
    setNewManagerPassword(null);
    setCopiedCredential(false);
    setUploadedFiles({});
    form.reset();
  };

  const handleCloseEditDialog = () => {
    setIsEditDialogOpen(false);
    setSelectedEmployee(null);
    setRegeneratedPin(null);
    setCopiedCredential(false);
    setUploadedFiles({});
    setSelectedEmployeeSkillRoles([]);
    editForm.reset();
  };

  const handleEditEmployee = (employee: EmployeeWithDept) => {
    setSelectedEmployee(employee);
    setRegeneratedPin(null);
    setEditFormTab("role");
    setIsEditDialogOpen(true);
  };

  const handleCopyCredential = async () => {
    const credential = newManagerPassword || newEmployeePin || regeneratedPin;
    if (credential) {
      await navigator.clipboard.writeText(credential);
      setCopiedCredential(true);
      setTimeout(() => setCopiedCredential(false), 2000);
    }
  };

  const handleFileUpload = async (file: File, fieldName: string, formInstance: typeof form | typeof editForm) => {
    try {
      // Step 1: Request presigned URL from backend
      const response = await fetch("/api/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type || "application/octet-stream",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to get upload URL");
      }

      const { uploadURL, objectPath } = await response.json();

      // Step 2: Upload file directly to presigned URL
      const uploadResponse = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type || "application/octet-stream" },
      });

      if (!uploadResponse.ok) {
        throw new Error("Failed to upload file");
      }

      // Step 3: Set the persistent object path in the form AND track it separately
      formInstance.setValue(fieldName as any, objectPath);
      setUploadedFiles(prev => ({ ...prev, [fieldName]: objectPath }));
      toast({
        title: "File uploaded",
        description: `${file.name} has been uploaded successfully.`,
      });
    } catch (error) {
      console.error("Upload error:", error);
      toast({
        title: "Upload failed",
        description: "Failed to upload file. Please try again.",
        variant: "destructive",
      });
    }
  };

  const filteredEmployees = employees?.filter((employee) => {
    const matchesSearch = employee.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      employee.username.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDepartment = departmentFilter === "all" || 
      (departmentFilter === "none" && !employee.departmentId) ||
      employee.departmentId === departmentFilter;
    return matchesSearch && matchesDepartment;
  });

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const stats = {
    total: employees?.length || 0,
    active: employees?.filter((e) => e.isActive).length || 0,
    clockedIn: activeTimeEntries?.filter((e) => e.status === "clocked_in").length || 0,
    onBreak: activeTimeEntries?.filter((e) => e.status === "on_break").length || 0,
  };

  const locationStats = locations?.map(loc => ({
    ...loc,
    clockedInCount: activeTimeEntries?.filter(e => e.locationId === loc.id).length || 0,
  })) || [];

  const employeeLoginUrl = tenant?.companyCode 
    ? `${window.location.origin}/login/${tenant.companyCode}`
    : null;

  const handleCopyLoginUrl = async () => {
    if (employeeLoginUrl) {
      await navigator.clipboard.writeText(employeeLoginUrl);
      setCopiedLoginUrl(true);
      toast({
        title: "Link copied",
        description: "Employee login link copied to clipboard.",
      });
      setTimeout(() => setCopiedLoginUrl(false), 2000);
    }
  };

  const renderEmployeeForm = (formInstance: typeof form | typeof editForm, isEdit: boolean) => {
    const role = isEdit ? watchedEditRole : watchedRole;
    const isManager = role === "manager";

    return (
      <Tabs value={editFormTab} onValueChange={setEditFormTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4 mb-4">
          <TabsTrigger value="role" data-testid="tab-role">
            <UserCog className="h-4 w-4 mr-2" />
            Role
          </TabsTrigger>
          <TabsTrigger value="personal" data-testid="tab-personal">
            <Users className="h-4 w-4 mr-2" />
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
            control={formInstance.control}
            name="role"
            render={({ field }) => (
              <FormItem>
                <FormLabel>System Role</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger data-testid={isEdit ? "select-edit-role" : "select-employee-role"}>
                      <SelectValue placeholder="Select a role" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="employee">
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        <span>Employee</span>
                      </div>
                    </SelectItem>
                    <SelectItem value="manager">
                      <div className="flex items-center gap-2">
                        <UserCog className="h-4 w-4" />
                        <span>Manager</span>
                      </div>
                    </SelectItem>
                  </SelectContent>
                </Select>
                <FormDescription>
                  Managers can view and manage employees
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          {isManager && (
            <FormField
              control={formInstance.control}
              name="managerViewScope"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Manager View Scope</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value || "OWN_TEAM"}>
                    <FormControl>
                      <SelectTrigger data-testid={isEdit ? "select-edit-view-scope" : "select-view-scope"}>
                        <SelectValue placeholder="Select view scope" />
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
            control={formInstance.control}
            name="departmentId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Department</FormLabel>
                <Select 
                  onValueChange={(value) => field.onChange(value === "none" ? "" : value)} 
                  value={field.value || "none"}
                >
                  <FormControl>
                    <SelectTrigger data-testid={isEdit ? "select-edit-department" : "select-department"}>
                      <SelectValue placeholder="Select department" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="none">No Department</SelectItem>
                    {departments?.map((dept) => (
                      <SelectItem key={dept.id} value={dept.id}>
                        {dept.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={formInstance.control}
            name="jobTitle"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Job Title</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., Software Engineer" {...field} data-testid={isEdit ? "input-edit-job-title" : "input-job-title"} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={formInstance.control}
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
                      data-testid={isEdit ? "input-edit-hiring-date" : "input-hiring-date"} 
                    />
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          </TabsContent>

        <TabsContent value="personal" className="space-y-4 mt-0">
          <FormField
            control={formInstance.control}
            name="fullName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Full Name</FormLabel>
                <FormControl>
                  <Input placeholder="John Smith" {...field} data-testid={isEdit ? "input-edit-fullname" : "input-employee-fullname"} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={formInstance.control}
            name="username"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Username</FormLabel>
                <FormControl>
                  <Input placeholder="jsmith" {...field} data-testid={isEdit ? "input-edit-username" : "input-employee-username"} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={formInstance.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  Email {isManager ? "(Required)" : "(Optional)"}
                </FormLabel>
                <FormControl>
                  <Input type="email" placeholder="john@example.com" {...field} data-testid={isEdit ? "input-edit-email" : "input-employee-email"} />
                </FormControl>
                {isManager && (
                  <FormDescription>Email is required for manager login</FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={formInstance.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone (Optional)</FormLabel>
                <FormControl>
                  <Input placeholder="+1 555 123 4567" {...field} data-testid={isEdit ? "input-edit-phone" : "input-employee-phone"} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={formInstance.control}
            name="profilePictureUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Profile Picture</FormLabel>
                <FormControl>
                  <div className="flex items-center gap-3">
                    {field.value && (
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={field.value} />
                        <AvatarFallback>IMG</AvatarFallback>
                      </Avatar>
                    )}
                    <label className="flex-1">
                      <Input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file, "profilePictureUrl", formInstance);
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
                {isManager 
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
              {!isManager && selectedEmployeeSkillRoles.length === 0 && (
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
            control={formInstance.control}
            name="identityDocumentType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Document Type</FormLabel>
                <Select onValueChange={field.onChange} value={field.value || ""}>
                  <FormControl>
                    <SelectTrigger data-testid={isEdit ? "select-edit-id-type" : "select-id-type"}>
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
            control={formInstance.control}
            name="identityDocumentNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Document Number</FormLabel>
                <FormControl>
                  <Input placeholder="Enter document number" {...field} data-testid={isEdit ? "input-edit-id-number" : "input-id-number"} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={formInstance.control}
            name="identityDocumentUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel>ID Document Scan</FormLabel>
                <FormControl>
                  <div className="flex items-center gap-3">
                    {field.value && (
                      <span className="text-sm text-muted-foreground truncate max-w-[150px]">
                        Document uploaded
                      </span>
                    )}
                    <label className="flex-1">
                      <Input
                        type="file"
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleFileUpload(file, "identityDocumentUrl", formInstance);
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
    );
  };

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
              variant={activeTab === "dashboard" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("dashboard")}
              data-testid="nav-dashboard"
            >
              Dashboard
            </Button>
            <Button
              variant={activeTab === "employees" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setActiveTab("employees")}
              data-testid="nav-employees"
            >
              Employees
            </Button>
          </nav>
          <div className="flex items-center gap-2">
            {employeeLoginUrl && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyLoginUrl}
                data-testid="button-copy-login-url"
              >
                {copiedLoginUrl ? (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Copied
                  </>
                ) : (
                  <>
                    <Link2 className="h-4 w-4 mr-2" />
                    Copy Login Link
                  </>
                )}
              </Button>
            )}
            <span className="text-sm text-muted-foreground hidden lg:block">
              {user?.fullName}
            </span>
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
                <DropdownMenuItem onClick={() => setLocation("/admin/skill-roles")} data-testid="nav-skill-roles">
                  <Tag className="h-4 w-4 mr-2" />
                  Skill Roles
                </DropdownMenuItem>
                <DropdownMenuItem onClick={handleLogout} data-testid="button-logout">
                  <LogOut className="h-4 w-4 mr-2" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {activeTab === "dashboard" && (
          <>
            <div className="mb-8">
              <h1 className="text-3xl font-bold" data-testid="text-page-title">
                Dashboard
              </h1>
              <p className="text-muted-foreground mt-1">
                Overview of your team's activity
              </p>
            </div>
          </>
        )}

        {activeTab === "employees" && (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-bold" data-testid="text-page-title">
                Employees
              </h1>
              <p className="text-muted-foreground mt-1">
                Manage your team members and their access
              </p>
            </div>
            {isAdmin && (
              <Dialog open={isDialogOpen} onOpenChange={(open) => {
                if (open) {
                  setIsDialogOpen(true);
                } else {
                  handleCloseDialog();
                }
              }}>
                <DialogTrigger asChild>
                  <Button className="touch-manipulation" data-testid="button-add-employee">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Employee
                  </Button>
                </DialogTrigger>
            <DialogContent className="max-w-lg">
              {(newEmployeePin || newManagerPassword) ? (
                <>
                  <DialogHeader>
                    <DialogTitle>
                      {newManagerPassword ? "Manager Created Successfully" : "Employee Created Successfully"}
                    </DialogTitle>
                    <DialogDescription>
                      {newManagerPassword 
                        ? "Save this password - the manager should change it after first login"
                        : "Save this PIN code - it won't be shown again"}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="py-6">
                    <div className="bg-muted rounded-lg p-6 text-center">
                      <p className="text-sm text-muted-foreground mb-2">
                        {newManagerPassword ? "Default Password" : "Employee PIN Code"}
                      </p>
                      <div className="flex items-center justify-center gap-2">
                        <p className="text-4xl font-mono font-bold tracking-widest" data-testid="text-generated-credential">
                          {newManagerPassword || newEmployeePin}
                        </p>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={handleCopyCredential}
                          data-testid="button-copy-credential"
                        >
                          {copiedCredential ? (
                            <Check className="h-5 w-5 text-green-500" />
                          ) : (
                            <Copy className="h-5 w-5" />
                          )}
                        </Button>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground text-center mt-4">
                      {newManagerPassword 
                        ? "Share this password with the manager. They can login with their email and this password."
                        : "Share this PIN with the employee for kiosk login"}
                    </p>
                  </div>
                  <Button onClick={handleCloseDialog} className="w-full" data-testid="button-done">
                    Done
                  </Button>
                </>
              ) : (
                <>
                  <DialogHeader>
                    <DialogTitle>Add New Employee</DialogTitle>
                    <DialogDescription>
                      Create a new employee account with auto-generated PIN
                    </DialogDescription>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit((data) => {
                      const mergedData = {
                        ...data,
                        profilePictureUrl: uploadedFiles.profilePictureUrl || data.profilePictureUrl,
                        identityDocumentUrl: uploadedFiles.identityDocumentUrl || data.identityDocumentUrl,
                      };
                      createEmployeeMutation.mutate(mergedData);
                    })} className="space-y-4">
                      {renderEmployeeForm(form, false)}
                      <Button
                        type="submit"
                        className="w-full"
                        disabled={createEmployeeMutation.isPending}
                        data-testid="button-submit-employee"
                      >
                        {createEmployeeMutation.isPending ? "Creating..." : "Create Employee"}
                      </Button>
                    </form>
                  </Form>
                </>
              )}
            </DialogContent>
              </Dialog>
            )}
          </div>
        )}

        {activeTab === "dashboard" && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <Card className="flex flex-col h-[400px]">
                <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4 border-b flex-shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                      <PlayCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold">Currently Working</CardTitle>
                      <CardDescription className="text-xs mt-1">
                        {stats.clockedIn} employees clocked in
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-green-600 border-green-200 bg-green-50 dark:bg-green-900/20 dark:border-green-800">
                    {stats.clockedIn}
                  </Badge>
                </CardHeader>
                <CardContent className="p-0 flex-1 overflow-auto">
                  {activeTimeEntries && activeTimeEntries.filter(e => e.status === "clocked_in").length > 0 ? (
                    <div className="divide-y">
                      {activeTimeEntries.filter(e => e.status === "clocked_in").map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center gap-3 px-6 py-3 cursor-pointer hover-elevate"
                          onClick={() => setLocation(`/admin/employees/${entry.userId}`)}
                          data-testid={`row-active-entry-${entry.id}`}
                        >
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={entry.user.profilePictureUrl || undefined} />
                            <AvatarFallback className="text-xs bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                              {getInitials(entry.user.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{entry.user.fullName}</p>
                            <p className="text-xs text-muted-foreground">
                              {entry.location?.name || "No location"}
                            </p>
                          </div>
                          <div className="text-right min-w-[60px]">
                            <p className="text-sm font-mono font-medium">
                              {formatDuration(entry.clockInTime)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="px-6 py-8 text-center text-sm text-muted-foreground h-full flex items-center justify-center">
                      No employees currently clocked in
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="flex flex-col h-[400px]">
                <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4 border-b flex-shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
                      <Coffee className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold">On Break</CardTitle>
                      <CardDescription className="text-xs mt-1">
                        Employees currently on break
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800">
                    {stats.onBreak}
                  </Badge>
                </CardHeader>
                <CardContent className="p-0 flex-1 overflow-auto">
                  {activeTimeEntries && activeTimeEntries.filter(e => e.status === "on_break").length > 0 ? (
                    <div className="divide-y">
                      {activeTimeEntries.filter(e => e.status === "on_break").map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center gap-3 px-6 py-3 cursor-pointer hover-elevate"
                          onClick={() => setLocation(`/admin/employees/${entry.userId}`)}
                          data-testid={`row-break-entry-${entry.id}`}
                        >
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={entry.user.profilePictureUrl || undefined} />
                            <AvatarFallback className="text-xs bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
                              {getInitials(entry.user.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{entry.user.fullName}</p>
                            <p className="text-xs text-muted-foreground">
                              {entry.location?.name || "No location"}
                            </p>
                          </div>
                          <div className="text-right min-w-[60px]">
                            <p className="text-sm font-mono font-medium text-amber-600">
                              {entry.breakStart ? formatDuration(entry.breakStart) : "-"}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="px-6 py-8 text-center text-sm text-muted-foreground h-full flex items-center justify-center">
                      No employees currently on break
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="flex flex-col h-[400px]">
                <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4 border-b flex-shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800">
                      <LogOut className="h-5 w-5 text-slate-600 dark:text-slate-400" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold">Clocked Out</CardTitle>
                      <CardDescription className="text-xs mt-1">
                        Employees not currently working
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-slate-600 border-slate-200 bg-slate-50 dark:bg-slate-800 dark:border-slate-700">
                    {stats.total - stats.clockedIn - stats.onBreak}
                  </Badge>
                </CardHeader>
                <CardContent className="p-0 flex-1 overflow-auto">
                  {employees && employees.filter(emp => {
                    const isWorking = activeTimeEntries?.some(e => e.userId === emp.id && (e.status === "clocked_in" || e.status === "on_break"));
                    return !isWorking && emp.isActive;
                  }).length > 0 ? (
                    <div className="divide-y">
                      {employees.filter(emp => {
                        const isWorking = activeTimeEntries?.some(e => e.userId === emp.id && (e.status === "clocked_in" || e.status === "on_break"));
                        return !isWorking && emp.isActive;
                      }).map((employee) => (
                        <div
                          key={employee.id}
                          className="flex items-center gap-3 px-6 py-3 cursor-pointer hover-elevate"
                          onClick={() => setLocation(`/admin/employees/${employee.id}`)}
                          data-testid={`row-clocked-out-${employee.id}`}
                        >
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={employee.profilePictureUrl || undefined} />
                            <AvatarFallback className="text-xs bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400">
                              {getInitials(employee.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{employee.fullName}</p>
                            <p className="text-xs text-muted-foreground">
                              {employee.department?.name || "No department"}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="px-6 py-8 text-center text-sm text-muted-foreground h-full flex items-center justify-center">
                      All active employees are working
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="flex flex-col h-[400px]">
                <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4 border-b flex-shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                      <MapPin className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-semibold">Locations</CardTitle>
                      <CardDescription className="text-xs mt-1">
                        Employees per location
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-blue-600 border-blue-200 bg-blue-50 dark:bg-blue-900/20 dark:border-blue-800">
                    {locations?.length || 0}
                  </Badge>
                </CardHeader>
                <CardContent className="p-0 flex-1 overflow-auto">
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
                    <div className="px-6 py-8 text-center text-sm text-muted-foreground h-full flex items-center justify-center">
                      No locations configured
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}

        {activeTab === "employees" && (
          <>
            <div className="flex flex-col md:flex-row gap-4 mb-6">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search employees..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                  data-testid="input-search-employees"
                />
              </div>
              <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                <SelectTrigger className="w-full md:w-[200px]" data-testid="select-department-filter">
                  <SelectValue placeholder="Filter by department" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="all">All Departments</SelectItem>
                  <SelectItem value="none">No Department</SelectItem>
                  {departments?.map((dept) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {isLoading ? (
              <LoadingSpinner className="py-12" />
            ) : filteredEmployees && filteredEmployees.length > 0 ? (
              <Card>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead className="hidden md:table-cell">Username</TableHead>
                      <TableHead className="hidden md:table-cell">Department</TableHead>
                      <TableHead className="hidden lg:table-cell">Contact</TableHead>
                      <TableHead>Status</TableHead>
                      {isAdmin && <TableHead className="w-[80px]">Actions</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEmployees.map((employee) => (
                      <TableRow 
                        key={employee.id} 
                        data-testid={`row-employee-${employee.id}`}
                        className="cursor-pointer hover-elevate"
                        onClick={() => setLocation(`/admin/employees/${employee.id}`)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar>
                              {employee.profilePictureUrl ? (
                                <AvatarImage src={employee.profilePictureUrl} />
                              ) : null}
                              <AvatarFallback>{getInitials(employee.fullName)}</AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium" data-testid={`text-employee-name-${employee.id}`}>
                                {employee.fullName}
                              </p>
                              <p className="text-sm text-muted-foreground md:hidden">
                                @{employee.username}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <span className="text-muted-foreground">@{employee.username}</span>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          {employee.department?.name || (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell">
                          <div className="text-sm">
                            {employee.email && <p>{employee.email}</p>}
                            {employee.phone && <p className="text-muted-foreground">{employee.phone}</p>}
                            {!employee.email && !employee.phone && (
                              <span className="text-muted-foreground">-</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <ActiveBadge isActive={employee.isActive} />
                        </TableCell>
                        {isAdmin && (
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleEditEmployee(employee);
                              }}
                              data-testid={`button-edit-employee-${employee.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            ) : (
              <EmptyState
                icon={Users}
                title="No employees yet"
                description={isAdmin ? "Add your first employee to start tracking time" : "No employees available to view"}
                actionLabel={isAdmin ? "Add Employee" : undefined}
                onAction={isAdmin ? () => setIsDialogOpen(true) : undefined}
              />
            )}
          </>
        )}
      </main>

      <Dialog open={isEditDialogOpen} onOpenChange={(open) => !open && handleCloseEditDialog()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Employee</DialogTitle>
            <DialogDescription>
              Update employee information or regenerate their PIN.
            </DialogDescription>
          </DialogHeader>
          
          {regeneratedPin ? (
            <div className="space-y-4">
              <div className="text-center p-4 bg-accent rounded-lg">
                <p className="text-sm text-muted-foreground mb-2">New PIN for {selectedEmployee?.fullName}</p>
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
                  if (selectedEmployee) {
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
                    // Merge in any newly uploaded files that might have been overwritten by form reset
                    const mergedData = {
                      ...data,
                      id: selectedEmployee.id,
                      profilePictureUrl: uploadedFiles.profilePictureUrl || data.profilePictureUrl,
                      identityDocumentUrl: uploadedFiles.identityDocumentUrl || data.identityDocumentUrl,
                      skillRoleIds: selectedEmployeeSkillRoles,
                    };
                    updateEmployeeMutation.mutate(mergedData);
                  }
                })}
                className="space-y-4"
              >
                {renderEmployeeForm(editForm, true)}
                
                <div className="pt-2 border-t">
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={() => selectedEmployee && regeneratePinMutation.mutate(selectedEmployee.id)}
                    disabled={regeneratePinMutation.isPending}
                    data-testid="button-regenerate-pin"
                  >
                    <RefreshCw className={`h-4 w-4 mr-2 ${regeneratePinMutation.isPending ? "animate-spin" : ""}`} />
                    {regeneratePinMutation.isPending ? "Regenerating..." : "Regenerate PIN"}
                  </Button>
                  <p className="text-xs text-muted-foreground mt-1 text-center">
                    Generate a new 4-digit PIN for this employee
                  </p>
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={handleCloseEditDialog}
                    data-testid="button-cancel-edit"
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
  );
}
