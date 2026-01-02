import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Building2, Plus, LogOut, Search, Clock, Pencil } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { SubscriptionBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/empty-state";
import { LoadingSpinner } from "@/components/loading-spinner";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Tenant, SubscriptionStatus, User } from "@shared/schema";

const createTenantSchema = z.object({
  name: z.string().min(1, "Company name is required"),
  companyCode: z.string().min(2, "Company code must be at least 2 characters").max(20, "Company code must be at most 20 characters").regex(/^[A-Za-z0-9]+$/, "Company code can only contain letters and numbers"),
  subscriptionStatus: z.enum(["active", "trial", "suspended", "cancelled"]),
  adminEmail: z.string().email("Valid admin email is required"),
  adminPassword: z.string().min(6, "Admin password must be at least 6 characters"),
  adminFullName: z.string().min(1, "Admin full name is required"),
});

type CreateTenantForm = z.infer<typeof createTenantSchema>;

const editTenantSchema = z.object({
  name: z.string().min(1, "Company name is required"),
  subscriptionStatus: z.enum(["active", "trial", "suspended", "cancelled"]),
  adminEmail: z.string().email("Valid admin email is required"),
  adminPassword: z.string().min(6, "Password must be at least 6 characters").optional().or(z.literal("")),
  adminFullName: z.string().min(1, "Admin full name is required"),
});

type EditTenantForm = z.infer<typeof editTenantSchema>;

