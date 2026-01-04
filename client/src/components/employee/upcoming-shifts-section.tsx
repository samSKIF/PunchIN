import { Clock, MapPin, Calendar } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LoadingSpinner } from "@/components/loading-spinner";
import { format, isToday, isTomorrow } from "date-fns";
import type { Schedule, Location, SkillRole } from "@shared/schema";

export interface UpcomingShift extends Schedule {
  location: Location | null;
  skillRole: SkillRole | null;
}

interface UpcomingShiftsSectionProps {
  upcomingShifts: UpcomingShift[] | undefined;
  isLoading: boolean;
}

export function UpcomingShiftsSection({ upcomingShifts, isLoading }: UpcomingShiftsSectionProps) {
  const getShiftDayLabel = (date: Date): string => {
    if (isToday(date)) return "Today";
    if (isTomorrow(date)) return "Tomorrow";
    return format(date, "EEEE, MMM d");
  };

  const groupShiftsByDay = (shifts: UpcomingShift[]) => {
    const groups: { [key: string]: UpcomingShift[] } = {};
    shifts.forEach(shift => {
      const date = new Date(shift.startTime);
      const key = format(date, "yyyy-MM-dd");
      if (!groups[key]) groups[key] = [];
      groups[key].push(shift);
    });
    return Object.entries(groups).sort(([a], [b]) => a.localeCompare(b));
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="max-w-md mx-auto space-y-4">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Upcoming Shifts
        </h2>

        {!upcomingShifts || upcomingShifts.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center">
              <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No upcoming shifts scheduled</p>
              <p className="text-sm text-muted-foreground mt-1">Your schedule will appear here when shifts are assigned</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {groupShiftsByDay(upcomingShifts).map(([dateKey, shifts]) => {
              const shiftDate = new Date(shifts[0].startTime);
              return (
                <div key={dateKey}>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">
                    {getShiftDayLabel(shiftDate)}
                  </h3>
                  <div className="space-y-2">
                    {shifts.map(shift => (
                      <Card key={shift.id} className="overflow-hidden">
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <Clock className="h-4 w-4 text-muted-foreground" />
                                <span className="font-medium">
                                  {format(new Date(shift.startTime), "h:mm a")} - {format(new Date(shift.endTime), "h:mm a")}
                                </span>
                              </div>
                              {shift.location && (
                                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                  <MapPin className="h-4 w-4" />
                                  <span>{shift.location.name}</span>
                                </div>
                              )}
                              {shift.skillRole && (
                                <div className="mt-2">
                                  <Badge 
                                    variant="secondary"
                                    style={shift.skillRole.color ? { 
                                      backgroundColor: shift.skillRole.color + "20",
                                      color: shift.skillRole.color,
                                      borderColor: shift.skillRole.color
                                    } : undefined}
                                  >
                                    {shift.skillRole.name}
                                  </Badge>
                                </div>
                              )}
                            </div>
                            <div className="text-right text-sm text-muted-foreground">
                              {(() => {
                                const start = new Date(shift.startTime);
                                const end = new Date(shift.endTime);
                                const hours = (end.getTime() - start.getTime()) / (1000 * 60 * 60);
                                return `${hours.toFixed(1)}h`;
                              })()}
                            </div>
                          </div>
                          {shift.notes && (
                            <p className="text-sm text-muted-foreground mt-2 border-t pt-2">
                              {shift.notes}
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
