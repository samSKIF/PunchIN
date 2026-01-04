/**
 * Scheduler cell components for drag-and-drop functionality
 * @module components/scheduler/scheduler-cells
 */
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { GripVertical, Plus } from "lucide-react";
import type { EmployeeWithSkills, DragData, DropData } from "./types";

interface DraggableEmployeeProps {
  employee: EmployeeWithSkills;
  skillRoleId: string | null;
  skillRoleColor?: string;
}

/**
 * A draggable employee card for assignment to shifts
 */
export function DraggableEmployee({ 
  employee, 
  skillRoleId, 
  skillRoleColor 
}: DraggableEmployeeProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: `${employee.id}-${skillRoleId || 'unassigned'}`,
    data: {
      employeeId: employee.id,
      employeeName: employee.fullName,
      skillRoleId,
    } as DragData,
  });

  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
  } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`flex items-center gap-2 p-2 rounded-md border cursor-grab active:cursor-grabbing hover-elevate ${isDragging ? 'opacity-50' : ''}`}
      data-testid={`draggable-employee-${employee.id}`}
    >
      <GripVertical className="h-3 w-3 text-muted-foreground" />
      <div 
        className="w-2 h-2 rounded-full shrink-0" 
        style={{ backgroundColor: skillRoleColor || "#94a3b8" }} 
      />
      <span className="text-sm truncate">{employee.fullName}</span>
    </div>
  );
}

interface DroppableCellProps {
  id: string;
  date: Date;
  userId: string | null;
  closed: boolean;
  isDragActive: boolean;
  isAvailable: boolean;
  isEligible?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  unavailable?: boolean;
  hasShifts?: boolean;
}

/**
 * A droppable cell in the scheduler grid
 */
export function DroppableCell({ 
  id, 
  date, 
  userId, 
  closed, 
  isDragActive,
  isAvailable,
  isEligible,
  onClick, 
  children,
  unavailable = false,
  hasShifts = false,
}: DroppableCellProps) {
  const { isOver, setNodeRef } = useDroppable({
    id,
    data: { date, userId } as DropData,
    disabled: closed,
  });

  let cellClass = "p-1 border-b min-h-[60px] align-top transition-colors ";
  if (closed) {
    cellClass += "bg-muted-foreground/20";
  } else if (isDragActive) {
    if (isEligible !== undefined) {
      if (isEligible) {
        cellClass += isOver ? "bg-green-500/30 ring-2 ring-green-500" : "bg-green-500/10 ring-1 ring-green-500/50";
      } else {
        cellClass += "bg-destructive/10 opacity-50";
      }
    } else if (isAvailable) {
      cellClass += isOver ? "bg-primary/20 ring-2 ring-primary" : "bg-primary/5";
    } else {
      cellClass += "bg-destructive/10 opacity-50";
    }
  } else if (unavailable) {
    cellClass += "bg-stripes";
  } else {
    cellClass += "cursor-pointer hover-elevate";
  }

  const isClickable = !closed && !unavailable;

  return (
    <td 
      ref={setNodeRef}
      className={`${cellClass} group/cell`}
      onClick={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).closest('[data-cell-content]')) {
          if (!closed && !isDragActive && !unavailable) onClick();
        }
      }}
      data-testid={`cell-${id}`}
    >
      <div className="space-y-1 relative h-full min-h-[60px]" data-cell-content>
        {children}
        {isClickable && !hasShifts && (
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover/cell:opacity-100 transition-opacity pointer-events-none">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
              <Plus className="w-5 h-5 text-primary" />
            </div>
          </div>
        )}
        {isClickable && hasShifts && (
          <div className="invisible group-hover/cell:visible mt-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClick();
              }}
              className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 px-2 py-1 rounded bg-primary/10 hover:bg-primary/20 transition-colors"
              data-testid={`add-shift-${id}`}
            >
              <Plus className="w-3 h-3" />
              Add shift
            </button>
          </div>
        )}
      </div>
    </td>
  );
}
