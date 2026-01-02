import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subWeeks, subMonths } from "date-fns";
import { 
  BarChart3, 
  Clock, 
  Users, 
  CheckCircle, 
  Tag,
  ChevronDown,
  Calendar,
  TrendingUp,
  TrendingDown
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { AdminHeader } from "@/components/admin-header";
import { LoadingSpinner } from "@/components/loading-spinner";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { apiRequest } from "@/lib/queryClient";

type ReportType = "overview" | "scheduled-vs-actual-hours" | "scheduled-vs-actual-clockins" | "on-time-arrival" | "labor-by-skill";
type DatePreset = "this-week" | "last-week" | "this-month" | "last-month";

interface ReportData {
  scheduledHoursByDay: Record<string, number>;
  actualHoursByDay: Record<string, number>;
  scheduledClockInsByDay: Record<string, number>;
  actualClockInsByDay: Record<string, number>;
  onTimeStats: {
    total: number;
    onTime: number;
    early: number;
    late: number;
    onTimePercentage: number;
  };
  onTimeArrivals: Array<{
    userId: string;
    fullName: string;
    scheduledStart: string;
    actualStart: string;
    difference: number;
  }>;
  laborBySkill: Array<{
    skillName: string;
    color: string;
    scheduledHours: number;
    actualHours: number;
  }>;
  summary: {
    totalScheduledHours: number;
    totalActualHours: number;
    totalScheduledShifts: number;
    totalActualClockIns: number;
    totalEmployees: number;
  };
}

const reportTypes = [
  { id: "overview" as ReportType, label: "Overview", icon: BarChart3 },
  { id: "scheduled-vs-actual-hours" as ReportType, label: "Scheduled vs Actual Hours", icon: Clock },
  { id: "scheduled-vs-actual-clockins" as ReportType, label: "Scheduled vs Actual Clock-Ins", icon: Users },
  { id: "on-time-arrival" as ReportType, label: "On-Time Arrival", icon: CheckCircle },
  { id: "labor-by-skill" as ReportType, label: "Labor By Skill", icon: Tag },
];

const datePresets = [
  { id: "this-week" as DatePreset, label: "This Week" },
  { id: "last-week" as DatePreset, label: "Last Week" },
  { id: "this-month" as DatePreset, label: "This Month" },
  { id: "last-month" as DatePreset, label: "Last Month" },
];

function getDateRange(preset: DatePreset): { start: Date; end: Date } {
  const now = new Date();
  switch (preset) {
    case "this-week":
      return { start: startOfWeek(now, { weekStartsOn: 0 }), end: endOfWeek(now, { weekStartsOn: 0 }) };
    case "last-week":
      const lastWeek = subWeeks(now, 1);
      return { start: startOfWeek(lastWeek, { weekStartsOn: 0 }), end: endOfWeek(lastWeek, { weekStartsOn: 0 }) };
    case "this-month":
      return { start: startOfMonth(now), end: endOfMonth(now) };
    case "last-month":
      const lastMonth = subMonths(now, 1);
      return { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) };
    default:
      return { start: startOfWeek(now, { weekStartsOn: 0 }), end: endOfWeek(now, { weekStartsOn: 0 }) };
  }
}

