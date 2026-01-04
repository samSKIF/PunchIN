import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { StaffingPlan, SkillRole, Location, DayOfWeek } from "@shared/schema";

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: "monday", label: "Monday" }, { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" }, { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" }, { value: "saturday", label: "Saturday" },
  { value: "sunday", label: "Sunday" },
];

const formSchema = z.object({
  name: z.string().min(1, "Name is required"),
  dayOfWeek: z.enum(["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]),
  skillRoleId: z.string().min(1, "Skill role is required"),
  requiredCount: z.coerce.number().min(1, "At least 1 required"),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Use HH:MM format"),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Use HH:MM format"),
  locationId: z.string().optional(),
  priority: z.coerce.number().min(1).max(10).optional(),
});

type FormData = z.infer<typeof formSchema>;

/** Staffing plan with related skill role for editing */
interface StaffingPlanWithDetails extends StaffingPlan {
  skillRole: SkillRole;
  location: Location | null;
}

interface StaffingPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingPlan: StaffingPlanWithDetails | null;
  skillRoles?: SkillRole[];
  locations?: Location[];
  onSuccess: () => void;
}

export function StaffingPlanDialog({ open, onOpenChange, editingPlan, skillRoles, locations, onSuccess }: StaffingPlanDialogProps) {
  const { toast } = useToast();
  const isEditing = !!editingPlan;

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", dayOfWeek: "monday", skillRoleId: "", requiredCount: 1, startTime: "09:00", endTime: "17:00", priority: 1 },
  });

  useEffect(() => {
    if (editingPlan) {
      form.reset({
        name: editingPlan.name, dayOfWeek: editingPlan.dayOfWeek,
        skillRoleId: editingPlan.skillRoleId, requiredCount: editingPlan.requiredCount,
        startTime: editingPlan.startTime, endTime: editingPlan.endTime,
        locationId: editingPlan.locationId ?? undefined, priority: editingPlan.priority,
      });
    } else {
      form.reset({ name: "", dayOfWeek: "monday", skillRoleId: "", requiredCount: 1, startTime: "09:00", endTime: "17:00", priority: 1 });
    }
  }, [editingPlan, form]);

  const createMutation = useMutation({
    mutationFn: async (data: FormData) => { 
      const res = await apiRequest("POST", "/api/staffing-plan", data); 
      return res.json(); 
    },
    onSuccess: () => { 
      queryClient.invalidateQueries({ queryKey: ["/api/staffing-plan/by-day"] }); 
      toast({ title: "Staffing requirement created" }); 
      onSuccess(); 
    },
    onError: (err: Error) => { 
      toast({ title: "Error", description: err.message, variant: "destructive" }); 
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: FormData) => { 
      const res = await apiRequest("PATCH", `/api/staffing-plan/${editingPlan?.id}`, data); 
      return res.json(); 
    },
    onSuccess: () => { 
      queryClient.invalidateQueries({ queryKey: ["/api/staffing-plan/by-day"] }); 
      toast({ title: "Staffing requirement updated" }); 
      onSuccess(); 
    },
    onError: (err: Error) => { 
      toast({ title: "Error", description: err.message, variant: "destructive" }); 
    },
  });

  const onSubmit = (data: FormData) => { 
    isEditing ? updateMutation.mutate(data) : createMutation.mutate(data); 
  };
  
  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Edit Staffing Requirement" : "Add Staffing Requirement"}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem>
                <FormLabel>Name</FormLabel>
                <FormControl><Input placeholder="Morning Server Coverage" {...field} data-testid="input-plan-name" /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <div className="grid grid-cols-2 gap-4">
              <FormField control={form.control} name="dayOfWeek" render={({ field }) => (
                <FormItem>
                  <FormLabel>Day</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger data-testid="select-day"><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>{DAYS.map(d => <SelectItem key={d.value} value={d.value}>{d.label}</SelectItem>)}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="skillRoleId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Skill Role</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger data-testid="select-skill"><SelectValue placeholder="Select role" /></SelectTrigger></FormControl>
                    <SelectContent>{skillRoles?.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <FormField control={form.control} name="startTime" render={({ field }) => (
                <FormItem>
                  <FormLabel>Start</FormLabel>
                  <FormControl><Input type="time" {...field} data-testid="input-start-time" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="endTime" render={({ field }) => (
                <FormItem>
                  <FormLabel>End</FormLabel>
                  <FormControl><Input type="time" {...field} data-testid="input-end-time" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="requiredCount" render={({ field }) => (
                <FormItem>
                  <FormLabel>Count</FormLabel>
                  <FormControl><Input type="number" min="1" {...field} data-testid="input-count" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            </div>
            {locations && locations.length > 0 && (
              <FormField control={form.control} name="locationId" render={({ field }) => (
                <FormItem>
                  <FormLabel>Location (optional)</FormLabel>
                  <Select 
                    value={field.value ?? "__all__"} 
                    onValueChange={(val) => field.onChange(val === "__all__" ? undefined : val)}
                  >
                    <FormControl><SelectTrigger data-testid="select-location"><SelectValue placeholder="All locations" /></SelectTrigger></FormControl>
                    <SelectContent>
                      <SelectItem value="__all__">All locations</SelectItem>
                      {locations.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )} />
            )}
            <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-plan">
              {isPending ? "Saving..." : isEditing ? "Update" : "Create"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
