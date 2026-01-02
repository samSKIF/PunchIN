import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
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
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

const DAY_LABELS_FULL: Record<DayOfWeek, string> = {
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
  openLabel = "On",
  closedLabel = "Off",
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

  const formatTime = (time: string | null) => {
    if (!time) return "";
    const [hours, minutes] = time.split(":");
    const h = parseInt(hours, 10);
    const ampm = h >= 12 ? "PM" : "AM";
    const hour12 = h % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  };

  const content = (
    <div className="border rounded-lg overflow-hidden">
      {normalizedSchedule.map((daySchedule, index) => (
        <div
          key={daySchedule.dayOfWeek}
          className={`${index > 0 ? "border-t" : ""}`}
          data-testid={`schedule-row-${daySchedule.dayOfWeek}`}
        >
          <div className="flex items-center justify-between p-3 bg-background">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold ${
                daySchedule.isOpen 
                  ? "bg-primary/10 text-primary" 
                  : "bg-muted text-muted-foreground"
              }`}>
                {DAY_LABELS[daySchedule.dayOfWeek]}
              </div>
              <div className="flex flex-col">
                <span className="font-medium text-sm">
                  {DAY_LABELS_FULL[daySchedule.dayOfWeek]}
                </span>
                {daySchedule.isOpen ? (
                  <span className="text-xs text-muted-foreground">
                    {formatTime(daySchedule.openTime)} - {formatTime(daySchedule.closeTime)}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground italic">
                    {closedLabel}
                  </span>
                )}
              </div>
            </div>
            <Switch
              checked={daySchedule.isOpen}
              onCheckedChange={(checked) =>
                handleToggle(daySchedule.dayOfWeek, checked)
              }
              disabled={disabled}
              data-testid={`switch-${daySchedule.dayOfWeek}`}
            />
          </div>
          
          {daySchedule.isOpen && !disabled && (
            <div className="px-3 pb-3 pt-1 bg-muted/30">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground font-medium">
                    {startTimeLabel}
                  </label>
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
                    className="h-11 text-base"
                    data-testid={`input-start-${daySchedule.dayOfWeek}`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground font-medium">
                    {endTimeLabel}
                  </label>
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
                    className="h-11 text-base"
                    data-testid={`input-end-${daySchedule.dayOfWeek}`}
                  />
                </div>
              </div>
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
