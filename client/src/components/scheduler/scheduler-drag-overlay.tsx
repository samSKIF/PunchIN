import { DragOverlay } from "@dnd-kit/core";
import type { DragData, ShiftDragData } from "./types";

interface SchedulerDragOverlayProps {
  activeDragData: DragData | null;
  activeShiftDragData: ShiftDragData | null;
}

/**
 * Displays the drag overlay for employee and shift drag operations.
 */
export function SchedulerDragOverlay({ activeDragData, activeShiftDragData }: SchedulerDragOverlayProps) {
  return (
    <DragOverlay>
      {activeDragData && (
        <div className="p-2 bg-primary text-primary-foreground rounded-md shadow-lg text-sm">
          {activeDragData.employeeName}
        </div>
      )}
      {activeShiftDragData && (
        <div 
          className="p-2 rounded-md shadow-lg text-sm border"
          style={{ 
            backgroundColor: activeShiftDragData.shift.skillRole?.color ? `${activeShiftDragData.shift.skillRole.color}40` : "#6366f140",
            borderColor: activeShiftDragData.shift.skillRole?.color || "#6366f1",
          }}
        >
          <div className="font-medium">
            {activeShiftDragData.startTime} - {activeShiftDragData.endTime}
          </div>
          {activeShiftDragData.shift.skillRole && (
            <div className="text-xs" style={{ color: activeShiftDragData.shift.skillRole.color || "#6366f1" }}>
              {activeShiftDragData.shift.skillRole.name}
            </div>
          )}
        </div>
      )}
    </DragOverlay>
  );
}
