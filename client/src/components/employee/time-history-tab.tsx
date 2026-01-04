import { Clock, Calendar, MapPin, LogIn, LogOut, Timer, Coffee } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { formatDuration, formatTimeDisplay, formatDateDisplay, getStatusColor, getStatusLabel } from "./employee-utils";
import type { TimeEntryWithLocation } from "./employee-types";

interface TimeHistoryTabProps {
  entries: TimeEntryWithLocation[] | undefined;
}

export function TimeHistoryTab({ entries }: TimeHistoryTabProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Time Entries
        </CardTitle>
        <CardDescription>Complete history of clock in/out records</CardDescription>
      </CardHeader>
      <CardContent>
        {entries && entries.length > 0 ? (
          <div className="space-y-4">
            {entries.map((entry, index) => {
              const isNewDay = index === 0 ||
                formatDateDisplay(entry.clockInTime) !== formatDateDisplay(entries[index - 1].clockInTime);

              return (
                <div key={entry.id}>
                  {isNewDay && (
                    <div className="flex items-center gap-2 mb-4 mt-6 first:mt-0">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm font-medium text-muted-foreground">
                        {formatDateDisplay(entry.clockInTime)}
                      </span>
                      <Separator className="flex-1" />
                    </div>
                  )}

                  <div
                    className="relative pl-8 pb-4 border-l-2 border-muted ml-2 last:border-l-0"
                    data-testid={`entry-${entry.id}`}
                  >
                    <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-background border-2 border-primary" />

                    <div className="bg-muted/30 rounded-lg p-4">
                      <div className="flex items-start justify-between gap-4 flex-wrap">
                        <div className="flex items-center gap-3">
                          <Badge className={getStatusColor(entry.status)}>
                            {getStatusLabel(entry.status)}
                          </Badge>
                          {entry.location && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <MapPin className="h-3 w-3" />
                              {entry.location.name}
                            </div>
                          )}
                        </div>

                        {entry.clockOutTime && (
                          <div className="text-right">
                            <p className="text-lg font-mono font-bold">
                              {formatDuration(entry.clockInTime, entry.clockOutTime)}
                            </p>
                            <p className="text-xs text-muted-foreground">Duration</p>
                          </div>
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                        <div className="flex items-center gap-2">
                          <LogIn className="h-4 w-4 text-green-600" />
                          <div>
                            <p className="text-xs text-muted-foreground">Clock In</p>
                            <p className="font-medium">{formatTimeDisplay(entry.clockInTime)}</p>
                          </div>
                        </div>

                        {entry.clockOutTime ? (
                          <div className="flex items-center gap-2">
                            <LogOut className="h-4 w-4 text-red-600" />
                            <div>
                              <p className="text-xs text-muted-foreground">Clock Out</p>
                              <p className="font-medium">{formatTimeDisplay(entry.clockOutTime)}</p>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Timer className="h-4 w-4 text-primary animate-pulse" />
                            <div>
                              <p className="text-xs text-muted-foreground">In Progress</p>
                              <p className="font-medium text-primary">{formatDuration(entry.clockInTime)}</p>
                            </div>
                          </div>
                        )}

                        {entry.breakStart && (
                          <div className="flex items-center gap-2">
                            <Coffee className="h-4 w-4 text-amber-600" />
                            <div>
                              <p className="text-xs text-muted-foreground">Break Start</p>
                              <p className="font-medium">{formatTimeDisplay(entry.breakStart)}</p>
                            </div>
                          </div>
                        )}

                        {entry.breakEnd && (
                          <div className="flex items-center gap-2">
                            <Coffee className="h-4 w-4 text-green-600" />
                            <div>
                              <p className="text-xs text-muted-foreground">Break End</p>
                              <p className="font-medium">{formatTimeDisplay(entry.breakEnd)}</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No time entries recorded yet</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