export default function SuperAdminDashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, logout } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: tenants, isLoading } = useQuery<Tenant[]>({
    queryKey: ["/api/tenants"],
  });

  const { data: tenantAdmin } = useQuery<User>({
    queryKey: ["/api/tenants", editingTenant?.id, "admin"],
    enabled: !!editingTenant,
    queryFn: async () => {
      const response = await fetch(`/api/tenants/${editingTenant?.id}/admin`);
      if (!response.ok) throw new Error("Failed to fetch admin");
      return response.json();
    },
  });

  const createTenantMutation = useMutation({
    mutationFn: async (data: CreateTenantForm) => {
      const response = await apiRequest("POST", "/api/tenants", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tenants"] });
      setIsDialogOpen(false);
      toast({
        title: "Tenant created",
        description: "The new tenant has been created successfully.",
      });
      form.reset();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create tenant. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateTenantMutation = useMutation({
    mutationFn: async (data: EditTenantForm) => {
      if (!editingTenant) throw new Error("No tenant selected");
      
      await apiRequest("PATCH", `/api/tenants/${editingTenant.id}`, {
        name: data.name,
        subscriptionStatus: data.subscriptionStatus,
      });
      
      await apiRequest("PATCH", `/api/tenants/${editingTenant.id}/admin`, {
        email: data.adminEmail,
        password: data.adminPassword || undefined,
        fullName: data.adminFullName,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tenants"] });
      setIsEditDialogOpen(false);
      setEditingTenant(null);
      toast({
        title: "Tenant updated",
        description: "The tenant has been updated successfully.",
      });
      editForm.reset();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update tenant. Please try again.",
        variant: "destructive",
      });
    },
  });

  const form = useForm<CreateTenantForm>({
    resolver: zodResolver(createTenantSchema),
    defaultValues: {
      name: "",
      companyCode: "",
      subscriptionStatus: "trial",
      adminEmail: "",
      adminPassword: "",
      adminFullName: "",
    },
  });

  const editForm = useForm<EditTenantForm>({
    resolver: zodResolver(editTenantSchema),
    defaultValues: {
      name: "",
      subscriptionStatus: "trial",
      adminEmail: "",
      adminPassword: "",
      adminFullName: "",
    },
  });

  const handleEditTenant = (tenant: Tenant) => {
    setEditingTenant(tenant);
    setIsEditDialogOpen(true);
  };

  // Update edit form when tenant admin data loads
  useEffect(() => {
    if (editingTenant && tenantAdmin) {
      editForm.reset({
        name: editingTenant.name,
        subscriptionStatus: editingTenant.subscriptionStatus as "active" | "trial" | "suspended" | "cancelled",
        adminEmail: tenantAdmin.email || "",
        adminPassword: "",
        adminFullName: tenantAdmin.fullName,
      });
    }
  }, [editingTenant, tenantAdmin, editForm]);

  const handleLogout = () => {
    logout();
    setLocation("/");
  };

  const filteredTenants = tenants?.filter((tenant) =>
    tenant.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    total: tenants?.length || 0,
    active: tenants?.filter((t) => t.subscriptionStatus === "active").length || 0,
    trial: tenants?.filter((t) => t.subscriptionStatus === "trial").length || 0,
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background border-b">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold">PunchPlex</span>
            <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded-md font-medium">
              Super Admin
            </span>
          </div>
          <div className="flex items-center gap-2">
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
              Tenant Management
            </h1>
            <p className="text-muted-foreground mt-1">
              Manage all companies using PunchPlex
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-tenant">
                <Plus className="h-4 w-4 mr-2" />
                Create Tenant
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Create New Tenant</DialogTitle>
                <DialogDescription>
                  Add a new company and create their admin account
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit((data) => createTenantMutation.mutate(data))} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Acme Inc." {...field} data-testid="input-tenant-name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="companyCode"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company Code</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="ACME" 
                            {...field} 
                            onChange={(e) => field.onChange(e.target.value.toUpperCase())}
                            data-testid="input-company-code" 
                          />
                        </FormControl>
                        <p className="text-xs text-muted-foreground">Used for employee login (letters and numbers only)</p>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="subscriptionStatus"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Subscription Status</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger data-testid="select-subscription-status">
                              <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="trial">Trial</SelectItem>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="suspended">Suspended</SelectItem>
                            <SelectItem value="cancelled">Cancelled</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="border-t pt-4">
                    <p className="text-sm font-medium mb-4">Tenant Admin Account</p>
                    <div className="space-y-4">
                      <FormField
                        control={form.control}
                        name="adminFullName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admin Full Name</FormLabel>
                            <FormControl>
                              <Input placeholder="John Doe" {...field} data-testid="input-admin-fullname" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="adminEmail"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admin Email</FormLabel>
                            <FormControl>
                              <Input type="email" placeholder="admin@company.com" {...field} data-testid="input-admin-email" />
                            </FormControl>
                            <p className="text-xs text-muted-foreground">Used for admin login (must be unique)</p>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="adminPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admin Password</FormLabel>
                            <FormControl>
                              <Input type="password" placeholder="Create password" {...field} data-testid="input-admin-password" />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={createTenantMutation.isPending}
                    data-testid="button-submit-tenant"
                  >
                    {createTenantMutation.isPending ? "Creating..." : "Create Tenant"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Tenants</CardDescription>
              <CardTitle className="text-4xl font-bold" data-testid="stat-total-tenants">
                {stats.total}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Active Subscriptions</CardDescription>
              <CardTitle className="text-4xl font-bold text-green-600" data-testid="stat-active-tenants">
                {stats.active}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Trial Accounts</CardDescription>
              <CardTitle className="text-4xl font-bold text-blue-600" data-testid="stat-trial-tenants">
                {stats.trial}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tenants..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-tenants"
          />
        </div>

        {isLoading ? (
          <LoadingSpinner className="py-12" />
        ) : filteredTenants && filteredTenants.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTenants.map((tenant) => (
              <Card key={tenant.id} className="hover-elevate" data-testid={`card-tenant-${tenant.id}`}>
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Building2 className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-lg" data-testid={`text-tenant-name-${tenant.id}`}>
                          {tenant.name}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Code: <span className="font-mono font-semibold">{tenant.companyCode}</span> | Created {new Date(tenant.createdAt).toLocaleDateString()}
                        </CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <SubscriptionBadge status={tenant.subscriptionStatus as SubscriptionStatus} />
                      <Button 
                        size="icon" 
                        variant="ghost" 
                        onClick={() => handleEditTenant(tenant)}
                        data-testid={`button-edit-tenant-${tenant.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={Building2}
            title="No tenants yet"
            description="Create your first tenant to get started with PunchPlex"
            actionLabel="Create Tenant"
            onAction={() => setIsDialogOpen(true)}
          />
        )}

        <Dialog open={isEditDialogOpen} onOpenChange={(open) => {
          setIsEditDialogOpen(open);
          if (!open) {
            setEditingTenant(null);
            editForm.reset();
          }
        }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Edit Tenant</DialogTitle>
              <DialogDescription>
                Update tenant information and admin account
              </DialogDescription>
            </DialogHeader>
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit((data) => updateTenantMutation.mutate(data))} className="space-y-4">
                <FormField
                  control={editForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Acme Inc." {...field} data-testid="input-edit-tenant-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={editForm.control}
                  name="subscriptionStatus"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Subscription Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-edit-subscription-status">
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="trial">Trial</SelectItem>
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="suspended">Suspended</SelectItem>
                          <SelectItem value="cancelled">Cancelled</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="border-t pt-4">
                  <p className="text-sm font-medium mb-4">Tenant Admin Account</p>
                  <div className="space-y-4">
                    <FormField
                      control={editForm.control}
                      name="adminFullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Admin Full Name</FormLabel>
                          <FormControl>
                            <Input placeholder="John Doe" {...field} data-testid="input-edit-admin-fullname" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="adminEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Admin Email</FormLabel>
                          <FormControl>
                            <Input type="email" placeholder="admin@company.com" {...field} data-testid="input-edit-admin-email" />
                          </FormControl>
                          <p className="text-xs text-muted-foreground">Used for admin login (must be unique)</p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="adminPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>New Password (optional)</FormLabel>
                          <FormControl>
                            <Input type="password" placeholder="Leave blank to keep current" {...field} data-testid="input-edit-admin-password" />
                          </FormControl>
                          <p className="text-xs text-muted-foreground">Leave blank to keep current password</p>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                <Button 
                  type="submit" 
                  className="w-full" 
                  disabled={updateTenantMutation.isPending}
                  data-testid="button-submit-edit-tenant"
                >
                  {updateTenantMutation.isPending ? "Updating..." : "Update Tenant"}
                </Button>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
