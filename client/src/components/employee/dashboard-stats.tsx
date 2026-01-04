/**
 * Dashboard Stats Component - Displays overview statistics
 * @module components/employee/dashboard-stats
 */
import { Users, Clock, Coffee, MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { User, Location, TimeEntry } from "@shared/schema";

interface ActiveTimeEntry extends TimeEntry {
  user: User;
  location: Location | null;
}

interface DashboardStatsProps {
  employees: User[] | undefined;
  activeTimeEntries: ActiveTimeEntry[] | undefined;
  locations: Location[] | undefined;
}

export function DashboardStats({ employees, activeTimeEntries, locations }: DashboardStatsProps) {
  const stats = {
    total: employees?.length || 0,
    active: employees?.filter((e) => e.isActive).length || 0,
    clockedIn: activeTimeEntries?.filter((e) => e.status === "clocked_in").length || 0,
    onBreak: activeTimeEntries?.filter((e) => e.status === "on_break").length || 0,
  };

  const locationStats = locations?.map(loc => ({
    ...loc,
    clockedInCount: activeTimeEntries?.filter(e => e.locationId === loc.id).length || 0,
  })) || [];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="stat-total-employees">{stats.total}</div>
            <p className="text-xs text-muted-foreground">{stats.active} active</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Currently Working</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600" data-testid="stat-clocked-in">{stats.clockedIn}</div>
            <p className="text-xs text-muted-foreground">Clocked in now</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">On Break</CardTitle>
            <Coffee className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-amber-600" data-testid="stat-on-break">{stats.onBreak}</div>
            <p className="text-xs text-muted-foreground">Taking a break</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Locations</CardTitle>
            <MapPin className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="stat-locations">{locations?.length || 0}</div>
            <p className="text-xs text-muted-foreground">Work locations</p>
          </CardContent>
        </Card>
      </div>

      {locationStats.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Location Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {locationStats.map((loc) => (
                <Badge 
                  key={loc.id} 
                  variant={loc.clockedInCount > 0 ? "default" : "secondary"}
                  className="text-sm py-1 px-3"
                  data-testid={`location-badge-${loc.id}`}
                >
                  {loc.name}: {loc.clockedInCount} active
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
