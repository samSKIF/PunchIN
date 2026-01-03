import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Users, Plus, Search, Copy, Check, Pencil, Upload } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin-layout";
import { EmptyState } from "@/components/empty-state";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { User, SkillRole } from "@shared/schema";

type SafeEmployee = Omit<User, 'passwordHash' | 'pinHash'>;

const createEmployeeSchema = z.object({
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
  maxWeeklyHours: z.coerce.number().min(1).max(168).optional(),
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

export default function TeamPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [newEmployeePin, setNewEmployeePin] = useState<string | null>(null);
  const [newManagerPassword, setNewManagerPassword] = useState<string | null>(null);
  const [copiedCredential, setCopiedCredential] = useState(false);
  const [selectedEmployeeSkillRoles, setSelectedEmployeeSkillRoles] = useState<string[]>([]);
  
  const isAdmin = user?.role === "tenant_admin";

  const { data: employees = [], isLoading } = useQuery<User[]>({
    queryKey: ["/api/employees"],
  });

  const { data: skillRoles = [] } = useQuery<SkillRole[]>({
    queryKey: ["/api/skill-roles"],
  });

  const createEmployeeMutation = useMutation({
    mutationFn: async (data: CreateEmployeeForm & { assignedSkillRoleIds?: string[] }) => {
      const response = await apiRequest("POST", "/api/employees", data);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.generatedPin) {
        setNewEmployeePin(data.generatedPin);
      } else if (data.generatedPassword) {
        setNewManagerPassword(data.generatedPassword);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({
        title: "Employee created",
        description: `${data.employee.fullName} has been added to the team.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to create employee",
        description: error.message,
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
      jobTitle: "",
      hiringDate: "",
      profilePictureUrl: "",
      identityDocumentType: undefined,
      identityDocumentNumber: "",
      identityDocumentUrl: "",
      managerViewScope: "OWN_TEAM",
      maxWeeklyHours: 40,
    },
  });

  const watchedRole = useWatch({
    control: form.control,
    name: "role",
  });

  const handleCreateEmployee = (data: CreateEmployeeForm) => {
    createEmployeeMutation.mutate({
      ...data,
      assignedSkillRoleIds: selectedEmployeeSkillRoles.length > 0 ? selectedEmployeeSkillRoles : undefined,
    });
  };

  const handleCopyCredential = async () => {
    const credential = newEmployeePin || newManagerPassword;
    if (credential) {
      await navigator.clipboard.writeText(credential);
      setCopiedCredential(true);
      setTimeout(() => setCopiedCredential(false), 2000);
    }
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setNewEmployeePin(null);
    setNewManagerPassword(null);
    setCopiedCredential(false);
    setSelectedEmployeeSkillRoles([]);
    form.reset();
  };

  const filteredEmployees = employees.filter((emp) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      emp.fullName.toLowerCase().includes(query) ||
      emp.username.toLowerCase().includes(query) ||
      (emp.email && emp.email.toLowerCase().includes(query)) ||
      (emp.jobTitle && emp.jobTitle.toLowerCase().includes(query))
    );
  });

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const toggleSkillRole = (roleId: string) => {
    setSelectedEmployeeSkillRoles(prev => 
      prev.includes(roleId) 
        ? prev.filter(id => id !== roleId)
        : [...prev, roleId]
    );
  };

  if (isLoading) {
    return (
      <AdminLayout pageTitle="Team">
        <div className="flex items-center justify-center h-64">
          <LoadingSpinner />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle="Team">
      <div className="p-6 space-y-6">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search team members..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
              data-testid="input-search-team"
            />
          </div>
          {isAdmin && (
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-add-employee">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Team Member
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add Team Member</DialogTitle>
                  <DialogDescription>
                    Create a new employee or manager account.
                  </DialogDescription>
                </DialogHeader>
                
                {(newEmployeePin || newManagerPassword) ? (
                  <div className="space-y-4">
                    <div className="text-center p-4 bg-accent rounded-lg">
                      <p className="text-sm text-muted-foreground mb-2">
                        {newEmployeePin ? "Employee PIN" : "Manager Password"}
                      </p>
                      <p className="text-4xl font-mono font-bold tracking-widest" data-testid="text-generated-credential">
                        {newEmployeePin || newManagerPassword}
                      </p>
                    </div>
                    <p className="text-sm text-muted-foreground text-center">
                      {newEmployeePin 
                        ? "Share this PIN with the employee. They will use it to clock in/out." 
                        : "Share this password with the manager. They will use it to log in."}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        className="flex-1"
                        onClick={handleCopyCredential}
                        data-testid="button-copy-credential"
                      >
                        {copiedCredential ? (
                          <>
                            <Check className="h-4 w-4 mr-2" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4 mr-2" />
                            Copy
                          </>
                        )}
                      </Button>
                      <Button onClick={handleCloseDialog} data-testid="button-done">
                        Done
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleCreateEmployee)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="fullName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full Name</FormLabel>
                            <FormControl>
                              <Input placeholder="John Doe" {...field} data-testid="input-full-name" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="username"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Username</FormLabel>
                            <FormControl>
                              <Input placeholder="johndoe" {...field} data-testid="input-username" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="role"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Role</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger data-testid="select-role">
                                  <SelectValue placeholder="Select role" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="employee">Employee</SelectItem>
                                <SelectItem value="manager">Manager</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {watchedRole === "manager" && (
                        <FormField
                          control={form.control}
                          name="email"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Email (required for managers)</FormLabel>
                              <FormControl>
                                <Input type="email" placeholder="john@company.com" {...field} data-testid="input-email" />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}

                      <FormField
                        control={form.control}
                        name="jobTitle"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Job Title</FormLabel>
                            <FormControl>
                              <Input placeholder="Barista, Server, etc." {...field} data-testid="input-job-title" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      {skillRoles.length > 0 && (
                        <div className="space-y-2">
                          <FormLabel>Skills / Roles</FormLabel>
                          <div className="flex flex-wrap gap-2">
                            {skillRoles.map((role) => (
                              <Badge
                                key={role.id}
                                variant={selectedEmployeeSkillRoles.includes(role.id) ? "default" : "outline"}
                                className="cursor-pointer"
                                style={{
                                  backgroundColor: selectedEmployeeSkillRoles.includes(role.id) ? (role.color || undefined) : "transparent",
                                  borderColor: role.color || undefined,
                                  color: selectedEmployeeSkillRoles.includes(role.id) ? "white" : (role.color || undefined),
                                }}
                                onClick={() => toggleSkillRole(role.id)}
                                data-testid={`badge-skill-role-${role.id}`}
                              >
                                {role.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      <Button
                        type="submit"
                        className="w-full"
                        disabled={createEmployeeMutation.isPending}
                        data-testid="button-submit-employee"
                      >
                        {createEmployeeMutation.isPending ? "Creating..." : "Create Account"}
                      </Button>
                    </form>
                  </Form>
                )}
              </DialogContent>
            </Dialog>
          )}
        </div>

        {filteredEmployees.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No team members found"
            description={searchQuery ? "Try a different search term." : "Add your first team member to get started."}
          />
        ) : (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Team Members</CardTitle>
              <CardDescription>
                {filteredEmployees.length} {filteredEmployees.length === 1 ? "member" : "members"}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden md:table-cell">Job Title</TableHead>
                    <TableHead className="hidden sm:table-cell">Role</TableHead>
                    <TableHead className="hidden lg:table-cell">Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEmployees.map((emp) => (
                    <TableRow 
                      key={emp.id} 
                      className="cursor-pointer hover-elevate"
                      onClick={() => setLocation(`/admin/employees/${emp.id}`)}
                      data-testid={`row-employee-${emp.id}`}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-8 w-8">
                            <AvatarImage src={emp.profilePictureUrl || undefined} />
                            <AvatarFallback className="text-xs">
                              {getInitials(emp.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">{emp.fullName}</p>
                            <p className="text-xs text-muted-foreground">@{emp.username}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {emp.jobTitle || "-"}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge variant={emp.role === "manager" ? "default" : "secondary"}>
                          {emp.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <Badge variant={emp.isActive ? "default" : "outline"}>
                          {emp.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLocation(`/admin/employees/${emp.id}`);
                          }}
                          data-testid={`button-view-employee-${emp.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>
    </AdminLayout>
  );
}
