import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowLeft, Plus, Tag, Pencil, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle } from "@/components/theme-toggle";
import { LoadingSpinner } from "@/components/loading-spinner";
import { EmptyState } from "@/components/empty-state";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SkillRole } from "@shared/schema";

const skillRoleSchema = z.object({
  name: z.string().min(1, "Role name is required"),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid color format").optional(),
});

type SkillRoleForm = z.infer<typeof skillRoleSchema>;

const presetColors = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
];

export default function SkillRolesPage() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<SkillRole | null>(null);
  
  const isAdmin = user?.role === "tenant_admin";

  const { data: skillRoles, isLoading } = useQuery<SkillRole[]>({
    queryKey: ["/api/skill-roles"],
  });

  const form = useForm<SkillRoleForm>({
    resolver: zodResolver(skillRoleSchema),
    defaultValues: {
      name: "",
      description: "",
      color: "#6366f1",
    },
  });

  const createRoleMutation = useMutation({
    mutationFn: async (data: SkillRoleForm) => {
      const response = await apiRequest("POST", "/api/skill-roles", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-roles"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Role created",
        description: "The skill role has been created successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create role. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: SkillRoleForm }) => {
      const response = await apiRequest("PATCH", `/api/skill-roles/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-roles"] });
      handleCloseDialog();
      toast({
        title: "Role updated",
        description: "The skill role has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update role. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteRoleMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/skill-roles/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-roles"] });
      toast({
        title: "Role deleted",
        description: "The skill role has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete role. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleEditRole = (role: SkillRole) => {
    setEditingRole(role);
    form.reset({
      name: role.name,
      description: role.description || "",
      color: role.color || "#6366f1",
    });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingRole(null);
    form.reset();
  };

  const onSubmit = (data: SkillRoleForm) => {
    if (editingRole) {
      updateRoleMutation.mutate({ id: editingRole.id, data });
    } else {
      createRoleMutation.mutate(data);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-background border-b">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setLocation("/admin")} data-testid="button-back">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-xl font-bold">Skill Roles</h1>
              <p className="text-sm text-muted-foreground">Manage skills for scheduling</p>
            </div>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <p className="text-muted-foreground">
              {skillRoles?.length || 0} role{(skillRoles?.length || 0) !== 1 ? "s" : ""}
            </p>
          </div>
          {isAdmin && (
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            if (!open) handleCloseDialog();
            else setIsDialogOpen(true);
          }}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-role">
                <Plus className="h-4 w-4 mr-2" />
                Add Role
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingRole ? "Edit Role" : "Add Skill Role"}</DialogTitle>
                <DialogDescription>
                  {editingRole 
                    ? "Update the role details" 
                    : "Create a new skill role that can be assigned to employees"}
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role Name</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="e.g., Barista, Cashier, Cook" 
                            {...field} 
                            data-testid="input-role-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Description (Optional)</FormLabel>
                        <FormControl>
                          <Textarea 
                            placeholder="Describe the responsibilities for this role" 
                            {...field} 
                            data-testid="input-role-description"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="color"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Color</FormLabel>
                        <FormControl>
                          <div className="flex items-center gap-2 flex-wrap">
                            {presetColors.map((color) => (
                              <button
                                key={color}
                                type="button"
                                className={`h-8 w-8 rounded-full transition-all ${
                                  field.value === color 
                                    ? "ring-2 ring-offset-2 ring-primary scale-110" 
                                    : "hover:scale-110"
                                }`}
                                style={{ backgroundColor: color }}
                                onClick={() => field.onChange(color)}
                                data-testid={`color-${color.replace("#", "")}`}
                              />
                            ))}
                            <Input
                              type="color"
                              value={field.value}
                              onChange={(e) => field.onChange(e.target.value)}
                              className="w-10 h-8 p-0 border-0 cursor-pointer"
                              data-testid="input-role-color"
                            />
                          </div>
                        </FormControl>
                        <FormDescription>
                          Choose a color to identify this role
                        </FormDescription>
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
                      disabled={createRoleMutation.isPending || updateRoleMutation.isPending}
                      data-testid="button-save-role"
                    >
                      {(createRoleMutation.isPending || updateRoleMutation.isPending) 
                        ? "Saving..." 
                        : editingRole ? "Update" : "Create"}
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
        ) : skillRoles && skillRoles.length > 0 ? (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Role</TableHead>
                  <TableHead>Description</TableHead>
                  {isAdmin && <TableHead className="w-[100px]">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {skillRoles.map((role) => (
                  <TableRow key={role.id} data-testid={`row-role-${role.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div 
                          className="h-9 w-9 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: `${role.color}20` }}
                        >
                          <Tag className="h-4 w-4" style={{ color: role.color || "#6366f1" }} />
                        </div>
                        <Badge 
                          variant="outline" 
                          style={{ 
                            borderColor: role.color || "#6366f1",
                            color: role.color || "#6366f1",
                          }}
                        >
                          {role.name}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-muted-foreground">
                        {role.description || "No description"}
                      </span>
                    </TableCell>
                    {isAdmin && (
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEditRole(role)}
                          data-testid={`button-edit-role-${role.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteRoleMutation.mutate(role.id)}
                          data-testid={`button-delete-role-${role.id}`}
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
            icon={Tag}
            title="No skill roles yet"
            description={isAdmin ? "Create skill roles to assign to employees for scheduling" : "No roles available to view"}
            actionLabel={isAdmin ? "Add Role" : undefined}
            onAction={isAdmin ? () => setIsDialogOpen(true) : undefined}
          />
        )}
      </main>
    </div>
  );
}
