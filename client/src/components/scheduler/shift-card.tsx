import { format } from "date-fns";
import { Clock } from "lucide-react";
import type { ScheduleWithRelations } from "./types";

interface ShiftCardProps {
  shift: ScheduleWithRelations;
  onClick: (e: React.MouseEvent) => void;
}

export function ShiftCard({ shift, onClick }: ShiftCardProps) {
  const startTime = format(new Date(shift.startTime), "HH:mm");
  const endTime = format(new Date(shift.endTime), "HH:mm");
  const roleColor = shift.skillRole?.color || "#6366f1";
  const isDraft = !shift.isPublished;

  return (
    <div
      onClick={onClick}
      className={`text-xs p-1.5 rounded-md border cursor-pointer ${isDraft ? "border-dashed opacity-75" : ""}`}
      style={{ 
        backgroundColor: `${roleColor}20`,
        borderColor: roleColor,
      }}
      data-testid={`shift-card-${shift.id}`}
    >
      <div className="flex items-center gap-1 font-medium">
        <Clock className="h-3 w-3" />
        {startTime} - {endTime}
      </div>
      {shift.skillRole && (
        <div className="mt-0.5 truncate" style={{ color: roleColor }}>
          {shift.skillRole.name}
        </div>
      )}
      {shift.user && !shift.userId && (
        <div className="mt-0.5 text-muted-foreground truncate">
          Unassigned
        </div>
      )}
    </div>
  );
}
