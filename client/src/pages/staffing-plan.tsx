import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Plus, Users2, Copy, Calendar, CalendarDays } from "lucide-react";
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
import { ShiftBlock, groupPlansByShift } from "@/components/staffing-plan/shift-block";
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
  monday: "Mon", tuesday: "Tue", wednesday: "Wed",
  thursday: "Thu", friday: "Fri", saturday: "Sat", sunday: "Sun",
};

const FULL_DAY_LABELS: Record<DayOfWeek, string> = {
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
  const maxDayStaff = Math.max(...(plansByDay?.map(d => d.totalRequired) || [1]));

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
        <Card className="p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <CalendarDays className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-lg">Weekly Staffing Requirements</h2>
                <p className="text-sm text-muted-foreground">
                  Define staff needs per skill role for auto-scheduling
                </p>
              </div>
            </div>
            <Button onClick={() => setIsDialogOpen(true)} data-testid="button-add-staffing-plan">
              <Plus className="h-4 w-4 mr-2" />Add Requirements
            </Button>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Calendar className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">Weekly Overview</span>
            <Badge variant="outline" className="ml-auto">
              <Users2 className="h-3 w-3 mr-1" />
              {totalStaff} total positions
            </Badge>
          </div>
          <div className="flex gap-2">
            {plansByDay?.map((day) => (
              <div key={day.dayOfWeek} className="flex-1 text-center" data-testid={`overview-${day.dayOfWeek}`}>
                <div className="text-xs font-medium text-muted-foreground mb-1">
                  {DAY_LABELS[day.dayOfWeek]}
                </div>
                <div 
                  className="mx-auto rounded-md bg-primary/10 flex items-center justify-center transition-all"
                  style={{ 
                    height: `${Math.max(24, (day.totalRequired / maxDayStaff) * 48)}px`,
                    opacity: day.totalRequired > 0 ? 1 : 0.3
                  }}
                >
                  <span className="text-sm font-bold text-primary">{day.totalRequired}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[...Array(7)].map((_, i) => <Skeleton key={i} className="h-48" />)}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {plansByDay?.map((day) => (
              <Card key={day.dayOfWeek} className="flex flex-col overflow-hidden" data-testid={`card-day-${day.dayOfWeek}`}>
                <div className="h-1.5 bg-primary" />
                <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2 pt-4">
                  <CardTitle className="text-base font-semibold">{FULL_DAY_LABELS[day.dayOfWeek]}</CardTitle>
                  <div className="flex items-center gap-1">
                    <Badge className="bg-primary text-primary-foreground">
                      <Users2 className="h-3 w-3 mr-1" />{day.totalRequired}
                    </Badge>
                    {day.plans.length > 0 && (
                      <Button 
                        size="icon" 
                        variant="ghost" 
                        onClick={() => setDuplicateDay(day.dayOfWeek)} 
                        aria-label={`Duplicate ${FULL_DAY_LABELS[day.dayOfWeek]} to other days`} 
                        data-testid={`button-duplicate-${day.dayOfWeek}`}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="flex-1 pt-0">
                  {day.plans.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-6 text-center">
                      <div className="p-3 rounded-full bg-muted mb-2">
                        <Calendar className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <p className="text-sm text-muted-foreground">No requirements set</p>
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="mt-1 text-primary"
                        onClick={() => setIsDialogOpen(true)}
                        data-testid="button-add-requirements-empty"
                      >
                        Add requirements
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {groupPlansByShift(day.plans).map((shift) => (
                        <ShiftBlock
                          key={shift.key}
                          shiftKey={shift.key}
                          startTime={shift.startTime}
                          endTime={shift.endTime}
                          plans={shift.plans}
                          onDelete={(id) => deleteMutation.mutate(id)}
                          isDeleting={deleteMutation.isPending}
                        />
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
