import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import type { ChartDataPoint, ReportData } from "./types";

interface Props {
  chartData: ChartDataPoint[];
  reportData?: ReportData;
}

export function ScheduledVsActualClockInsChart({ chartData, reportData }: Props) {
  return (
    <Card data-testid="card-scheduled-vs-clockins">
      <CardHeader>
        <CardTitle>Scheduled vs Actual Clock-Ins</CardTitle>
      </CardHeader>
      <CardContent>
        {chartData.length === 0 ? (
          <div className="h-[400px] flex items-center justify-center text-muted-foreground" data-testid="empty-clockins-chart">
            No data for selected period
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={400}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="dayLabel" className="text-xs" />
              <YAxis className="text-xs" label={{ value: 'Clock-Ins', angle: -90, position: 'insideLeft' }} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: "hsl(var(--card))", 
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "var(--radius)",
                }} 
              />
              <Legend />
              <Bar dataKey="scheduledClockIns" name="Scheduled Shifts" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="actualClockIns" name="Actual Clock-Ins" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
        <div className="mt-4 grid grid-cols-2 gap-4">
          <div className="text-center p-4 bg-muted/50 rounded-md" data-testid="stat-clockins-scheduled">
            <div className="text-2xl font-bold" data-testid="value-clockins-scheduled">{reportData?.summary?.totalScheduledShifts || 0}</div>
            <div className="text-sm text-muted-foreground">Total Scheduled Shifts</div>
          </div>
          <div className="text-center p-4 bg-muted/50 rounded-md" data-testid="stat-clockins-actual">
            <div className="text-2xl font-bold" data-testid="value-clockins-actual">{reportData?.summary?.totalActualClockIns || 0}</div>
            <div className="text-sm text-muted-foreground">Total Actual Clock-Ins</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
