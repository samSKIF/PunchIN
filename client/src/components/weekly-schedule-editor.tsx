import { useState, useEffect } from "react";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import type { DayOfWeek } from "@shared/schema";

interface DaySchedule {
  dayOfWeek: DayOfWeek;
  isOpen: boolean;
  openTime: string | null;
  closeTime: string | null;
}

interface WeeklyScheduleEditorProps {
  title?: string;
  description?: string;
  schedule: DaySchedule[];
  onChange: (schedule: DaySchedule[]) => void;
  disabled?: boolean;
  openLabel?: string;
  closedLabel?: string;
  startTimeLabel?: string;
  endTimeLabel?: string;
}

const DAYS_OF_WEEK: DayOfWeek[] = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const DAY_LABELS: Record<DayOfWeek, string> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

const DEFAULT_SCHEDULE: DaySchedule[] = DAYS_OF_WEEK.map((day) => ({
  dayOfWeek: day,
  isOpen: day !== "saturday" && day !== "sunday",
  openTime: "09:00",
  closeTime: "17:00",
}));

export function getDefaultSchedule(): DaySchedule[] {
  return DEFAULT_SCHEDULE.map(d => ({ ...d }));
}

export function WeeklyScheduleEditor({
  title,
  description,
  schedule,
  onChange,
  disabled = false,
  openLabel = "Open",
  closedLabel = "Closed",
  startTimeLabel = "Start",
  endTimeLabel = "End",
}: WeeklyScheduleEditorProps) {
  const normalizedSchedule = DAYS_OF_WEEK.map((day) => {
    const existing = schedule.find((s) => s.dayOfWeek === day);
    return existing || {
      dayOfWeek: day,
      isOpen: false,
      openTime: "09:00",
      closeTime: "17:00",
    };
  });

  const handleToggle = (day: DayOfWeek, isOpen: boolean) => {
    const updated = normalizedSchedule.map((s) =>
      s.dayOfWeek === day ? { ...s, isOpen } : s
    );
    onChange(updated);
  };

  const handleTimeChange = (
    day: DayOfWeek,
    field: "openTime" | "closeTime",
    value: string
  ) => {
    const updated = normalizedSchedule.map((s) =>
      s.dayOfWeek === day ? { ...s, [field]: value } : s
    );
    onChange(updated);
  };

  const content = (
    <div className="space-y-3">
      {normalizedSchedule.map((daySchedule) => (
        <div
          key={daySchedule.dayOfWeek}
          className="flex items-center gap-3 p-3 rounded-md bg-muted/30"
          data-testid={`schedule-row-${daySchedule.dayOfWeek}`}
        >
          <div className="w-24 font-medium text-sm">
            {DAY_LABELS[daySchedule.dayOfWeek]}
          </div>
          <div className="flex items-center gap-2">
            <Switch
              checked={daySchedule.isOpen}
              onCheckedChange={(checked) =>
                handleToggle(daySchedule.dayOfWeek, checked)
              }
              disabled={disabled}
              data-testid={`switch-${daySchedule.dayOfWeek}`}
            />
            <span className="text-sm text-muted-foreground w-14">
              {daySchedule.isOpen ? openLabel : closedLabel}
            </span>
          </div>
          {daySchedule.isOpen && (
            <div className="flex items-center gap-2 flex-1">
              <div className="flex items-center gap-1.5">
                <Label className="text-xs text-muted-foreground">
                  {startTimeLabel}
                </Label>
                <Input
                  type="time"
                  value={daySchedule.openTime || "09:00"}
                  onChange={(e) =>
                    handleTimeChange(
                      daySchedule.dayOfWeek,
                      "openTime",
                      e.target.value
                    )
                  }
                  disabled={disabled}
                  className="w-28"
                  data-testid={`input-start-${daySchedule.dayOfWeek}`}
                />
              </div>
              <span className="text-muted-foreground">-</span>
              <div className="flex items-center gap-1.5">
                <Label className="text-xs text-muted-foreground">
                  {endTimeLabel}
                </Label>
                <Input
                  type="time"
                  value={daySchedule.closeTime || "17:00"}
                  onChange={(e) =>
                    handleTimeChange(
                      daySchedule.dayOfWeek,
                      "closeTime",
                      e.target.value
                    )
                  }
                  disabled={disabled}
                  className="w-28"
                  data-testid={`input-end-${daySchedule.dayOfWeek}`}
                />
              </div>
            </div>
          )}
          {!daySchedule.isOpen && (
            <div className="flex-1 text-sm text-muted-foreground italic">
              {closedLabel}
            </div>
          )}
        </div>
      ))}
    </div>
  );

  if (title) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{title}</CardTitle>
          {description && (
            <CardDescription>{description}</CardDescription>
          )}
        </CardHeader>
        <CardContent>{content}</CardContent>
      </Card>
    );
  }

  return content;
}
