/**
 * Time Entries History Component
 * @module components/employee/time-entries-history
 */
import { Clock, MapPin, LogIn, LogOut, Coffee } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { EmptyState } from "@/components/empty-state";
import type { TimeEntry, Location } from "@shared/schema";
import { formatDuration, formatTimeDisplay, formatDateDisplay, getStatusColor, getStatusLabel } from "./employee-utils";

interface TimeEntryWithLocation extends TimeEntry {
  location: Location | null;
}

interface TimeEntriesHistoryProps {
  entries: TimeEntryWithLocation[] | undefined;
  maxHeight?: string;
}

export function TimeEntriesHistory({ entries, maxHeight = "400px" }: TimeEntriesHistoryProps) {
  if (!entries || entries.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Time History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={Clock}
            title="No time entries yet"
            description="Time entries will appear here once recorded."
          />
        </CardContent>
      </Card>
    );
  }

  const groupedEntries = entries.reduce((groups, entry) => {
    const date = formatDateDisplay(entry.clockInTime);
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(entry);
    return groups;
  }, {} as Record<string, TimeEntryWithLocation[]>);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Time History
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea style={{ height: maxHeight }}>
          <div className="space-y-6">
            {Object.entries(groupedEntries).map(([date, dayEntries]) => (
              <div key={date}>
                <h3 className="text-sm font-medium text-muted-foreground mb-3">{date}</h3>
                <div className="space-y-2">
                  {dayEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/30"
                      data-testid={`time-entry-${entry.id}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex flex-col items-center">
                          <LogIn className="h-4 w-4 text-green-600" />
                          <div className="w-px h-4 bg-border" />
                          {entry.clockOutTime ? (
                            <LogOut className="h-4 w-4 text-red-600" />
                          ) : (
                            <Clock className="h-4 w-4 text-blue-600 animate-pulse" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">
                              {formatTimeDisplay(entry.clockInTime)}
                            </span>
                            <span className="text-muted-foreground">-</span>
                            <span className="font-medium">
                              {entry.clockOutTime ? formatTimeDisplay(entry.clockOutTime) : "In progress"}
                            </span>
                          </div>
                          {entry.location && (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground">
                              <MapPin className="h-3 w-3" />
                              {entry.location.name}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge className={getStatusColor(entry.status)}>
                          {getStatusLabel(entry.status)}
                        </Badge>
                        <p className="text-sm text-muted-foreground mt-1">
                          {formatDuration(entry.clockInTime, entry.clockOutTime)}
                        </p>
                        {entry.breakMinutes && entry.breakMinutes > 0 && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground justify-end mt-1">
                            <Coffee className="h-3 w-3" />
                            {entry.breakMinutes}m break
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
