import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { shiftTemplateSchema, presetColors, type ShiftTemplateForm, type ShiftTemplate, type SkillRole } from "./types";
import { useEffect } from "react";

interface ShiftRuleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTemplate: ShiftTemplate | null;
  skillRoles?: SkillRole[];
  onSubmit: (data: ShiftTemplateForm) => void;
  isPending: boolean;
}

export function ShiftRuleFormDialog({
  open,
  onOpenChange,
  editingTemplate,
  skillRoles,
  onSubmit,
  isPending,
}: ShiftRuleFormDialogProps) {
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

  useEffect(() => {
    if (editingTemplate) {
      form.reset({
        name: editingTemplate.name,
        startTime: editingTemplate.startTime,
        endTime: editingTemplate.endTime,
        defaultRoleId: editingTemplate.defaultRoleId || null,
        color: editingTemplate.color || "#6366f1",
      });
    } else {
      form.reset({
        name: "",
        startTime: "09:00",
        endTime: "17:00",
        defaultRoleId: null,
        color: "#6366f1",
      });
    }
  }, [editingTemplate, form]);

  const handleSubmit = (data: ShiftTemplateForm) => {
    onSubmit(data);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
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
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={isPending}
                data-testid="button-save-shift-template"
              >
                {isPending ? "Saving..." : editingTemplate ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
