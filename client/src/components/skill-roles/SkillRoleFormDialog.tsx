import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SkillRole } from "@shared/schema";
import { Plus } from "lucide-react";
import { useEffect } from "react";

const skillRoleSchema = z.object({
  name: z.string().min(1, "Role name is required"),
  description: z.string().optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Invalid color format").optional(),
  coverageTargetMode: z.enum(["percentage", "absolute"]),
  coverageTargetValue: z.number().min(1),
}).refine((data) => {
  if (data.coverageTargetMode === "percentage") {
    return data.coverageTargetValue >= 1 && data.coverageTargetValue <= 100;
  }
  return data.coverageTargetValue >= 1;
}, { message: "Percentage must be 1-100, absolute must be at least 1", path: ["coverageTargetValue"] });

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

interface SkillRoleFormDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  editingRole: SkillRole | null;
  onClose: () => void;
}

export function SkillRoleFormDialog({ isOpen, onOpenChange, editingRole, onClose }: SkillRoleFormDialogProps) {
  const { toast } = useToast();

  const form = useForm<SkillRoleForm>({
    resolver: zodResolver(skillRoleSchema),
    defaultValues: {
      name: "",
      description: "",
      color: "#6366f1",
      coverageTargetMode: "percentage",
      coverageTargetValue: 20,
    },
  });

  const targetMode = form.watch("coverageTargetMode");

  useEffect(() => {
    if (editingRole) {
      form.reset({
        name: editingRole.name,
        description: editingRole.description || "",
        color: editingRole.color || "#6366f1",
        coverageTargetMode: (editingRole.coverageTargetMode as "percentage" | "absolute") || "percentage",
        coverageTargetValue: editingRole.coverageTargetValue ?? 20,
      });
    } else {
      form.reset({
        name: "",
        description: "",
        color: "#6366f1",
        coverageTargetMode: "percentage",
        coverageTargetValue: 20,
      });
    }
  }, [editingRole, form]);

  const createRoleMutation = useMutation({
    mutationFn: async (data: SkillRoleForm) => {
      const response = await apiRequest("POST", "/api/skill-roles", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/skill-roles"] });
      onClose();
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
      onClose();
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

  const onSubmit = (data: SkillRoleForm) => {
    if (editingRole) {
      updateRoleMutation.mutate({ id: editingRole.id, data });
    } else {
      createRoleMutation.mutate(data);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => {
      if (!open) onClose();
      else onOpenChange(true);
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
            <div className="space-y-2">
              <FormLabel>Coverage Target</FormLabel>
              <div className="flex items-center gap-2">
                <FormField
                  control={form.control}
                  name="coverageTargetMode"
                  render={({ field }) => (
                    <FormItem className="flex-1">
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-coverage-mode">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="percentage">Percentage of staff</SelectItem>
                          <SelectItem value="absolute">Fixed number</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="coverageTargetValue"
                  render={({ field }) => (
                    <FormItem className="w-24">
                      <FormControl>
                        <Input
                          type="number"
                          min={1}
                          max={targetMode === "percentage" ? 100 : undefined}
                          {...field}
                          onChange={(e) => field.onChange(Number(e.target.value))}
                          data-testid="input-coverage-value"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <span className="text-muted-foreground text-sm">
                  {targetMode === "percentage" ? "%" : "employees"}
                </span>
              </div>
              <FormDescription>
                Set when coverage is considered adequate
              </FormDescription>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>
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
  );
}