export default function ReportsPage() {
  const [activeReport, setActiveReport] = useState<ReportType>("overview");
  const [datePreset, setDatePreset] = useState<DatePreset>("this-week");
  
  const dateRange = useMemo(() => getDateRange(datePreset), [datePreset]);
  
  const { data: reportData, isLoading } = useQuery<ReportData>({
    queryKey: ["/api/reports/data", { startDate: dateRange.start.toISOString(), endDate: dateRange.end.toISOString() }],
    queryFn: async () => {
      const res = await apiRequest(
        "GET",
        `/api/reports/data?startDate=${dateRange.start.toISOString()}&endDate=${dateRange.end.toISOString()}`
      );
      return res.json();
    },
  });

  const chartData = useMemo(() => {
    if (!reportData) return [];
    
    const allDays = new Set([
      ...Object.keys(reportData.scheduledHoursByDay),
      ...Object.keys(reportData.actualHoursByDay),
    ]);
    
    const sortedDays = Array.from(allDays).sort();
    
    return sortedDays.map(day => ({
      date: day,
      dayLabel: format(new Date(day), "EEE MM/dd"),
      scheduledHours: Math.round((reportData.scheduledHoursByDay[day] || 0) * 10) / 10,
      actualHours: Math.round((reportData.actualHoursByDay[day] || 0) * 10) / 10,
      scheduledClockIns: reportData.scheduledClockInsByDay[day] || 0,
      actualClockIns: reportData.actualClockInsByDay[day] || 0,
    }));
  }, [reportData]);

  const currentPresetLabel = datePresets.find(p => p.id === datePreset)?.label || "Select Range";

  const renderSidebar = () => (
    <div className="w-64 border-r bg-muted/30 p-4 space-y-1 shrink-0">
      <h3 className="font-semibold text-sm text-muted-foreground mb-3 px-2">REPORTS</h3>
      {reportTypes.map((report) => {
        const Icon = report.icon;
        const isActive = activeReport === report.id;
        return (
          <Button
            key={report.id}
            variant={isActive ? "secondary" : "ghost"}
            className={`w-full justify-start ${isActive ? "border-l-2 border-l-primary rounded-l-none" : ""}`}
            onClick={() => setActiveReport(report.id)}
            data-testid={`report-nav-${report.id}`}
          >
            <Icon className="h-4 w-4 mr-2" />
            {report.label}
          </Button>
        );
      })}
    </div>
  );

  const renderDatePicker = () => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="date-range-picker">
          <Calendar className="h-4 w-4" />
          {currentPresetLabel}
          <ChevronDown className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {datePresets.map((preset) => (
          <DropdownMenuItem
            key={preset.id}
            onClick={() => setDatePreset(preset.id)}
            data-testid={`date-preset-${preset.id}`}
          >
            {preset.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const renderOverview = () => (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card data-testid="card-total-scheduled-hours">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium">Total Scheduled Hours</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="value-total-scheduled-hours">{Math.round(reportData?.summary?.totalScheduledHours || 0)}h</div>
            <p className="text-xs text-muted-foreground">For selected period</p>
          </CardContent>
        </Card>
        <Card data-testid="card-total-actual-hours">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium">Total Actual Hours</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="value-total-actual-hours">{Math.round(reportData?.summary?.totalActualHours || 0)}h</div>
            <div className="flex items-center gap-1 text-xs">
              {(reportData?.summary?.totalActualHours || 0) >= (reportData?.summary?.totalScheduledHours || 0) ? (
                <TrendingUp className="h-3 w-3 text-green-500" />
              ) : (
                <TrendingDown className="h-3 w-3 text-destructive" />
              )}
              <span className="text-muted-foreground">vs scheduled</span>
            </div>
          </CardContent>
        </Card>
        <Card data-testid="card-scheduled-shifts">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium">Scheduled Shifts</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="value-scheduled-shifts">{reportData?.summary?.totalScheduledShifts || 0}</div>
            <p className="text-xs text-muted-foreground">Published shifts</p>
          </CardContent>
        </Card>
        <Card data-testid="card-on-time-rate">
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-2">
            <CardTitle className="text-sm font-medium">On-Time Rate</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="value-on-time-rate">{reportData?.onTimeStats?.onTimePercentage || 0}%</div>
            <p className="text-xs text-muted-foreground">
              {reportData?.onTimeStats?.onTime || 0} of {reportData?.onTimeStats?.total || 0} arrivals
            </p>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-overview-hours-chart">
        <CardHeader>
          <CardTitle>Scheduled vs Actual Hours</CardTitle>
        </CardHeader>
        <CardContent>
          {chartData.length === 0 ? (
            <div className="h-[300px] flex items-center justify-center text-muted-foreground" data-testid="overview-hours-empty">
              No data for selected period
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="dayLabel" className="text-xs" />
                <YAxis className="text-xs" />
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
        </CardContent>
      </Card>
    </div>
  );

  const renderScheduledVsActualHours = () => (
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

  const renderScheduledVsActualClockIns = () => (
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

  const renderOnTimeArrival = () => {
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
                    <div key={idx} className="flex items-center justify-between py-2 border-b last:border-0" data-testid={`arrival-row-${idx}`}>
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
  };

  const renderLaborBySkill = () => {
    const laborBySkill = reportData?.laborBySkill || [];
    
    return (
      <div className="space-y-6" data-testid="labor-by-skill-report">
        <Card data-testid="card-labor-chart">
          <CardHeader>
            <CardTitle>Labor Hours by Skill Role</CardTitle>
          </CardHeader>
          <CardContent>
            {laborBySkill.length === 0 ? (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground" data-testid="empty-labor-chart">
                No skill role data for selected period
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart 
                  data={laborBySkill}
                  layout="vertical"
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis type="number" className="text-xs" />
                  <YAxis dataKey="skillName" type="category" className="text-xs" width={120} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "hsl(var(--card))", 
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "var(--radius)",
                    }} 
                  />
                  <Legend />
                  <Bar dataKey="scheduledHours" name="Scheduled Hours" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                  <Bar dataKey="actualHours" name="Actual Hours" fill="hsl(var(--chart-2))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {laborBySkill.map((skill, idx) => (
            <Card key={skill.skillName} data-testid={`skill-card-${idx}`}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: skill.color }}
                  />
                  <span data-testid={`skill-name-${idx}`}>{skill.skillName}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">Scheduled</span>
                    <span className="font-medium" data-testid={`skill-scheduled-${idx}`}>{Math.round(skill.scheduledHours * 10) / 10}h</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground text-sm">Actual</span>
                    <span className="font-medium" data-testid={`skill-actual-${idx}`}>{Math.round(skill.actualHours * 10) / 10}h</span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t">
                    <span className="text-muted-foreground text-sm">Variance</span>
                    <div className="flex items-center gap-1">
                      {skill.actualHours >= skill.scheduledHours ? (
                        <TrendingUp className="h-3 w-3 text-green-500" />
                      ) : (
                        <TrendingDown className="h-3 w-3 text-destructive" />
                      )}
                      <span className={skill.actualHours >= skill.scheduledHours ? "text-green-600" : "text-destructive"} data-testid={`skill-variance-${idx}`}>
                        {Math.round((skill.actualHours - skill.scheduledHours) * 10) / 10}h
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center h-64" data-testid="reports-loading">
          <LoadingSpinner />
        </div>
      );
    }

    switch (activeReport) {
      case "overview":
        return renderOverview();
      case "scheduled-vs-actual-hours":
        return renderScheduledVsActualHours();
      case "scheduled-vs-actual-clockins":
        return renderScheduledVsActualClockIns();
      case "on-time-arrival":
        return renderOnTimeArrival();
      case "labor-by-skill":
        return renderLaborBySkill();
      default:
        return renderOverview();
    }
  };

  const activeReportLabel = reportTypes.find(r => r.id === activeReport)?.label || "Overview";

  return (
    <div className="min-h-screen bg-background" data-testid="reports-page">
      <AdminHeader
        showBackButton
        pageTitle="Reports"
        pageDescription="Analytics and insights"
      />

      <div className="flex">
        {renderSidebar()}

        <main className="flex-1 p-6" data-testid="reports-main-content">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <h1 className="text-2xl font-bold" data-testid="report-title">{activeReportLabel}</h1>
            {renderDatePicker()}
          </div>

          {renderContent()}
        </main>
      </div>
    </div>
  );
}
