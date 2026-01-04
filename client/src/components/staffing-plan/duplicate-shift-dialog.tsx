import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { ShiftRequirement } from "./requirement-card";
import type { DayOfWeek, Location } from "@shared/schema";

interface ShiftTemplate {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
}

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: "monday", label: "Monday" }, { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" }, { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" }, { value: "saturday", label: "Saturday" },
  { value: "sunday", label: "Sunday" },
];

interface DuplicateShiftDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shift: ShiftRequirement | null;
  sourceDay: DayOfWeek | null;
  onSuccess: () => void;
}

/**
 * Dialog for duplicating a shift requirement to other days, times, or locations
 */
export function DuplicateShiftDialog({ open, onOpenChange, shift, sourceDay, onSuccess }: DuplicateShiftDialogProps) {
  const { toast } = useToast();
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [newStartTime, setNewStartTime] = useState("");
  const [newEndTime, setNewEndTime] = useState("");
  const [newLocationId, setNewLocationId] = useState<string>("");

  const { data: locations } = useQuery<Location[]>({ queryKey: ["/api/locations"] });
  const { data: templatesData } = useQuery<{ templates: ShiftTemplate[] }>({ queryKey: ["/api/shift-templates"] });
  const shiftTemplates = templatesData?.templates || [];

  useEffect(() => {
    if (selectedTemplateId && selectedTemplateId !== "custom") {
      const template = shiftTemplates.find(t => t.id === selectedTemplateId);
      if (template) {
        setNewStartTime(template.startTime);
        setNewEndTime(template.endTime);
      }
    }
  }, [selectedTemplateId, shiftTemplates]);

  const duplicateMutation = useMutation({
    mutationFn: async () => {
      if (!shift) return { created: [], errors: [] };
      
      const targetDays = selectedDays.length > 0 ? selectedDays : (sourceDay ? [sourceDay] : []);
      const startTime = newStartTime || shift.startTime;
      const endTime = newEndTime || shift.endTime;
      const locationId = newLocationId === "none" 
        ? undefined 
        : (newLocationId && newLocationId !== "keep" ? newLocationId : shift.location?.id);

      const entries = targetDays.flatMap(targetDay => 
        shift.plans.map(plan => ({
          name: `${startTime}-${endTime} - ${plan.skillRole.name}`,
          dayOfWeek: targetDay,
          skillRoleId: plan.skillRoleId,
          requiredCount: plan.requiredCount,
          startTime,
          endTime,
          locationId,
        }))
      );

      const res = await apiRequest("POST", "/api/staffing-plan/bulk", { entries });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/staffing-plan/by-day"] });
      const errors = data.errors?.length || 0;
      const created = data.created?.length || 0;
      if (errors > 0) {
        toast({ title: "Partial success", description: `Created ${created}, ${errors} skipped (duplicates)` });
      } else {
        toast({ title: "Shift duplicated", description: `Created ${created} requirements` });
      }
      resetForm();
      onSuccess();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const resetForm = () => {
    setSelectedDays([]);
    setSelectedTemplateId("");
    setNewStartTime("");
    setNewEndTime("");
    setNewLocationId("");
  };

  const toggleDay = (day: DayOfWeek) => {
    setSelectedDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  };

  const hasChanges = selectedDays.length > 0 || newStartTime || newEndTime || (newLocationId && newLocationId !== "keep");

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) resetForm(); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Duplicate Shift</DialogTitle>
          <DialogDescription>
            Copy this shift ({shift?.startTime} - {shift?.endTime}) to other days, times, or locations
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div>
            <Label className="text-sm font-medium mb-2 block">Target Days</Label>
            <div className="grid grid-cols-2 gap-2">
              {DAYS.map(day => (
                <div key={day.value} className="flex items-center gap-2">
                  <Checkbox
                    id={`shift-day-${day.value}`}
                    checked={selectedDays.includes(day.value)}
                    onCheckedChange={() => toggleDay(day.value)}
                    data-testid={`checkbox-shift-day-${day.value}`}
                  />
                  <Label htmlFor={`shift-day-${day.value}`} className="text-sm cursor-pointer">
                    {day.label}
                    {day.value === sourceDay && <span className="text-muted-foreground ml-1">(current)</span>}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {shiftTemplates.length > 0 && (
            <div>
              <Label htmlFor="shift-template" className="text-sm">Use Shift Template</Label>
              <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                <SelectTrigger id="shift-template" data-testid="select-shift-template">
                  <SelectValue placeholder="Select a predefined shift..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="custom">Custom time</SelectItem>
                  {shiftTemplates.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.name} ({t.startTime} - {t.endTime})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="new-start-time" className="text-sm">New Start Time</Label>
              <Input
                id="new-start-time"
                type="time"
                value={newStartTime}
                onChange={(e) => { setNewStartTime(e.target.value); setSelectedTemplateId("custom"); }}
                placeholder={shift?.startTime}
                data-testid="input-new-start-time"
              />
            </div>
            <div>
              <Label htmlFor="new-end-time" className="text-sm">New End Time</Label>
              <Input
                id="new-end-time"
                type="time"
                value={newEndTime}
                onChange={(e) => { setNewEndTime(e.target.value); setSelectedTemplateId("custom"); }}
                placeholder={shift?.endTime}
                data-testid="input-new-end-time"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="new-location" className="text-sm">New Location</Label>
            <Select value={newLocationId} onValueChange={setNewLocationId}>
              <SelectTrigger id="new-location" data-testid="select-new-location">
                <SelectValue placeholder={shift?.location?.name || "Keep current"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="keep">Keep current ({shift?.location?.name || "All locations"})</SelectItem>
                <SelectItem value="none">All locations</SelectItem>
                {locations?.map(loc => (
                  <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-shift-duplicate">
            Cancel
          </Button>
          <Button 
            onClick={() => duplicateMutation.mutate()} 
            disabled={duplicateMutation.isPending || !hasChanges}
            data-testid="button-confirm-shift-duplicate"
          >
            {duplicateMutation.isPending ? "Copying..." : "Duplicate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
