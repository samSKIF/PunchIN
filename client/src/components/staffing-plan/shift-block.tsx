import { useState } from "react";
import { ChevronDown, ChevronRight, Clock, Trash2, Users2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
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

/**
 * Displays a collapsible shift block with time range and skill breakdown
 * Professional card-style design with colored skill badges
 */
export function ShiftBlock({ shiftKey, startTime, endTime, plans, onDelete, isDeleting }: ShiftBlockProps) {
  const [isOpen, setIsOpen] = useState(false);

  const totalEmployees = plans.reduce((sum, p) => sum + p.requiredCount, 0);
  const locationName = plans[0]?.location?.name;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className="overflow-visible">
        <CollapsibleTrigger asChild>
          <div
            className="flex items-center justify-between gap-3 p-3 cursor-pointer hover-elevate rounded-md"
            data-testid={`shift-block-${shiftKey}`}
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-primary/10 text-primary">
                <Clock className="h-3.5 w-3.5" />
                <span className="text-sm font-semibold">{startTime} - {endTime}</span>
              </div>
              {locationName && (
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" />
                  <span className="truncate max-w-[100px]">{locationName}</span>
                </div>
              )}
            </div>
            <Badge className="bg-primary text-primary-foreground">
              <Users2 className="h-3 w-3 mr-1" />
              {totalEmployees}
            </Badge>
          </div>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-3 pb-3 pt-1 space-y-1.5">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/40 hover-elevate"
                data-testid={`staffing-plan-item-${plan.id}`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: plan.skillRole.color || "#6366f1" }}
                    />
                    <span className="text-sm font-medium">{plan.skillRole.name}</span>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    x{plan.requiredCount}
                  </Badge>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={(e) => { e.stopPropagation(); onDelete(plan.id); }}
                  disabled={isDeleting}
                  aria-label={`Delete ${plan.skillRole.name} requirement`}
                  data-testid={`button-delete-plan-${plan.id}`}
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                </Button>
              </div>
            ))}
          </div>
        </CollapsibleContent>
      </Card>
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

/**
 * Groups staffing plans by shift time block for organized display
 * @param plans - Array of staffing plans with details
 * @returns Grouped shifts sorted by start time
 */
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
