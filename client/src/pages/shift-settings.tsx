import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Clock, Pencil, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin-layout";
import { LoadingSpinner } from "@/components/loading-spinner";
import { EmptyState } from "@/components/empty-state";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { ShiftTemplate, SkillRole } from "@shared/schema";

const shiftTemplateSchema = z.object({
  name: z.string().min(1, "Shift name is required"),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Invalid time format (HH:MM)"),
  defaultRoleId: z.string().optional().nullable(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid color format").optional(),
});

type ShiftTemplateForm = z.infer<typeof shiftTemplateSchema>;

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

function formatTime12h(time24: string): string {
  const [hours, minutes] = time24.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${minutes.toString().padStart(2, "0")} ${period}`;
}

export default function ShiftSettingsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<ShiftTemplate | null>(null);
  
  const isAdmin = user?.role === "tenant_admin";

  const { data: shiftTemplates, isLoading } = useQuery<ShiftTemplate[]>({
    queryKey: ["/api/shift-templates"],
  });

  const { data: skillRoles } = useQuery<SkillRole[]>({
    queryKey: ["/api/skill-roles"],
  });

  const form = useForm<ShiftTemplateForm>({
    resolver: zodResolver(shiftTemplateSchema),
    defaultValues: {
      name: "",
      startTime: "09:00",
      endTime: "17:00",
      defaultRoleId: null,
      color: "#6366f1",
    },
  });

  const createTemplateMutation = useMutation({
    mutationFn: async (data: ShiftTemplateForm) => {
      const response = await apiRequest("POST", "/api/shift-templates", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shift-templates"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Shift template created",
        description: "The shift template has been created successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error?.message || "Failed to create shift template. Please try again.",
        variant: "destructive",
      });
    },
  });

  const updateTemplateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: ShiftTemplateForm }) => {
      const response = await apiRequest("PATCH", `/api/shift-templates/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shift-templates"] });
      handleCloseDialog();
      toast({
        title: "Shift template updated",
        description: "The shift template has been updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error?.message || "Failed to update shift template. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/shift-templates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/shift-templates"] });
      toast({
        title: "Shift template deleted",
        description: "The shift template has been removed.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete shift template. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleEditTemplate = (template: ShiftTemplate) => {
    setEditingTemplate(template);
    form.reset({
      name: template.name,
      startTime: template.startTime,
      endTime: template.endTime,
      defaultRoleId: template.defaultRoleId || null,
      color: template.color || "#6366f1",
    });
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingTemplate(null);
    form.reset();
  };

  const onSubmit = (data: ShiftTemplateForm) => {
    if (editingTemplate) {
      updateTemplateMutation.mutate({ id: editingTemplate.id, data });
    } else {
      createTemplateMutation.mutate(data);
    }
  };

  const getRoleName = (roleId: string | null) => {
    if (!roleId) return null;
    const role = skillRoles?.find(r => r.id === roleId);
    return role?.name || null;
  };

  if (!isAdmin) {
    return (
      <AdminLayout pageTitle="Shift Settings">
        <div className="max-w-5xl mx-auto px-4 py-8">
          <Card className="p-6">
            <p className="text-muted-foreground">Only administrators can access shift settings.</p>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle="Shift Settings">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-6">
          <div>
            <p className="text-muted-foreground">
              {shiftTemplates?.length || 0} shift template{(shiftTemplates?.length || 0) !== 1 ? "s" : ""}
            </p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            if (!open) handleCloseDialog();
            else setIsDialogOpen(true);
          }}>
            <DialogTrigger asChild>
              <Button data-testid="button-add-shift-template">
                <Plus className="h-4 w-4 mr-2" />
                Add Shift Template
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingTemplate ? "Edit Shift Template" : "Add Shift Template"}</DialogTitle>
                <DialogDescription>
                  {editingTemplate 
                    ? "Update the shift template details" 
                    : "Create a reusable shift template for scheduling"}
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Shift Name</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="e.g., Morning Shift, Dinner Rush" 
                            {...field} 
                            data-testid="input-shift-name"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="startTime"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Start Time</FormLabel>
                          <FormControl>
                            <Input 
                              type="time" 
                              {...field} 
                              data-testid="input-shift-start-time"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="endTime"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>End Time</FormLabel>
                          <FormControl>
                            <Input 
                              type="time" 
                              {...field} 
                              data-testid="input-shift-end-time"
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="defaultRoleId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Default Role (Optional)</FormLabel>
                        <FormControl>
                          <Select 
                            value={field.value || "none"} 
                            onValueChange={(value) => field.onChange(value === "none" ? null : value)}
                          >
                            <SelectTrigger data-testid="select-default-role">
                              <SelectValue placeholder="Select a role" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="none">No default role</SelectItem>
                              {skillRoles?.map((role) => (
                                <SelectItem key={role.id} value={role.id}>
                                  {role.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                        <FormDescription>
                          Pre-fill this role when using this shift template
                        </FormDescription>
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
                              data-testid="input-shift-color"
                            />
                          </div>
                        </FormControl>
                        <FormDescription>
                          Choose a color to identify this shift on the calendar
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
                      disabled={createTemplateMutation.isPending || updateTemplateMutation.isPending}
                      data-testid="button-save-shift-template"
                    >
                      {(createTemplateMutation.isPending || updateTemplateMutation.isPending) 
                        ? "Saving..." 
                        : editingTemplate ? "Update" : "Create"}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <LoadingSpinner className="py-12" />
        ) : shiftTemplates && shiftTemplates.length > 0 ? (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Shift Name</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Default Role</TableHead>
                  <TableHead className="w-[100px]">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shiftTemplates.map((template) => (
                  <TableRow key={template.id} data-testid={`row-shift-template-${template.id}`}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div 
                          className="h-9 w-9 rounded-full flex items-center justify-center"
                          style={{ backgroundColor: `${template.color}20` }}
                        >
                          <Clock className="h-4 w-4" style={{ color: template.color || "#6366f1" }} />
                        </div>
                        <Badge 
                          variant="outline" 
                          style={{ 
                            borderColor: template.color || "#6366f1",
                            color: template.color || "#6366f1",
                          }}
                        >
                          {template.name}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">
                        {formatTime12h(template.startTime)} - {formatTime12h(template.endTime)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-muted-foreground">
                        {getRoleName(template.defaultRoleId) || "None"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEditTemplate(template)}
                          data-testid={`button-edit-shift-template-${template.id}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => deleteTemplateMutation.mutate(template.id)}
                          data-testid={`button-delete-shift-template-${template.id}`}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        ) : (
          <EmptyState
            icon={Clock}
            title="No shift templates yet"
            description="Create shift templates to quickly assign standard shifts to employees"
            actionLabel="Add Shift Template"
            onAction={() => setIsDialogOpen(true)}
          />
        )}
      </div>
    </AdminLayout>
  );
}
