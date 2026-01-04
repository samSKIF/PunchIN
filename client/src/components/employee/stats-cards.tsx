/**
 * Stats Cards Component - Displays employee statistics
 * @module components/employee/stats-cards
 */
import { Timer, TrendingUp, Clock, Calendar } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface StatsCardsProps {
  totalHoursThisWeek: number;
  totalHoursThisMonth: number;
  averageShiftLength: number;
  totalShifts: number;
}

export function StatsCards({ 
  totalHoursThisWeek, 
  totalHoursThisMonth, 
  averageShiftLength, 
  totalShifts 
}: StatsCardsProps) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
              <Timer className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-2xl font-bold" data-testid="stat-hours-week">
                {totalHoursThisWeek.toFixed(1)}h
              </p>
              <p className="text-xs text-muted-foreground">This Week</p>
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
              <TrendingUp className="h-5 w-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold" data-testid="stat-hours-month">
                {totalHoursThisMonth.toFixed(1)}h
              </p>
              <p className="text-xs text-muted-foreground">This Month</p>
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
              <Clock className="h-5 w-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold" data-testid="stat-avg-shift">
                {averageShiftLength.toFixed(1)}h
              </p>
              <p className="text-xs text-muted-foreground">Avg Shift</p>
            </div>
          </div>
        </CardContent>
      </Card>
      
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/30">
              <Calendar className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <p className="text-2xl font-bold" data-testid="stat-total-shifts">
                {totalShifts}
              </p>
              <p className="text-xs text-muted-foreground">Total Shifts</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
