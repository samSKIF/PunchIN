import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { ChartDataPoint, ReportData } from "./types";

interface Props {
  chartData: ChartDataPoint[];
  reportData?: ReportData;
}

export function ScheduledVsActualHoursChart({ chartData, reportData }: Props) {
  return (
    <Card data-testid="card-hours-detail">
      <CardHeader>
        <CardTitle>Scheduled vs Actual Hours</CardTitle>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <div className="h-[400px] flex items-center justify-center text-muted-foreground" data-testid="hours-detail-empty">
            No data for selected period
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="dayLabel" className="text-xs" />
              <YAxis className="text-xs" label={{ value: 'Hours', angle: -90, position: 'insideLeft' }} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: "hsl(var(--card))", 
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "var(--radius)",
                }} 
              />
              <Legend />
              <Bar dataKey="scheduledHours" name="Scheduled Hours" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="actualHours" name="Actual Hours" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="text-center p-4 bg-muted/50 rounded-md" data-testid="stat-hours-scheduled">
            <div className="text-2xl font-bold" data-testid="value-hours-scheduled">{Math.round(reportData?.summary?.totalScheduledHours || 0)}h</div>
            <div className="text-sm text-muted-foreground">Total Scheduled</div>
          </div>
          <div className="text-center p-4 bg-muted/50 rounded-md" data-testid="stat-hours-actual">
            <div className="text-2xl font-bold" data-testid="value-hours-actual">{Math.round(reportData?.summary?.totalActualHours || 0)}h</div>
            <div className="text-sm text-muted-foreground">Total Actual</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
