import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import type { ReportData } from "./types";

interface Props {
  reportData?: ReportData;
}

export function OnTimeArrivalReport({ reportData }: Props) {
  const onTimeStats = reportData?.onTimeStats;
  const pieData = [
    { name: "On Time", value: onTimeStats?.onTime || 0, color: "hsl(var(--chart-2))" },
    { name: "Early", value: onTimeStats?.early || 0, color: "hsl(var(--primary))" },
    { name: "Late", value: onTimeStats?.late || 0, color: "hsl(var(--destructive))" },
  ].filter(d => d.value > 0);
  const arrivals = reportData?.onTimeArrivals || [];

  return (
    <div className="space-y-6" data-testid="on-time-arrival-report">
      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="card-on-time-rate-detail">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">On-Time Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold" data-testid="value-on-time-percentage">{onTimeStats?.onTimePercentage || 0}%</div>
          </CardContent>
        </Card>
        <Card data-testid="card-on-time-count">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">On Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600" data-testid="value-on-time-count">{onTimeStats?.onTime || 0}</div>
            <p className="text-xs text-muted-foreground">Within 5 min of scheduled</p>
          </CardContent>
        </Card>
        <Card data-testid="card-early-count">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Early</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600" data-testid="value-early-count">{onTimeStats?.early || 0}</div>
            <p className="text-xs text-muted-foreground">More than 5 min early</p>
          </CardContent>
        </Card>
        <Card data-testid="card-late-count">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Late</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive" data-testid="value-late-count">{onTimeStats?.late || 0}</div>
            <p className="text-xs text-muted-foreground">More than 5 min late</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card data-testid="card-arrival-distribution">
          <CardHeader>
            <CardTitle>Arrival Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length === 0 ? (
              <div className="h-[250px] flex items-center justify-center text-muted-foreground" data-testid="arrival-distribution-empty">
                No arrival data
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={2}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-recent-arrivals">
          <CardHeader>
            <CardTitle>Recent Arrivals</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {arrivals.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground" data-testid="empty-arrivals">
                  No arrival data
                </div>
              ) : (
                arrivals.slice(0, 10).map((arrival, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 py-2 border-b last:border-0" data-testid={`arrival-row-${idx}`}>
                    <div>
                      <div className="font-medium" data-testid={`arrival-name-${idx}`}>{arrival.fullName}</div>
                      <div className="text-xs text-muted-foreground">
                        {format(new Date(arrival.scheduledStart), "MMM d, h:mm a")}
                      </div>
                    </div>
                    <Badge 
                      variant={
                        arrival.difference <= 5 && arrival.difference >= -5 ? "default" : 
                        arrival.difference < -5 ? "secondary" : 
                        "destructive"
                      }
                      data-testid={`arrival-badge-${idx}`}
                    >
                      {arrival.difference <= 5 && arrival.difference >= -5 ? (
                        "On Time"
                      ) : arrival.difference < -5 ? (
                        `${Math.abs(arrival.difference)}m early`
                      ) : (
                        `${arrival.difference}m late`
                      )}
                    </Badge>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
