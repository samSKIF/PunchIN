import { format } from "date-fns";
import { ChevronLeft, ChevronRight, Send, Clock, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Location } from "@shared/schema";
import type { ViewMode } from "./types";

interface SchedulerHeaderProps {
  locations: Location[];
  selectedLocationId: string;
  onLocationChange: (locationId: string) => void;
  currentWeekStart: Date;
  weekEnd: Date;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  unpublishedCount: number;
  onPublish: () => void;
  isPublishing: boolean;
}

/**
 * Scheduler toolbar component with location selector, week navigation, view toggles, and publish button.
 */
export function SchedulerHeader({
  locations, selectedLocationId, onLocationChange,
  currentWeekStart, weekEnd, onPrevWeek, onNextWeek,
  viewMode, onViewModeChange, unpublishedCount, onPublish, isPublishing
}: SchedulerHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
      <div className="flex items-center gap-3">
        <Select value={selectedLocationId} onValueChange={onLocationChange}>
          <SelectTrigger className="w-[200px]" data-testid="select-location">
            <SelectValue placeholder="Select location" />
          </SelectTrigger>
          <SelectContent>
            {locations.map(loc => (
              <SelectItem key={loc.id} value={loc.id}>{loc.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon" onClick={onPrevWeek} data-testid="button-prev-week">
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium min-w-[180px] text-center">
            {format(currentWeekStart, "MMM d")} - {format(weekEnd, "MMM d, yyyy")}
          </span>
          <Button variant="outline" size="icon" onClick={onNextWeek} data-testid="button-next-week">
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          variant={viewMode === "employee" ? "default" : "outline"}
          size="sm"
          onClick={() => onViewModeChange("employee")}
          data-testid="button-view-employee"
        >
          <Users className="h-4 w-4 mr-1" />
          By Employee
        </Button>
        <Button
          variant={viewMode === "skill" ? "default" : "outline"}
          size="sm"
          onClick={() => onViewModeChange("skill")}
          data-testid="button-view-skill"
        >
          <Clock className="h-4 w-4 mr-1" />
          By Skill
        </Button>
      </div>

      <Button
        onClick={onPublish}
        disabled={!unpublishedCount || isPublishing}
        data-testid="button-publish"
      >
        <Send className="h-4 w-4 mr-2" />
        Publish {unpublishedCount ? `(${unpublishedCount})` : ""}
      </Button>
    </div>
  );
}
