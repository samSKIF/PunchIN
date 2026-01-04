import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Users2, Copy, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { StaffingPlanDialog } from "@/components/staffing-plan/staffing-plan-dialog";
import { DuplicateDialog } from "@/components/staffing-plan/duplicate-dialog";
import { DuplicateShiftDialog } from "@/components/staffing-plan/duplicate-shift-dialog";
import { RequirementCard, groupPlansIntoShifts, type ShiftRequirement } from "@/components/staffing-plan/requirement-card";
import type { StaffingPlan, SkillRole, Location, DayOfWeek } from "@shared/schema";

interface StaffingPlanWithDetails extends StaffingPlan {
  skillRole: SkillRole;
  location: Location | null;
}

interface StaffingPlansByDay {
  dayOfWeek: DayOfWeek;
  plans: StaffingPlanWithDetails[];
  totalRequired: number;
}

const DAY_LABELS: Record<DayOfWeek, string> = {
  monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday",
  thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday",
};

export default function StaffingPlanPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [duplicateDay, setDuplicateDay] = useState<DayOfWeek | null>(null);
  const [duplicateShift, setDuplicateShift] = useState<{ shift: ShiftRequirement; sourceDay: DayOfWeek } | null>(null);

  const isAdminOrManager = user?.role === "tenant_admin" || user?.role === "manager";

  const { data: plansByDay, isLoading } = useQuery<StaffingPlansByDay[]>({
    queryKey: ["/api/staffing-plan/by-day"],
  });

  const { data: skillRoles } = useQuery<SkillRole[]>({ queryKey: ["/api/skill-roles"] });
  const { data: locations } = useQuery<Location[]>({ queryKey: ["/api/locations"] });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => { await apiRequest("DELETE", `/api/staffing-plan/${id}`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/staffing-plan/by-day"] });
      toast({ title: "Requirement deleted" });
    },
    onError: (error: Error) => { 
      toast({ title: "Error", description: error.message, variant: "destructive" }); 
    },
  });

  const totalStaff = plansByDay?.reduce((sum, day) => sum + day.totalRequired, 0) || 0;

  if (!isAdminOrManager) {
    return (
      <AdminLayout pageTitle="Staffing Plan">
        <div className="max-w-6xl mx-auto px-4 py-8">
          <Card className="p-6">
            <p className="text-muted-foreground">Only administrators and managers can manage staffing plans.</p>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle="Staffing Plan">
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <CalendarDays className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-lg">Weekly Staffing Requirements</h2>
              <p className="text-sm text-muted-foreground">
                {totalStaff} total positions across all days
              </p>
            </div>
          </div>
          <Button onClick={() => setIsDialogOpen(true)} data-testid="button-add-staffing-plan">
            <Plus className="h-4 w-4 mr-2" />Add Requirement
          </Button>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(7)].map((_, i) => <Skeleton key={i} className="h-20" />)}
          </div>
        ) : (
          <div className="space-y-3">
            {plansByDay?.map((day) => {
              const shifts = groupPlansIntoShifts(day.plans);
              
              return (
                <div
                  key={day.dayOfWeek}
                  className="flex items-stretch gap-4 p-4 rounded-lg border bg-card"
                  data-testid={`day-row-${day.dayOfWeek}`}
                >
                  <div className="flex flex-col justify-center min-w-[120px] pr-4 border-r">
                    <span className="font-semibold">{DAY_LABELS[day.dayOfWeek]}</span>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="secondary">
                        <Users2 className="h-3 w-3 mr-1" />
                        {day.totalRequired}
                      </Badge>
                      {day.plans.length > 0 && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6"
                          onClick={() => setDuplicateDay(day.dayOfWeek)}
                          aria-label={`Copy ${DAY_LABELS[day.dayOfWeek]} requirements`}
                          data-testid={`button-duplicate-${day.dayOfWeek}`}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 flex items-center gap-3 overflow-x-auto py-1">
                    {shifts.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No requirements set</p>
                    ) : (
                      shifts.map((shift) => (
                        <RequirementCard
                          key={shift.key}
                          shift={shift}
                          onDeletePlan={(id) => deleteMutation.mutate(id)}
                          onDuplicate={(s) => setDuplicateShift({ shift: s, sourceDay: day.dayOfWeek })}
                          isDeleting={deleteMutation.isPending}
                        />
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <StaffingPlanDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          skillRoles={skillRoles}
          locations={locations}
          onSuccess={() => setIsDialogOpen(false)}
        />

        <DuplicateDialog
          open={!!duplicateDay}
          onOpenChange={(open) => { if (!open) setDuplicateDay(null); }}
          sourceDay={duplicateDay}
          plansByDay={plansByDay}
          onSuccess={() => setDuplicateDay(null)}
        />

        <DuplicateShiftDialog
          open={!!duplicateShift}
          onOpenChange={(open) => { if (!open) setDuplicateShift(null); }}
          shift={duplicateShift?.shift || null}
          sourceDay={duplicateShift?.sourceDay || null}
          onSuccess={() => setDuplicateShift(null)}
        />
      </div>
    </AdminLayout>
  );
}
