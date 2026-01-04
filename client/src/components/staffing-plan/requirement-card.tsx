import { useState } from "react";
import { ChevronDown, ChevronUp, Clock, Copy, MapPin, Trash2, Users2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { StaffingPlan, SkillRole, Location } from "@shared/schema";

interface StaffingPlanWithDetails extends StaffingPlan {
  skillRole: SkillRole;
  location: Location | null;
}

/** A grouped shift requirement containing all skill roles for a time block */
export interface ShiftRequirement {
  key: string;
  startTime: string;
  endTime: string;
  location: Location | null;
  plans: StaffingPlanWithDetails[];
  totalRequired: number;
}

interface RequirementCardProps {
  shift: ShiftRequirement;
  onDeletePlan: (id: string) => void;
  onDuplicate: (shift: ShiftRequirement) => void;
  isDeleting: boolean;
}

/**
 * Displays a shift requirement card showing all skill roles needed for a time block
 * Collapsed: time range, location, total count
 * Expanded: list of all skill roles with individual counts
 */
export function RequirementCard({ shift, onDeletePlan, onDuplicate, isDeleting }: RequirementCardProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Card 
      className="flex-shrink-0 min-w-[200px] max-w-[280px]" 
      data-testid={`requirement-card-${shift.key}`}
    >
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <div 
            className="p-3 cursor-pointer hover-elevate active-elevate-2 rounded-md"
            data-testid={`trigger-${shift.key}`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 text-sm font-medium">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                <span>{shift.startTime} - {shift.endTime}</span>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  <Users2 className="h-3 w-3 mr-1" />
                  {shift.totalRequired}
                </Badge>
                {isOpen ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            </div>

            {shift.location && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{shift.location.name}</span>
              </div>
            )}

            <div className="flex items-center gap-1 mt-2 flex-wrap">
              {shift.plans.slice(0, 4).map((plan) => (
                <div
                  key={plan.id}
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: plan.skillRole.color || "#6366f1" }}
                  title={plan.skillRole.name}
                />
              ))}
              {shift.plans.length > 4 && (
                <span className="text-xs text-muted-foreground ml-1">
                  +{shift.plans.length - 4}
                </span>
              )}
            </div>
          </div>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="px-3 pb-3 pt-1 border-t space-y-2">
            {shift.plans.map((plan) => (
              <div
                key={plan.id}
                className="flex items-center justify-between gap-2 py-1"
                data-testid={`skill-row-${plan.id}`}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <div
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: plan.skillRole.color || "#6366f1" }}
                  />
                  <span className="text-sm truncate">{plan.skillRole.name}</span>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge variant="outline" className="text-xs">
                    {plan.requiredCount}
                  </Badge>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6"
                    onClick={(e) => { e.stopPropagation(); onDeletePlan(plan.id); }}
                    disabled={isDeleting}
                    data-testid={`button-delete-${plan.id}`}
                  >
                    <Trash2 className="h-3 w-3 text-muted-foreground" />
                  </Button>
                </div>
              </div>
            ))}
            <div className="pt-2 border-t">
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => { e.stopPropagation(); onDuplicate(shift); }}
                data-testid={`button-duplicate-shift-${shift.key}`}
              >
                <Copy className="h-3 w-3 mr-1" />
                Duplicate Shift
              </Button>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

/**
 * Groups staffing plans by shift (time + location) into consolidated requirements
 */
export function groupPlansIntoShifts(plans: StaffingPlanWithDetails[]): ShiftRequirement[] {
  const grouped = new Map<string, ShiftRequirement>();

  for (const plan of plans) {
    const key = `${plan.startTime}-${plan.endTime}-${plan.locationId || "all"}`;
    
    if (!grouped.has(key)) {
      grouped.set(key, {
        key,
        startTime: plan.startTime,
        endTime: plan.endTime,
        location: plan.location,
        plans: [],
        totalRequired: 0,
      });
    }

    const shift = grouped.get(key)!;
    shift.plans.push(plan);
    shift.totalRequired += plan.requiredCount;
  }

  return Array.from(grouped.values()).sort((a, b) => 
    a.startTime.localeCompare(b.startTime)
  );
}
