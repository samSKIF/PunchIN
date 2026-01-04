import { useForm, useFieldArray } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Plus, Trash2 } from "lucide-react";
import { useEffect } from "react";
import { shiftTemplateSchema, presetColors, daysOfWeekOptions, type ShiftTemplateForm, type ShiftTemplateWithRequirements, type SkillRole, type Location } from "./types";

interface ShiftRuleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTemplate: ShiftTemplateWithRequirements | null;
  skillRoles?: SkillRole[];
  locations?: Location[];
  onSubmit: (data: ShiftTemplateForm) => void;
  isPending: boolean;
}

export function ShiftRuleFormDialog({
  open,
  onOpenChange,
  editingTemplate,
  skillRoles,
  locations,
  onSubmit,
  isPending,
}: ShiftRuleFormDialogProps) {
  const form = useForm<ShiftTemplateForm>({
    resolver: zodResolver(shiftTemplateSchema),
    defaultValues: {
      name: "",
      startTime: "09:00",
      endTime: "17:00",
      daysOfWeek: null,
      locationId: null,
      color: "#6366f1",
      isActive: true,
      requirements: [],
    },
  });

  const { fields, append, remove } = useFieldArray({ control: form.control, name: "requirements" });

  useEffect(() => {
    if (editingTemplate) {
      form.reset({
        name: editingTemplate.name,
        startTime: editingTemplate.startTime,
        endTime: editingTemplate.endTime,
        daysOfWeek: editingTemplate.daysOfWeek ?? null,
        locationId: editingTemplate.locationId || null,
        color: editingTemplate.color || "#6366f1",
        isActive: editingTemplate.isActive ?? true,
        requirements: editingTemplate.requirements?.map((r) => ({
          skillRoleId: r.skillRoleId,
          requiredCount: r.requiredCount,
          priority: r.priority,
        })) ?? [],
      });
    } else {
      form.reset({
        name: "",
        startTime: "09:00",
        endTime: "17:00",
        daysOfWeek: null,
        locationId: null,
        color: "#6366f1",
        isActive: true,
        requirements: [],
      });
    }
  }, [editingTemplate, form, open]);

  const handleSubmit = (data: ShiftTemplateForm) => {
    onSubmit(data);
  };

  const selectedDays = form.watch("daysOfWeek") || [];

  const toggleDay = (day: string) => {
    const current = form.getValues("daysOfWeek") || [];
    if (current.includes(day)) {
      form.setValue("daysOfWeek", current.filter((d) => d !== day));
    } else {
      form.setValue("daysOfWeek", [...current, day]);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editingTemplate ? "Edit Shift Template" : "Add Shift Template"}</DialogTitle>
          <DialogDescription>
            {editingTemplate ? "Update the shift template details" : "Create a reusable shift template for scheduling"}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem>
                <FormLabel>Shift Name</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., Morning Shift" {...field} data-testid="input-shift-name" />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="startTime" render={({ field }) => (
                <FormItem>
                  <FormLabel>Start Time</FormLabel>
                  <FormControl>
                    <Input type="time" {...field} data-testid="input-shift-start-time" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="endTime" render={({ field }) => (
                <FormItem>
                  <FormLabel>End Time</FormLabel>
                  <FormControl>
                    <Input type="time" {...field} data-testid="input-shift-end-time" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>

            <FormItem>
              <FormLabel>Days of Week</FormLabel>
              <div className="flex flex-wrap gap-2">
                {daysOfWeekOptions.map((day) => (
                  <Button
                    key={day.value}
                    type="button"
                    size="sm"
                    variant={selectedDays.includes(day.value) ? "default" : "outline"}
                    onClick={() => toggleDay(day.value)}
                    data-testid={`day-${day.value}`}
                  >
                    {day.label}
                  </Button>
                ))}
              </div>
              <FormDescription>Leave empty for all days</FormDescription>
            </FormItem>

            {locations && locations.length > 0 && (
              <FormField control={form.control} name="locationId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Location (Optional)</FormLabel>
                  <FormControl>
                    <Select value={field.value || "all"} onValueChange={(v) => field.onChange(v === "all" ? null : v)}>
                      <SelectTrigger data-testid="select-location">
                        <SelectValue placeholder="All locations" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All locations</SelectItem>
                        {locations.map((loc) => (
                          <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            <FormField control={form.control} name="color" render={({ field }) => (
              <FormItem>
                <FormLabel>Color</FormLabel>
                <FormControl>
                  <div className="flex items-center gap-2 flex-wrap">
                    {presetColors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        className={`h-7 w-7 rounded-full transition-all ${field.value === color ? "ring-2 ring-offset-2 ring-primary scale-110" : ""}`}
                        style={{ backgroundColor: color }}
                        onClick={() => field.onChange(color)}
                        data-testid={`color-${color.replace("#", "")}`}
                      />
                    ))}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />

            {skillRoles && skillRoles.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <FormLabel>Skill Requirements</FormLabel>
                  <Button type="button" size="sm" variant="outline" onClick={() => append({ skillRoleId: "", requiredCount: 1, priority: 1 })} data-testid="button-add-requirement">
                    <Plus className="h-4 w-4 mr-1" />Add
                  </Button>
                </div>
                {fields.length === 0 && (
                  <p className="text-sm text-muted-foreground">No requirements yet. Add skills needed for this shift.</p>
                )}
                {fields.map((field, index) => (
                  <div key={field.id} className="flex items-end gap-2 p-3 rounded-md bg-muted/50">
                    <FormField control={form.control} name={`requirements.${index}.skillRoleId`} render={({ field }) => (
                      <FormItem className="flex-1">
                        <FormLabel className="text-xs">Skill</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <SelectTrigger data-testid={`select-skill-${index}`}>
                            <SelectValue placeholder="Select skill" />
                          </SelectTrigger>
                          <SelectContent>
                            {skillRoles.map((sr) => (
                              <SelectItem key={sr.id} value={sr.id}>{sr.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={form.control} name={`requirements.${index}.requiredCount`} render={({ field }) => (
                      <FormItem className="w-20">
                        <FormLabel className="text-xs">Count</FormLabel>
                        <FormControl>
                          <Input type="number" min={1} {...field} onChange={(e) => field.onChange(parseInt(e.target.value) || 1)} data-testid={`input-count-${index}`} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <Button type="button" size="icon" variant="ghost" onClick={() => remove(index)} data-testid={`button-remove-requirement-${index}`}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit" disabled={isPending} data-testid="button-save-shift-template">
                {isPending ? "Saving..." : editingTemplate ? "Update" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
