import { useState } from "react";
import { ChevronDown, ChevronUp, Clock, MapPin, Trash2, Users2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { StaffingPlan, SkillRole, Location } from "@shared/schema";

interface StaffingPlanWithDetails extends StaffingPlan {
  skillRole: SkillRole;
  location: Location | null;
}

interface RequirementCardProps {
  plan: StaffingPlanWithDetails;
  onDelete: (id: string) => void;
  onEdit?: (plan: StaffingPlanWithDetails) => void;
  isDeleting: boolean;
}

/**
 * Displays a single staffing requirement as an expandable card
 * Collapsed: time, skill role, count
 * Expanded: location, priority, actions
 */
export function RequirementCard({ plan, onDelete, onEdit, isDeleting }: RequirementCardProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Card 
      className="flex-shrink-0 min-w-[160px] max-w-[200px]" 
      data-testid={`requirement-card-${plan.id}`}
    >
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <div className="p-3 cursor-pointer hover-elevate active-elevate-2 rounded-md">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5 text-sm font-medium">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                <span>{plan.startTime} - {plan.endTime}</span>
              </div>
              {isOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </div>

            <div className="flex items-center gap-2">
              <div
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: plan.skillRole.color || "#6366f1" }}
              />
              <span className="text-sm font-medium truncate flex-1">{plan.skillRole.name}</span>
              <Badge variant="secondary" className="flex-shrink-0">
                <Users2 className="h-3 w-3 mr-1" />
                {plan.requiredCount}
              </Badge>
            </div>
          </div>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="px-3 pb-3 pt-1 border-t space-y-3">
            {plan.location && (
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3 flex-shrink-0" />
                <span className="truncate">{plan.location.name}</span>
              </div>
            )}

            {plan.priority && plan.priority > 1 && (
              <div className="text-xs text-muted-foreground">
                Priority: {plan.priority}
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              {onEdit && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(e) => { e.stopPropagation(); onEdit(plan); }}
                  data-testid={`button-edit-${plan.id}`}
                >
                  <Pencil className="h-3 w-3 mr-1" />
                  Edit
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={(e) => { e.stopPropagation(); onDelete(plan.id); }}
                disabled={isDeleting}
                className="text-destructive"
                data-testid={`button-delete-${plan.id}`}
              >
                <Trash2 className="h-3 w-3 mr-1" />
                Delete
              </Button>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
