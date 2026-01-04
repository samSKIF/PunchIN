/**
 * Active Time Entries List Component
 * @module components/employee/active-time-entries-list
 */
import { Clock, MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { EmptyState } from "@/components/empty-state";
import type { User, TimeEntry, Location } from "@shared/schema";
import { getInitials } from "./employee-utils";

interface ActiveTimeEntry extends TimeEntry {
  user: User;
  location: Location | null;
}

interface ActiveTimeEntriesListProps {
  entries: ActiveTimeEntry[] | undefined;
  onEmployeeClick?: (userId: string) => void;
}

function formatDuration(startTime: Date): string {
  const now = new Date();
  const diff = now.getTime() - new Date(startTime).getTime();
  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

function formatTime(date: Date | string): string {
  return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function ActiveTimeEntriesList({ entries, onEmployeeClick }: ActiveTimeEntriesListProps) {
  if (!entries || entries.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Active Time Entries
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={Clock}
            title="No active time entries"
            description="No employees are currently clocked in."
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center gap-2">
          <Clock className="h-5 w-5" />
          Active Time Entries ({entries.length})
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[300px]">
          <div className="space-y-3">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover-elevate cursor-pointer"
                onClick={() => onEmployeeClick?.(entry.userId)}
                data-testid={`active-entry-${entry.id}`}
              >
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    {entry.user.profilePictureUrl && (
                      <AvatarImage src={entry.user.profilePictureUrl} />
                    )}
                    <AvatarFallback>{getInitials(entry.user.fullName)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-medium">{entry.user.fullName}</p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      <span>{entry.location?.name || "Unknown location"}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <Badge variant={entry.status === "clocked_in" ? "default" : "secondary"}>
                    {entry.status === "clocked_in" ? "Working" : "On Break"}
                  </Badge>
                  <p className="text-sm text-muted-foreground mt-1">
                    {formatTime(entry.clockInTime)} ({formatDuration(new Date(entry.clockInTime))})
                  </p>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
