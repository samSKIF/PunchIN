import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Users, Plus, LogOut, Search, Clock, Copy, Check, MapPin, Building, UserCog, Pencil, RefreshCw } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { ActiveBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { User } from "@shared/schema";

const createEmployeeSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.enum(["employee", "manager"]),
});

type CreateEmployeeForm = z.infer<typeof createEmployeeSchema>;

const editEmployeeSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  username: z.string().min(3, "Username must be at least 3 characters"),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  role: z.enum(["employee", "manager"]),
});

type EditEmployeeForm = z.infer<typeof editEmployeeSchema>;

interface EmployeeWithPin extends User {
  generatedPin?: string;
}

export default function TenantAdminDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, logout } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<User | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [newEmployeePin, setNewEmployeePin] = useState<string | null>(null);
  const [regeneratedPin, setRegeneratedPin] = useState<string | null>(null);
  const [copiedPin, setCopiedPin] = useState(false);

  const { data: employees, isLoading } = useQuery<User[]>({
    queryKey: ["/api/employees"],
  });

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
      setNewEmployeePin(data.generatedPin);
      toast({
        title: "Employee created",
        description: "The new employee has been added successfully.",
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
    },
  });

  useEffect(() => {
    if (selectedEmployee && isEditDialogOpen) {
      editForm.reset({
        fullName: selectedEmployee.fullName,
        username: selectedEmployee.username,
        email: selectedEmployee.email || "",
        phone: selectedEmployee.phone || "",
        role: selectedEmployee.role as "employee" | "manager",
      });
    }
  }, [selectedEmployee, isEditDialogOpen]);

  const updateEmployeeMutation = useMutation({
    mutationFn: async (data: EditEmployeeForm & { id: string; regeneratePin?: boolean }) => {
      const { id, ...updateData } = data;
      const response = await apiRequest("PATCH", `/api/employees/${id}`, {
        ...updateData,
        canManageSchedules: updateData.role === "manager",
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to update employee");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      if (data.generatedPin) {
        setRegeneratedPin(data.generatedPin);
      } else {
        setIsEditDialogOpen(false);
        setSelectedEmployee(null);
        toast({
          title: "Employee updated",
          description: "The employee has been updated successfully.",
        });
      }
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
    mutationFn: async (id: string) => {
      const response = await apiRequest("PATCH", `/api/employees/${id}`, {
        regeneratePin: true,
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to regenerate PIN");
      }
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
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
    setCopiedPin(false);
  };

  const handleCloseEditDialog = () => {
    setIsEditDialogOpen(false);
    setSelectedEmployee(null);
    setRegeneratedPin(null);
    setCopiedPin(false);
    editForm.reset();
  };

  const handleEditEmployee = (employee: User) => {
    setSelectedEmployee(employee);
    setRegeneratedPin(null);
    setIsEditDialogOpen(true);
  };

  const handleCopyPin = async () => {
    const pin = newEmployeePin || regeneratedPin;
    if (pin) {
      await navigator.clipboard.writeText(pin);
      setCopiedPin(true);
      setTimeout(() => setCopiedPin(false), 2000);
    }
  };

  const filteredEmployees = employees?.filter((employee) =>
    employee.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    employee.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background border-b">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">WorkPunch</span>
            <span className="text-xs bg-accent text-accent-foreground px-2 py-0.5 rounded-md font-medium">
              Admin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground hidden md:block">
              {user?.fullName}
            </span>
            <ThemeToggle />
            <Button variant="ghost" size="icon" onClick={handleLogout} data-testid="button-logout">
              <LogOut className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold" data-testid="text-page-title">
              Employee Management
            </h1>
            <p className="text-muted-foreground mt-1">
              Manage your team members and their access
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button 
              variant="outline" 
              onClick={() => window.location.href = "/admin/departments"}
              data-testid="button-manage-departments"
            >
              <Building className="h-4 w-4 mr-2" />
              Departments
            </Button>
            <Button 
              variant="outline" 
              onClick={() => window.location.href = "/admin/locations"}
              data-testid="button-manage-locations"
            >
              <MapPin className="h-4 w-4 mr-2" />
              Locations
            </Button>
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
            <DialogContent className="max-w-md">
              {newEmployeePin ? (
                <>
                  <DialogHeader>
                    <DialogTitle>Employee Created Successfully</DialogTitle>
                    <DialogDescription>
                      Save this PIN code - it won't be shown again
                    </DialogDescription>
                  </DialogHeader>
                  <div className="py-6">
                    <div className="bg-muted rounded-lg p-6 text-center">
                      <p className="text-sm text-muted-foreground mb-2">Employee PIN Code</p>
                      <div className="flex items-center justify-center gap-2">
                        <p className="text-4xl font-mono font-bold tracking-widest" data-testid="text-generated-pin">
                          {newEmployeePin}
                        </p>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={handleCopyPin}
                          data-testid="button-copy-pin"
                        >
                          {copiedPin ? (
                            <Check className="h-5 w-5 text-green-500" />
                          ) : (
                            <Copy className="h-5 w-5" />
                          )}
                        </Button>
                      </div>
                    </div>
                    <p className="text-sm text-muted-foreground text-center mt-4">
                      Share this PIN with the employee for kiosk login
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
                    <form onSubmit={form.handleSubmit((data) => createEmployeeMutation.mutate(data))} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="fullName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full Name</FormLabel>
                            <FormControl>
                              <Input placeholder="John Smith" {...field} data-testid="input-employee-fullname" />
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
                              <Input placeholder="jsmith" {...field} data-testid="input-employee-username" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email (Optional)</FormLabel>
                            <FormControl>
                              <Input type="email" placeholder="john@example.com" {...field} data-testid="input-employee-email" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone (Optional)</FormLabel>
                            <FormControl>
                              <Input placeholder="+1 555 123 4567" {...field} data-testid="input-employee-phone" />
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
                                <SelectTrigger data-testid="select-employee-role">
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
                            <p className="text-xs text-muted-foreground">
                              Managers can view and manage employees in their department
                            </p>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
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
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Employees</CardDescription>
              <CardTitle className="text-4xl font-bold" data-testid="stat-total-employees">
                {stats.total}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Active Employees</CardDescription>
              <CardTitle className="text-4xl font-bold text-green-600" data-testid="stat-active-employees">
                {stats.active}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search employees..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-employees"
          />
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
                  <TableHead className="hidden md:table-cell">Contact</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[80px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEmployees.map((employee) => (
                  <TableRow key={employee.id} data-testid={`row-employee-${employee.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar>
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
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleEditEmployee(employee)}
                        data-testid={`button-edit-employee-${employee.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : (
          <EmptyState
            icon={Users}
            title="No employees yet"
            description="Add your first employee to start tracking time"
            actionLabel="Add Employee"
            onAction={() => setIsDialogOpen(true)}
          />
        )}
      </main>

      <Dialog open={isEditDialogOpen} onOpenChange={(open) => !open && handleCloseEditDialog()}>
        <DialogContent className="max-w-md">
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
                  onClick={handleCopyPin}
                  data-testid="button-copy-regenerated-pin"
                >
                  {copiedPin ? (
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
                    updateEmployeeMutation.mutate({ ...data, id: selectedEmployee.id });
                  }
                })}
                className="space-y-4"
              >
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
                      <FormLabel>Email (Optional)</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="john@example.com" {...field} data-testid="input-edit-email" />
                      </FormControl>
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
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Role</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-role">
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
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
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
