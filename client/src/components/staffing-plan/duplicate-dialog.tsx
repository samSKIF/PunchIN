import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { StaffingPlan, SkillRole, Location, DayOfWeek } from "@shared/schema";

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: "monday", label: "Monday" }, { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" }, { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" }, { value: "saturday", label: "Saturday" },
  { value: "sunday", label: "Sunday" },
];

interface StaffingPlanWithDetails extends StaffingPlan {
  skillRole: SkillRole;
  location: Location | null;
}

interface StaffingPlansByDay {
  dayOfWeek: DayOfWeek;
  plans: StaffingPlanWithDetails[];
  totalRequired: number;
}

interface BulkCreateResponse {
  created: unknown[];
  errors: { index: number; message: string }[];
}

interface DuplicateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceDay: DayOfWeek | null;
  plansByDay?: StaffingPlansByDay[];
  onSuccess: () => void;
}

export function DuplicateDialog({ open, onOpenChange, sourceDay, plansByDay, onSuccess }: DuplicateDialogProps) {
  const { toast } = useToast();
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>([]);

  const sourcePlans = plansByDay?.find(d => d.dayOfWeek === sourceDay)?.plans || [];
  const sourceDayLabel = sourceDay ? DAYS.find(d => d.value === sourceDay)?.label : "";

  const duplicateMutation = useMutation({
    mutationFn: async () => {
      const entries = selectedDays.flatMap(targetDay => 
        sourcePlans.map(plan => ({
          name: plan.name.replace(sourceDay || "", targetDay),
          dayOfWeek: targetDay,
          skillRoleId: plan.skillRoleId,
          requiredCount: plan.requiredCount,
          startTime: plan.startTime,
          endTime: plan.endTime,
          locationId: plan.locationId || undefined,
        }))
      );
      const res = await apiRequest("POST", "/api/staffing-plan/bulk", { entries });
      return res.json() as Promise<BulkCreateResponse>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/staffing-plan/by-day"] });
      if (data.errors.length > 0) {
        toast({ title: "Partial success", description: `Created ${data.created.length}, failed ${data.errors.length}`, variant: "destructive" });
      } else {
        toast({ title: "Requirements duplicated", description: `Copied to ${selectedDays.length} day(s)` });
      }
      setSelectedDays([]);
      onSuccess();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const toggleDay = (day: DayOfWeek) => {
    setSelectedDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  };

  const availableDays = DAYS.filter(d => d.value !== sourceDay);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Duplicate Requirements</DialogTitle>
          <DialogDescription>
            Copy {sourcePlans.length} requirement(s) from {sourceDayLabel} to other days
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          {availableDays.map(day => (
            <div key={day.value} className="flex items-center gap-3">
              <Checkbox
                id={`day-${day.value}`}
                checked={selectedDays.includes(day.value)}
                onCheckedChange={() => toggleDay(day.value)}
                aria-label={`Select ${day.label}`}
                data-testid={`checkbox-day-${day.value}`}
              />
              <Label htmlFor={`day-${day.value}`} className="cursor-pointer">{day.label}</Label>
            </div>
          ))}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-duplicate">Cancel</Button>
          <Button onClick={() => duplicateMutation.mutate()} disabled={duplicateMutation.isPending || selectedDays.length === 0} data-testid="button-confirm-duplicate">
            {duplicateMutation.isPending ? "Copying..." : `Duplicate to ${selectedDays.length} day(s)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
