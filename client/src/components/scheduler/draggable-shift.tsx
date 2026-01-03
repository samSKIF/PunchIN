import { useDraggable } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { format } from "date-fns";
import { Clock, GripVertical } from "lucide-react";
import type { ScheduleWithRelations, ShiftDragData } from "./types";

interface DraggableShiftProps {
  shift: ScheduleWithRelations;
  onClick: (e: React.MouseEvent) => void;
}

export function DraggableShift({ shift, onClick }: DraggableShiftProps) {
  const startTime = format(new Date(shift.startTime), "HH:mm");
  const endTime = format(new Date(shift.endTime), "HH:mm");
  const roleColor = shift.skillRole?.color || "#6366f1";
  const isDraft = !shift.isPublished;

  const dragData: ShiftDragData = {
    type: "shift",
    shiftId: shift.id,
    shift,
    skillRoleId: shift.skillRoleId,
    startTime,
    endTime,
  };

  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `shift-${shift.id}`,
    data: dragData,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    backgroundColor: `${roleColor}20`,
    borderColor: roleColor,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`text-xs p-1.5 rounded-md border cursor-grab ${isDraft ? "border-dashed opacity-75" : ""} ${isDragging ? "z-50" : ""}`}
      data-testid={`shift-card-${shift.id}`}
    >
      <div className="flex items-center gap-1">
        <div 
          {...attributes} 
          {...listeners}
          className="cursor-grab touch-none"
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="h-3 w-3 text-muted-foreground" />
        </div>
        <div 
          className="flex-1 cursor-pointer"
          onClick={onClick}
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
          {shift.user && (
            <div className="mt-0.5 text-muted-foreground truncate text-[10px]">
              {shift.user.fullName}
            </div>
          )}
          {!shift.userId && (
            <div className="mt-0.5 text-muted-foreground truncate text-[10px]">
              Unassigned
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
