import { useState } from "react";
import { ChevronDown, ChevronRight, Clock, Trash2, Users2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { StaffingPlan, SkillRole, Location } from "@shared/schema";

interface StaffingPlanWithDetails extends StaffingPlan {
  skillRole: SkillRole;
  location: Location | null;
}

interface ShiftBlockProps {
  shiftKey: string;
  startTime: string;
  endTime: string;
  plans: StaffingPlanWithDetails[];
  onDelete: (id: string) => void;
  isDeleting: boolean;
}

export function ShiftBlock({ shiftKey, startTime, endTime, plans, onDelete, isDeleting }: ShiftBlockProps) {
  const [isOpen, setIsOpen] = useState(false);

  const totalEmployees = plans.reduce((sum, p) => sum + p.requiredCount, 0);
  const locationName = plans[0]?.location?.name;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <div
          className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50 cursor-pointer hover-elevate"
          data-testid={`shift-block-${shiftKey}`}
        >
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {isOpen ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            )}
            <Clock className="h-3 w-3 text-muted-foreground flex-shrink-0" />
            <span className="text-sm font-medium">{startTime} - {endTime}</span>
            {locationName && (
              <span className="text-xs text-muted-foreground truncate">({locationName})</span>
            )}
          </div>
          <Badge variant="secondary" className="flex-shrink-0">
            <Users2 className="h-3 w-3 mr-1" />{totalEmployees}
          </Badge>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="pl-6 pt-2 space-y-1">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="flex items-center justify-between gap-2 p-1.5 rounded bg-background"
              data-testid={`staffing-plan-item-${plan.id}`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-2 h-2 rounded-full flex-shrink-0"
                  style={{ backgroundColor: plan.skillRole.color || "#6366f1" }}
                />
                <span className="text-sm truncate">{plan.skillRole.name}</span>
                <span className="text-sm font-semibold">x{plan.requiredCount}</span>
              </div>
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6"
                onClick={(e) => { e.stopPropagation(); onDelete(plan.id); }}
                disabled={isDeleting}
                aria-label={`Delete ${plan.skillRole.name} requirement`}
                data-testid={`button-delete-plan-${plan.id}`}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

interface GroupedShift {
  key: string;
  startTime: string;
  endTime: string;
  locationId: string | null;
  plans: StaffingPlanWithDetails[];
}

export function groupPlansByShift(plans: StaffingPlanWithDetails[]): GroupedShift[] {
  const groups = new Map<string, GroupedShift>();

  for (const plan of plans) {
    const key = `${plan.locationId || "all"}|${plan.startTime}|${plan.endTime}`;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        startTime: plan.startTime,
        endTime: plan.endTime,
        locationId: plan.locationId,
        plans: [],
      });
    }
    groups.get(key)!.plans.push(plan);
  }

  return Array.from(groups.values()).sort((a, b) => a.startTime.localeCompare(b.startTime));
}
