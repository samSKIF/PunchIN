import { format } from "date-fns";
import { Plus } from "lucide-react";
import { SchedulerTableHeader } from "./scheduler-table-header";
import { isLocationClosed, isDateInPast, getSchedulesForSkillCell } from "./scheduler-utils";
import type { ScheduleWithRelations, AvailabilityData } from "./types";
import type { SkillRole } from "@shared/schema";

interface SkillScheduleGridProps {
  weekDays: Date[];
  skillRoles: SkillRole[] | undefined;
  schedules: ScheduleWithRelations[] | undefined;
  availabilityData: AvailabilityData | undefined;
  onCellClick: (day: Date, userId: string | null, skillRoleId: string | null) => void;
  onShiftClick: (shift: ScheduleWithRelations, e: React.MouseEvent) => void;
}

/**
 * Skill-based schedule grid showing shifts organized by skill role rows.
 */
export function SkillScheduleGrid({
  weekDays,
  skillRoles,
  schedules,
  availabilityData,
  onCellClick,
  onShiftClick
}: SkillScheduleGridProps) {
  return (
    <table className="w-full border-collapse" data-testid="schedule-table-skill">
      <SchedulerTableHeader label="Skill" weekDays={weekDays} availabilityData={availabilityData} />
      <tbody>
        {skillRoles?.map(role => (
          <tr key={role.id} className="group">
            <td className="p-2 text-sm border-r border-b">
              <div className="flex items-center gap-2">
                <div 
                  className="w-3 h-3 rounded-full shrink-0" 
                  style={{ backgroundColor: role.color || "#6366f1" }} 
                />
                <span className="font-medium">{role.name}</span>
              </div>
            </td>
            {weekDays.map((day, i) => {
              const shifts = getSchedulesForSkillCell(schedules, role.id, day);
              const closed = isLocationClosed(availabilityData, i);
              const isPast = isDateInPast(day);
              const isBlocked = closed || isPast;
              return (
                <td 
                  key={i} 
                  className={`p-1 border-b align-top min-h-[80px] ${isBlocked ? "bg-muted-foreground/10" : "cursor-pointer hover-elevate"}`}
                  onClick={() => !isBlocked && onCellClick(day, null, role.id)}
                  data-testid={`skill-cell-${role.id}-${i}`}
                >
                  <div className="space-y-1 min-h-[60px]">
                    {shifts.map(shift => {
                      const skillColor = role.color || "#6366f1";
                      return (
                        <div 
                          key={shift.id}
                          className={`text-xs p-1.5 rounded cursor-pointer ${!shift.isPublished ? "border border-dashed border-muted-foreground/30" : ""}`}
                          style={{ backgroundColor: `${skillColor}20` }}
                          onClick={(e) => onShiftClick(shift, e)}
                          data-testid={`skill-shift-${shift.id}`}
                        >
                          <div className="font-medium truncate">
                            {shift.user?.fullName || "Open Shift"}
                          </div>
                          <div className="text-muted-foreground">
                            {format(new Date(shift.startTime), "HH:mm")} - {format(new Date(shift.endTime), "HH:mm")}
                          </div>
                        </div>
                      );
                    })}
                    {shifts.length === 0 && !isBlocked && (
                      <div className="text-xs text-muted-foreground italic p-1 text-center">
                        Click to add
                      </div>
                    )}
                  </div>
                </td>
              );
            })}
          </tr>
        ))}
        <tr className="bg-muted/50">
          <td className="p-2 text-sm font-medium border-r border-b">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Plus className="h-4 w-4" />
              No Skill
            </div>
          </td>
          {weekDays.map((day, i) => {
            const shifts = getSchedulesForSkillCell(schedules, null, day);
            const closed = isLocationClosed(availabilityData, i);
            const isPast = isDateInPast(day);
            const isBlocked = closed || isPast;
            return (
              <td 
                key={i} 
                className={`p-1 border-b align-top min-h-[80px] ${isBlocked ? "bg-muted-foreground/10" : "cursor-pointer hover-elevate"}`}
                onClick={() => !isBlocked && onCellClick(day, null, null)}
                data-testid={`skill-cell-none-${i}`}
              >
                <div className="space-y-1 min-h-[60px]">
                  {shifts.map(shift => (
                    <div 
                      key={shift.id}
                      className={`text-xs p-1.5 rounded cursor-pointer ${shift.isPublished ? "bg-muted" : "bg-muted border border-dashed border-muted-foreground/30"}`}
                      onClick={(e) => onShiftClick(shift, e)}
                    >
                      <div className="font-medium truncate">
                        {shift.user?.fullName || "Open Shift"}
                      </div>
                      <div className="text-muted-foreground">
                        {format(new Date(shift.startTime), "HH:mm")} - {format(new Date(shift.endTime), "HH:mm")}
                      </div>
                    </div>
                  ))}
                  {shifts.length === 0 && !isBlocked && (
                    <div className="text-xs text-muted-foreground italic p-1 text-center">
                      Click to add
                    </div>
                  )}
                </div>
              </td>
            );
          })}
        </tr>
      </tbody>
    </table>
  );
}
