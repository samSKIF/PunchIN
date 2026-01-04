import { format } from "date-fns";
import { Plus } from "lucide-react";
import { DroppableCell } from "./scheduler-cells";
import { DraggableShift } from "./draggable-shift";
import { SchedulerTableHeader } from "./scheduler-table-header";
import { isLocationClosed, isDateInPast, isEmployeeUnavailable, isEmployeeAvailableOnDate, getSchedulesForCell } from "./scheduler-utils";
import type { ScheduleWithRelations, DragData, ShiftDragData, AvailabilityData } from "./types";
import type { User } from "@shared/schema";

interface EmployeeScheduleGridProps {
  weekDays: Date[];
  employees: User[] | undefined;
  schedules: ScheduleWithRelations[] | undefined;
  availabilityData: AvailabilityData | undefined;
  tenantSettings: { defaultWeeklyHoursLimit: number } | undefined;
  activeDragData: DragData | null;
  activeShiftDragData: ShiftDragData | null;
  eligibleEmployeeIds: Set<string>;
  getScheduledHours: (userId: string) => number;
  onCellClick: (day: Date, userId: string | null) => void;
  onShiftClick: (shift: ScheduleWithRelations, e: React.MouseEvent) => void;
}

/**
 * Employee-based schedule grid showing shifts organized by employee rows.
 */
export function EmployeeScheduleGrid({
  weekDays,
  employees,
  schedules,
  availabilityData,
  tenantSettings,
  activeDragData,
  activeShiftDragData,
  eligibleEmployeeIds,
  getScheduledHours,
  onCellClick,
  onShiftClick
}: EmployeeScheduleGridProps) {
  return (
    <table className="w-full border-collapse" data-testid="schedule-table-employee">
      <SchedulerTableHeader label="Employee" weekDays={weekDays} availabilityData={availabilityData} />
      <tbody>
        <tr className="bg-muted/50">
          <td className="p-2 text-sm font-medium border-r border-b">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-muted-foreground" />
              Open Shifts
            </div>
          </td>
          {weekDays.map((day, i) => {
            const shifts = getSchedulesForCell(schedules, null, day);
            const closed = isLocationClosed(availabilityData, i);
            const isPast = isDateInPast(day);
            const isBlocked = closed || isPast;
            return (
              <DroppableCell 
                key={i} 
                id={`open-${format(day, "yyyy-MM-dd")}`}
                date={day}
                userId={null}
                closed={isBlocked}
                isDragActive={!!activeDragData || !!activeShiftDragData}
                isAvailable={activeDragData ? isEmployeeAvailableOnDate(availabilityData, activeDragData.employeeId, day) : true}
                isEligible={activeShiftDragData ? true : undefined}
                onClick={() => !isBlocked && onCellClick(day, null)}
                hasShifts={shifts.length > 0}
              >
                {shifts.map(shift => (
                  <DraggableShift key={shift.id} shift={shift} onClick={(e) => onShiftClick(shift, e)} />
                ))}
              </DroppableCell>
            );
          })}
        </tr>

        {employees?.map(emp => {
          const scheduledHours = getScheduledHours(emp.id);
          const companyLimit = tenantSettings?.defaultWeeklyHoursLimit || 40;
          const maxHours = emp.useCompanyWeeklyLimit ? companyLimit : (emp.maxWeeklyHours || 40);
          const empUnavailable = (dayIndex: number) => isEmployeeUnavailable(availabilityData, emp.id, dayIndex);
          const isEligibleEmployee = activeShiftDragData ? eligibleEmployeeIds.has(emp.id) : undefined;
          
          let employeeCellClass = "p-2 text-sm border-r border-b transition-colors ";
          if (isEligibleEmployee === true) {
            employeeCellClass += "bg-green-500/10";
          } else if (isEligibleEmployee === false) {
            employeeCellClass += "bg-destructive/10 opacity-50";
          }
          
          return (
            <tr key={emp.id} className="group">
              <td className={employeeCellClass}>
                <div className="font-medium flex items-center gap-2">
                  {isEligibleEmployee === true && (
                    <span className="w-2 h-2 rounded-full bg-green-500 shrink-0" />
                  )}
                  {emp.fullName}
                </div>
                <div className="text-xs text-muted-foreground">
                  {scheduledHours.toFixed(1)}/{maxHours}h
                </div>
              </td>
              {weekDays.map((day, i) => {
                const shifts = getSchedulesForCell(schedules, emp.id, day);
                const closed = isLocationClosed(availabilityData, i);
                const isPast = isDateInPast(day);
                const isBlocked = closed || isPast;
                const unavailable = empUnavailable(i);
                const dragIsAvailable = activeDragData 
                  ? isEmployeeAvailableOnDate(availabilityData, activeDragData.employeeId, day) 
                  : true;
                const isEligibleForShiftDrop = activeShiftDragData 
                  ? eligibleEmployeeIds.has(emp.id) 
                  : undefined;

                return (
                  <DroppableCell 
                    key={i} 
                    id={`${emp.id}-${i}`}
                    date={day}
                    userId={emp.id}
                    closed={isBlocked}
                    isDragActive={!!activeDragData || !!activeShiftDragData}
                    isAvailable={dragIsAvailable}
                    isEligible={isEligibleForShiftDrop}
                    onClick={() => !isBlocked && !unavailable && onCellClick(day, emp.id)}
                    unavailable={unavailable}
                    hasShifts={shifts.length > 0}
                  >
                    {shifts.map(shift => (
                      <DraggableShift key={shift.id} shift={shift} onClick={(e) => onShiftClick(shift, e)} />
                    ))}
                    {unavailable && shifts.length === 0 && (
                      <div className="text-xs text-muted-foreground italic p-1">Unavailable</div>
                    )}
                  </DroppableCell>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
