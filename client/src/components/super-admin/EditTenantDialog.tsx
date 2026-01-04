import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { Tenant, User } from "@shared/schema";

const editTenantSchema = z.object({
  name: z.string().min(1, "Company name is required"),
  subscriptionStatus: z.enum(["active", "trial", "suspended", "cancelled"]),
  adminEmail: z.string().email("Valid admin email is required"),
  adminPassword: z.string().min(6, "Password must be at least 6 characters").optional().or(z.literal("")),
  adminFullName: z.string().min(1, "Admin full name is required"),
});

type EditTenantForm = z.infer<typeof editTenantSchema>;

interface EditTenantDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenant: Tenant | null;
  onClose: () => void;
}

export function EditTenantDialog({ open, onOpenChange, tenant, onClose }: EditTenantDialogProps) {
  const { toast } = useToast();

  const { data: tenantAdmin } = useQuery<User>({
    queryKey: ["/api/tenants", tenant?.id, "admin"],
    enabled: !!tenant,
    queryFn: async () => {
      const response = await fetch(`/api/tenants/${tenant?.id}/admin`);
      if (!response.ok) throw new Error("Failed to fetch admin");
      return response.json();
    },
  });

  const form = useForm<EditTenantForm>({
    resolver: zodResolver(editTenantSchema),
    defaultValues: {
      name: "",
      subscriptionStatus: "trial",
      adminEmail: "",
      adminPassword: "",
      adminFullName: "",
    },
  });

  const updateTenantMutation = useMutation({
    mutationFn: async (data: EditTenantForm) => {
      if (!tenant) throw new Error("No tenant selected");
      
      await apiRequest("PATCH", `/api/tenants/${tenant.id}`, {
        name: data.name,
        subscriptionStatus: data.subscriptionStatus,
      });
      
      await apiRequest("PATCH", `/api/tenants/${tenant.id}/admin`, {
        email: data.adminEmail,
        password: data.adminPassword || undefined,
        fullName: data.adminFullName,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tenants"] });
      onOpenChange(false);
      onClose();
      toast({
        title: "Tenant updated",
        description: "The tenant has been updated successfully.",
      });
      form.reset();
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update tenant. Please try again.",
        variant: "destructive",
      });
    },
  });

  useEffect(() => {
    if (tenant && tenantAdmin) {
      form.reset({
        name: tenant.name,
        subscriptionStatus: tenant.subscriptionStatus as "active" | "trial" | "suspended" | "cancelled",
        adminEmail: tenantAdmin.email || "",
        adminPassword: "",
        adminFullName: tenantAdmin.fullName,
      });
    }
  }, [tenant, tenantAdmin, form]);

  const handleOpenChange = (newOpen: boolean) => {
    onOpenChange(newOpen);
    if (!newOpen) {
      onClose();
      form.reset();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Tenant</DialogTitle>
          <DialogDescription>
            Update tenant information and admin account
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit((data) => updateTenantMutation.mutate(data))} className="space-y-4">
            <FormField
              control={form.control}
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
              control={form.control}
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
                  control={form.control}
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
                  control={form.control}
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
                  control={form.control}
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
  );
}
