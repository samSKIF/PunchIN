import { format } from "date-fns";
import { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { type User, type SkillRole, type ShiftTemplate } from "@shared/schema";
import { type ScheduleWithRelations, type AvailabilityData } from "./types";
import { formatTime12h, isEmployeeAvailableOnDate, type ShiftFormData } from "./scheduler-utils";

interface ShiftModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  form: UseFormReturn<ShiftFormData>;
  editingShift: ScheduleWithRelations | null;
  selectedCell: { date: Date; userId: string | null; skillRoleId?: string | null } | null;
  availableEmployees: User[];
  filteredSkillRoles: SkillRole[];
  shiftTemplates: ShiftTemplate[] | undefined;
  shiftTimeMode: "template" | "custom";
  setShiftTimeMode: (mode: "template" | "custom") => void;
  availabilityData: AvailabilityData | undefined;
  onSubmit: (data: ShiftFormData) => void;
  onDelete: () => void;
  isCreating: boolean;
  isUpdating: boolean;
  isDeleting: boolean;
}

export function ShiftModal({
  isOpen, onOpenChange, form, editingShift, selectedCell, availableEmployees, filteredSkillRoles,
  shiftTemplates, shiftTimeMode, setShiftTimeMode, availabilityData, onSubmit, onDelete,
  isCreating, isUpdating, isDeleting
}: ShiftModalProps) {
  const renderTimeInputs = () => (
    <div className="grid grid-cols-2 gap-4">
      <FormField control={form.control} name="startTime" render={({ field }) => (
        <FormItem>
          <FormLabel>Start Time</FormLabel>
          <FormControl><Input type="time" {...field} data-testid="input-start-time" /></FormControl>
          <FormMessage />
        </FormItem>
      )} />
      <FormField control={form.control} name="endTime" render={({ field }) => (
        <FormItem>
          <FormLabel>End Time</FormLabel>
          <FormControl><Input type="time" {...field} data-testid="input-end-time" /></FormControl>
          <FormMessage />
        </FormItem>
      )} />
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editingShift ? "Edit Shift" : "New Shift"}</DialogTitle>
          <DialogDescription>
            {selectedCell && format(selectedCell.date, "EEEE, MMMM d, yyyy")}
            {editingShift && format(new Date(editingShift.startTime), "EEEE, MMMM d, yyyy")}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {(!selectedCell?.userId || editingShift) && (
              <FormField control={form.control} name="userId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Assign To</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger data-testid="select-employee"><SelectValue placeholder="Open Shift (Unassigned)" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__unassigned__">Open Shift</SelectItem>
                      {availableEmployees.length === 0 ? (
                        <div className="px-2 py-1.5 text-sm text-muted-foreground italic">No employees available</div>
                      ) : (
                        availableEmployees.map(emp => {
                          const isCurrentButUnavailable = editingShift?.userId === emp.id && 
                            selectedCell?.date && !isEmployeeAvailableOnDate(availabilityData, emp.id, selectedCell.date);
                          return (
                            <SelectItem key={emp.id} value={emp.id}>
                              {emp.fullName}{isCurrentButUnavailable && " (unavailable)"}
                            </SelectItem>
                          );
                        })
                      )}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            {!editingShift && shiftTemplates && shiftTemplates.length > 0 ? (
              <Tabs value={shiftTimeMode} onValueChange={(v) => setShiftTimeMode(v as "template" | "custom")}>
                <TabsList className="w-full">
                  <TabsTrigger value="template" className="flex-1" data-testid="tab-template">Use Template</TabsTrigger>
                  <TabsTrigger value="custom" className="flex-1" data-testid="tab-custom">Custom Time</TabsTrigger>
                </TabsList>
                <TabsContent value="template" className="mt-4">
                  <div className="grid grid-cols-2 gap-2">
                    {shiftTemplates.map((template) => (
                      <button
                        key={template.id}
                        type="button"
                        className={`p-3 rounded-md border text-left transition-all hover-elevate ${
                          form.getValues("startTime") === template.startTime && form.getValues("endTime") === template.endTime
                            ? "border-primary ring-1 ring-primary" : "border-border"
                        }`}
                        style={{ borderLeftWidth: "4px", borderLeftColor: template.color || "#6366f1" }}
                        onClick={() => {
                          form.setValue("startTime", template.startTime);
                          form.setValue("endTime", template.endTime);
                          if (template.defaultRoleId && !selectedCell?.skillRoleId) {
                            form.setValue("skillRoleId", template.defaultRoleId);
                          }
                        }}
                        data-testid={`template-${template.id}`}
                      >
                        <div className="font-medium text-sm">{template.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {formatTime12h(template.startTime)} - {formatTime12h(template.endTime)}
                        </div>
                      </button>
                    ))}
                  </div>
                </TabsContent>
                <TabsContent value="custom" className="mt-4">{renderTimeInputs()}</TabsContent>
              </Tabs>
            ) : (
              renderTimeInputs()
            )}

            {(!selectedCell?.skillRoleId || editingShift) && (
              <FormField control={form.control} name="skillRoleId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Role/Skill</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger data-testid="select-skill-role"><SelectValue placeholder="No specific role" /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="__none__">No specific role</SelectItem>
                      {filteredSkillRoles.map(role => (
                        <SelectItem key={role.id} value={role.id}>{role.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            )}

            <FormField control={form.control} name="notes" render={({ field }) => (
              <FormItem>
                <FormLabel>Notes</FormLabel>
                <FormControl><Textarea {...field} placeholder="Optional notes..." data-testid="input-notes" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />

            <DialogFooter className="gap-2">
              {editingShift && (
                <Button type="button" variant="destructive" onClick={onDelete} disabled={isDeleting} data-testid="button-delete-shift">
                  Delete
                </Button>
              )}
              <Button type="submit" disabled={isCreating || isUpdating} data-testid="button-save-shift">
                {editingShift ? "Update" : "Create"} Shift
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
