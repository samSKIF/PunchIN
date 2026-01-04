import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Users2, Clock, Trash2, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { AdminLayout } from "@/components/admin-layout";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { StaffingPlanDialog } from "@/components/staffing-plan/staffing-plan-dialog";
import { DuplicateDialog } from "@/components/staffing-plan/duplicate-dialog";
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

  const handleCloseDialog = () => setIsDialogOpen(false);

  const totalStaff = plansByDay?.reduce((sum, day) => sum + day.totalRequired, 0) || 0;

  if (!isAdminOrManager) {
    return (
      <AdminLayout pageTitle="Staffing Plan">
        <div className="max-w-5xl mx-auto px-4 py-8">
          <Card className="p-6">
            <p className="text-muted-foreground">Only administrators and managers can manage staffing plans.</p>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout pageTitle="Staffing Plan">
      <div className="max-w-5xl mx-auto px-4 py-8">
        <div className="flex justify-between items-center gap-4 mb-6">
          <div>
            <p className="text-muted-foreground">
              Define how many staff you need per skill role for auto-scheduling
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              Total weekly requirement: <strong>{totalStaff}</strong> positions
            </p>
          </div>
          <Button onClick={() => setIsDialogOpen(true)} data-testid="button-add-staffing-plan">
            <Plus className="h-4 w-4 mr-2" />Add Requirements
          </Button>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[...Array(7)].map((_, i) => <Skeleton key={i} className="h-48" />)}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {plansByDay?.map((day) => (
              <Card key={day.dayOfWeek} className="flex flex-col" data-testid={`card-day-${day.dayOfWeek}`}>
                <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
                  <CardTitle className="text-base">{DAY_LABELS[day.dayOfWeek]}</CardTitle>
                  <div className="flex items-center gap-1">
                    <Badge variant="secondary">
                      <Users2 className="h-3 w-3 mr-1" />{day.totalRequired}
                    </Badge>
                    {day.plans.length > 0 && (
                      <Button size="icon" variant="ghost" onClick={() => setDuplicateDay(day.dayOfWeek)} aria-label={`Duplicate ${DAY_LABELS[day.dayOfWeek]} to other days`} data-testid={`button-duplicate-${day.dayOfWeek}`}>
                        <Copy className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="flex-1">
                  {day.plans.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No requirements set</p>
                  ) : (
                    <div className="space-y-2">
                      {day.plans.map((plan) => (
                        <div key={plan.id} className="flex items-start justify-between gap-2 p-2 rounded-md bg-muted/50" data-testid={`staffing-plan-item-${plan.id}`}>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: plan.skillRole.color || "#6366f1" }} />
                              <span className="text-sm font-medium truncate">{plan.skillRole.name}</span>
                              <span className="text-sm font-bold">x{plan.requiredCount}</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                              <Clock className="h-3 w-3" />
                              <span>{plan.startTime} - {plan.endTime}</span>
                            </div>
                          </div>
                          <Button size="icon" variant="ghost" onClick={() => deleteMutation.mutate(plan.id)} disabled={deleteMutation.isPending} aria-label={`Delete ${plan.skillRole.name} requirement`} data-testid={`button-delete-plan-${plan.id}`}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <StaffingPlanDialog
          open={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          skillRoles={skillRoles}
          locations={locations}
          onSuccess={handleCloseDialog}
        />

        <DuplicateDialog
          open={!!duplicateDay}
          onOpenChange={(open) => { if (!open) setDuplicateDay(null); }}
          sourceDay={duplicateDay}
          plansByDay={plansByDay}
          onSuccess={() => setDuplicateDay(null)}
        />
      </div>
    </AdminLayout>
  );
}
