import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowLeft, Plus, Users, Pencil, Trash2, UserCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoadingSpinner } from "@/components/loading-spinner";
import { EmptyState } from "@/components/empty-state";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Department, User } from "@shared/schema";

interface DepartmentWithManager extends Department {
  manager: User | null;
}

interface EmployeeWithDepartment extends User {
  department: Department | null;
}

const departmentSchema = z.object({
  name: z.string().min(1, "Department name is required"),
  managerId: z.string().optional(),
});

type DepartmentForm = z.infer<typeof departmentSchema>;

export default function DepartmentsPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingDepartment, setEditingDepartment] = useState<DepartmentWithManager | null>(null);
  
  const isAdmin = user?.role === "tenant_admin";

  const { data: departments, isLoading: isLoadingDepartments } = useQuery<DepartmentWithManager[]>({
    queryKey: ["/api/departments"],
  });

  const { data: employees, isLoading: isLoadingEmployees } = useQuery<EmployeeWithDepartment[]>({
    queryKey: ["/api/employees"],
  });

  const form = useForm<DepartmentForm>({
    resolver: zodResolver(departmentSchema),
    defaultValues: {
      name: "",
      managerId: "",
    },
  });

  const createDepartmentMutation = useMutation({
    mutationFn: async (data: DepartmentForm) => {
      const response = await apiRequest("POST", "/api/departments", {
        ...data,
        managerId: data.managerId || null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/departments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Department created",
        description: "The department has been created successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create department. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateDepartmentMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: DepartmentForm }) => {
      const response = await apiRequest("PATCH", `/api/departments/${id}`, {
        ...data,
        managerId: data.managerId || null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/departments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      handleCloseDialog();
      toast({
        title: "Department updated",
        description: "The department has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update department. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteDepartmentMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/departments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/departments"] });
      toast({
        title: "Department deleted",
        description: "The department has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete department. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleEditDepartment = (department: DepartmentWithManager) => {
    setEditingDepartment(department);
    form.reset({
      name: department.name,
      managerId: department.managerId || "",
    });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingDepartment(null);
    form.reset();
  };

  const onSubmit = (data: DepartmentForm) => {
    if (editingDepartment) {
      updateDepartmentMutation.mutate({ id: editingDepartment.id, data });
    } else {
      createDepartmentMutation.mutate(data);
    }
  };

  const getEmployeeCount = (departmentId: string) => {
    return employees?.filter(e => e.departmentId === departmentId).length || 0;
  };

  const isLoading = isLoadingDepartments || isLoadingEmployees;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background border-b">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setLocation("/admin")} data-testid="button-back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold">Departments</h1>
              <p className="text-sm text-muted-foreground">Manage your company teams</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <p className="text-muted-foreground">
              {departments?.length || 0} department{(departments?.length || 0) !== 1 ? "s" : ""}
            </p>
          </div>
          {isAdmin && (
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            if (!open) handleCloseDialog();
            else setIsDialogOpen(true);
          }}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-department">
                <Plus className="h-4 w-4 mr-2" />
                Add Department
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingDepartment ? "Edit Department" : "Add Department"}</DialogTitle>
                <DialogDescription>
                  {editingDepartment 
                    ? "Update the department details" 
                    : "Create a new team or department in your company"}
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department Name</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="e.g., Kitchen, Front Desk, Sales" 
                            {...field} 
                            data-testid="input-department-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="managerId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Department Manager (Optional)</FormLabel>
                        <Select 
                          onValueChange={(value) => field.onChange(value === "none" ? "" : value)} 
                          value={field.value || "none"}
                        >
                          <FormControl>
                            <SelectTrigger data-testid="select-manager">
                              <SelectValue placeholder="Select a manager" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none">No Manager</SelectItem>
                            {employees?.map((emp) => (
                              <SelectItem key={emp.id} value={emp.id}>
                                {emp.fullName} {emp.jobTitle ? `(${emp.jobTitle})` : ""}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Selecting a manager will give them the Manager role
                        </p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={handleCloseDialog}>
                      Cancel
                    </Button>
                    <Button 
                      type="submit" 
                      disabled={createDepartmentMutation.isPending || updateDepartmentMutation.isPending}
                      data-testid="button-save-department"
                    >
                      {(createDepartmentMutation.isPending || updateDepartmentMutation.isPending) 
                        ? "Saving..." 
                        : editingDepartment ? "Update" : "Create"}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
          )}
        </div>

        {isLoading ? (
          <LoadingSpinner className="py-12" />
        ) : departments && departments.length > 0 ? (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department</TableHead>
                  <TableHead>Manager</TableHead>
                  <TableHead className="text-center">Employees</TableHead>
                  {isAdmin && <TableHead className="w-[100px]">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {departments.map((department) => (
                  <TableRow key={department.id} data-testid={`row-department-${department.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center">
                          <Users className="h-4 w-4 text-primary" />
                        </div>
                        <span className="font-medium">{department.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {department.manager ? (
                        <div className="flex items-center gap-2">
                          <UserCircle className="h-4 w-4 text-muted-foreground" />
                          <span>{department.manager.fullName}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">No manager</span>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="font-medium">{getEmployeeCount(department.id)}</span>
                    </TableCell>
                    {isAdmin && (
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEditDepartment(department)}
                          data-testid={`button-edit-department-${department.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteDepartmentMutation.mutate(department.id)}
                          data-testid={`button-delete-department-${department.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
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
            title="No departments yet"
            description={isAdmin ? "Create departments to organize your employees into teams" : "No departments available to view"}
            actionLabel={isAdmin ? "Add Department" : undefined}
            onAction={isAdmin ? () => setIsDialogOpen(true) : undefined}
          />
        )}
      </main>
    </div>
  );
}
