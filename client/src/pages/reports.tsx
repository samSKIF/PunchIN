import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRoute } from "wouter";
import { format, startOfWeek, endOfWeek } from "date-fns";
import { AdminLayout } from "@/components/admin-layout";
import { LoadingSpinner } from "@/components/loading-spinner";
import { DateRangePicker } from "@/components/date-range-picker";
import { apiRequest } from "@/lib/queryClient";
import {
  ReportType,
  DatePreset,
  DateRange,
  ReportData,
  ChartDataPoint,
  reportTitles,
  ScheduledVsActualHoursChart,
  ScheduledVsActualClockInsChart,
  OnTimeArrivalReport,
  LaborBySkillReport,
  SkillsSpreadReport,
} from "@/components/reports";

export default function ReportsPage() {
  const [, params] = useRoute("/admin/reports/:reportType");
  const reportType = (params?.reportType as ReportType) || "scheduled-hours";
  const [datePreset, setDatePreset] = useState<DatePreset>("this-week");
  const [dateRange, setDateRange] = useState<DateRange>(() => {
    const now = new Date();
    return { 
      start: startOfWeek(now, { weekStartsOn: 0 }), 
      end: endOfWeek(now, { weekStartsOn: 0 }) 
    };
  });

  const handleDateRangeChange = (range: DateRange, preset: DatePreset) => {
    setDateRange(range);
    setDatePreset(preset);
  };
  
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

  const chartData = useMemo<ChartDataPoint[]>(() => {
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

  const renderContent = () => {
    if (reportType === "skills-spread") {
      return <SkillsSpreadReport />;
    }

    if (isLoading) {
      return (
        <div className="flex items-center justify-center h-64" data-testid="reports-loading">
          <LoadingSpinner />
        </div>
      );
    }

    switch (reportType) {
      case "scheduled-hours":
        return <ScheduledVsActualHoursChart chartData={chartData} reportData={reportData} />;
      case "clock-ins":
        return <ScheduledVsActualClockInsChart chartData={chartData} reportData={reportData} />;
      case "on-time":
        return <OnTimeArrivalReport reportData={reportData} />;
      case "labor-skill":
        return <LaborBySkillReport reportData={reportData} />;
      default:
        return <ScheduledVsActualHoursChart chartData={chartData} reportData={reportData} />;
    }
  };

  const activeReportLabel = reportTitles[reportType] || "Scheduled vs Actual Hours";

  return (
    <AdminLayout pageTitle="Reports">
      <div className="p-6" data-testid="reports-page">
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h1 className="text-2xl font-bold" data-testid="report-title">{activeReportLabel}</h1>
          {reportType !== "skills-spread" && (
            <DateRangePicker 
              value={dateRange}
              onChange={handleDateRangeChange}
              preset={datePreset}
            />
          )}
        </div>

        {renderContent()}
      </div>
    </AdminLayout>
  );
}
