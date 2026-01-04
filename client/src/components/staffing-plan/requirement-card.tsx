import { Clock, MapPin, Trash2, Users2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { StaffingPlan, SkillRole, Location } from "@shared/schema";

interface StaffingPlanWithDetails extends StaffingPlan {
  skillRole: SkillRole;
  location: Location | null;
}

interface RequirementCardProps {
  plan: StaffingPlanWithDetails;
  onDelete: (id: string) => void;
  isDeleting: boolean;
}

/**
 * Displays a single staffing requirement as a compact card
 * Shows time range, skill role with color indicator, location, and count
 */
export function RequirementCard({ plan, onDelete, isDeleting }: RequirementCardProps) {
  return (
    <Card className="flex-shrink-0 p-3 min-w-[180px] max-w-[220px]" data-testid={`requirement-card-${plan.id}`}>
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 text-sm font-medium text-primary">
          <Clock className="h-3.5 w-3.5" />
          <span>{plan.startTime} - {plan.endTime}</span>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="h-6 w-6 -mt-1 -mr-1"
          onClick={() => onDelete(plan.id)}
          disabled={isDeleting}
          aria-label={`Delete ${plan.skillRole.name} requirement`}
          data-testid={`button-delete-${plan.id}`}
        >
          <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      </div>

      <div className="flex items-center gap-2 mb-2">
        <div
          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
          style={{ backgroundColor: plan.skillRole.color || "#6366f1" }}
        />
        <span className="text-sm font-medium truncate">{plan.skillRole.name}</span>
      </div>

      <div className="flex items-center justify-between gap-2">
        {plan.location && (
          <div className="flex items-center gap-1 text-xs text-muted-foreground truncate">
            <MapPin className="h-3 w-3 flex-shrink-0" />
            <span className="truncate">{plan.location.name}</span>
          </div>
        )}
        <Badge variant="secondary" className="ml-auto flex-shrink-0">
          <Users2 className="h-3 w-3 mr-1" />
          {plan.requiredCount}
        </Badge>
      </div>
    </Card>
  );
}
