import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { SkillRole, Location, DayOfWeek } from "@shared/schema";

const DAYS: { value: DayOfWeek; label: string }[] = [
  { value: "monday", label: "Monday" }, { value: "tuesday", label: "Tuesday" },
  { value: "wednesday", label: "Wednesday" }, { value: "thursday", label: "Thursday" },
  { value: "friday", label: "Friday" }, { value: "saturday", label: "Saturday" },
  { value: "sunday", label: "Sunday" },
];

interface ShiftSlot {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
}

interface BulkCreateResponse {
  created: unknown[];
  errors: { index: number; message: string }[];
}

interface StaffingPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  skillRoles?: SkillRole[];
  locations?: Location[];
  onSuccess: () => void;
}

export function StaffingPlanDialog({ open, onOpenChange, skillRoles, locations, onSuccess }: StaffingPlanDialogProps) {
  const { toast } = useToast();
  const [timeMode, setTimeMode] = useState<"shift" | "custom">("shift");
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>(["monday"]);
  const [locationId, setLocationId] = useState<string>("__all__");
  const [shiftSlotId, setShiftSlotId] = useState<string>("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [skillCounts, setSkillCounts] = useState<Record<string, number>>({});

  const { data: shiftsData } = useQuery<{ templates: ShiftSlot[] }>({
    queryKey: ["/api/shift-templates"],
  });
  const shiftSlots = shiftsData?.templates || [];

  const toggleDay = (day: DayOfWeek) => {
    setSelectedDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  };

  useEffect(() => {
    if (open) {
      setSkillCounts({});
      setSelectedDays(["monday"]);
      setLocationId("__all__");
      setShiftSlotId(shiftSlots[0]?.id || "");
      setStartTime("09:00");
      setEndTime("17:00");
      setTimeMode(shiftSlots.length > 0 ? "shift" : "custom");
    }
  }, [open, shiftSlots]);

  useEffect(() => {
    if (shiftSlotId && shiftSlots.length > 0) {
      const slot = shiftSlots.find(s => s.id === shiftSlotId);
      if (slot) {
        setStartTime(slot.startTime);
        setEndTime(slot.endTime);
      }
    }
  }, [shiftSlotId, shiftSlots]);

  const createMutation = useMutation({
    mutationFn: async (entries: Array<{ name: string; dayOfWeek: DayOfWeek; skillRoleId: string; requiredCount: number; startTime: string; endTime: string; locationId?: string }>) => {
      const res = await apiRequest("POST", "/api/staffing-plan/bulk", { entries });
      return res.json() as Promise<BulkCreateResponse>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/staffing-plan/by-day"] });
      const dayCount = selectedDays.length;
      if (data.errors.length > 0) {
        toast({ title: "Partial success", description: `Created ${data.created.length}, ${data.errors.length} skipped (duplicates)`, variant: "destructive" });
      } else {
        toast({ title: "Staffing requirements created", description: `Added ${data.created.length} requirements across ${dayCount} day${dayCount > 1 ? "s" : ""}` });
      }
      onSuccess();
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const handleSubmit = () => {
    if (selectedDays.length === 0) {
      toast({ title: "No days selected", description: "Please select at least one day", variant: "destructive" });
      return;
    }

    const skillEntries = Object.entries(skillCounts).filter(([, count]) => count > 0);
    if (skillEntries.length === 0) {
      toast({ title: "No skills selected", description: "Please enter at least one skill count", variant: "destructive" });
      return;
    }

    const shiftName = timeMode === "shift" ? shiftSlots.find(s => s.id === shiftSlotId)?.name : "Custom";
    const entries = selectedDays.flatMap(dayOfWeek =>
      skillEntries.map(([skillRoleId, requiredCount]) => {
        const skill = skillRoles?.find(r => r.id === skillRoleId);
        return {
          name: `${shiftName} - ${skill?.name || "Role"}`,
          dayOfWeek,
          skillRoleId,
          requiredCount,
          startTime,
          endTime,
          locationId: locationId === "__all__" ? undefined : locationId,
        };
      })
    );

    createMutation.mutate(entries);
  };

  const updateSkillCount = (skillId: string, value: string) => {
    const num = parseInt(value) || 0;
    setSkillCounts(prev => ({ ...prev, [skillId]: num }));
  };

  const totalStaff = Object.values(skillCounts).reduce((sum, c) => sum + c, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add Staffing Requirements</DialogTitle>
          <DialogDescription>Define how many staff you need for each skill role</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="text-sm font-medium mb-2 block">Days</Label>
            <div className="grid grid-cols-4 gap-2">
              {DAYS.map(day => (
                <div key={day.value} className="flex items-center gap-2">
                  <Checkbox
                    id={`day-${day.value}`}
                    checked={selectedDays.includes(day.value)}
                    onCheckedChange={() => toggleDay(day.value)}
                    data-testid={`checkbox-day-${day.value}`}
                  />
                  <Label htmlFor={`day-${day.value}`} className="text-sm cursor-pointer">{day.label.slice(0, 3)}</Label>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="location-select">Location</Label>
            <Select value={locationId} onValueChange={setLocationId}>
              <SelectTrigger id="location-select" data-testid="select-location"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All locations</SelectItem>
                {locations?.map(l => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <Tabs value={timeMode} onValueChange={(v) => setTimeMode(v as "shift" | "custom")}>
            <TabsList className="w-full">
              <TabsTrigger value="shift" className="flex-1" disabled={shiftSlots.length === 0} data-testid="tab-shift">Use Shift Slot</TabsTrigger>
              <TabsTrigger value="custom" className="flex-1" data-testid="tab-custom">Custom Time</TabsTrigger>
            </TabsList>
            <TabsContent value="shift" className="mt-3">
              {shiftSlots.length > 0 ? (
                <Select value={shiftSlotId} onValueChange={setShiftSlotId}>
                  <SelectTrigger data-testid="select-shift" aria-label="Select shift slot"><SelectValue placeholder="Select shift" /></SelectTrigger>
                  <SelectContent>
                    {shiftSlots.map(s => (
                      <SelectItem key={s.id} value={s.id}>{s.name} ({s.startTime} - {s.endTime})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm text-muted-foreground">No shift slots configured. Create them in Shift Settings first.</p>
              )}
            </TabsContent>
            <TabsContent value="custom" className="mt-3">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="start-time">Start Time</Label>
                  <Input id="start-time" type="time" value={startTime} onChange={e => setStartTime(e.target.value)} data-testid="input-start-time" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="end-time">End Time</Label>
                  <Input id="end-time" type="time" value={endTime} onChange={e => setEndTime(e.target.value)} data-testid="input-end-time" />
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Staff Required by Skill</Label>
              <span className="text-sm text-muted-foreground" data-testid="text-total-staff">Total: {totalStaff}</span>
            </div>
            <div className="border rounded-md divide-y max-h-[200px] overflow-y-auto">
              {skillRoles?.map(skill => (
                <div key={skill.id} className="flex items-center justify-between p-3 gap-4" data-testid={`skill-row-${skill.id}`}>
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: skill.color || "#6366f1" }} aria-hidden="true" />
                    <span className="text-sm truncate">{skill.name}</span>
                  </div>
                  <Input
                    type="number"
                    min="0"
                    className="w-20"
                    placeholder="0"
                    aria-label={`Count for ${skill.name}`}
                    value={skillCounts[skill.id] || ""}
                    onChange={e => updateSkillCount(skill.id, e.target.value)}
                    data-testid={`input-count-${skill.id}`}
                  />
                </div>
              ))}
              {(!skillRoles || skillRoles.length === 0) && (
                <p className="p-3 text-sm text-muted-foreground">No skill roles configured. Create them in Roles/Skills first.</p>
              )}
            </div>
          </div>

          <Button onClick={handleSubmit} className="w-full" disabled={createMutation.isPending || totalStaff === 0 || selectedDays.length === 0} data-testid="button-save-plan">
            {createMutation.isPending ? "Creating..." : `Create Requirements (${totalStaff} staff × ${selectedDays.length} day${selectedDays.length !== 1 ? "s" : ""})`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
