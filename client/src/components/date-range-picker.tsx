import { useState } from "react";
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, subWeeks, subMonths, addMonths, subDays } from "date-fns";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

type DatePreset = "this-week" | "last-week" | "this-month" | "last-month" | "custom";

interface DateRange {
  start: Date;
  end: Date;
}

interface DateRangePickerProps {
  value: DateRange;
  onChange: (range: DateRange, preset: DatePreset) => void;
  preset: DatePreset;
}

const presets: { id: DatePreset; label: string }[] = [
  { id: "this-week", label: "This Week" },
  { id: "last-week", label: "Last Week" },
  { id: "this-month", label: "This Month" },
  { id: "last-month", label: "Last Month" },
  { id: "custom", label: "Custom" },
];

function getPresetRange(preset: DatePreset): DateRange {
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

function getDaysInMonth(date: Date): Date[] {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  
  const days: Date[] = [];
  
  const startOffset = firstDay.getDay();
  for (let i = startOffset - 1; i >= 0; i--) {
    days.push(subDays(firstDay, i + 1));
  }
  
  for (let d = 1; d <= lastDay.getDate(); d++) {
    days.push(new Date(year, month, d));
  }
  
  const endOffset = 6 - lastDay.getDay();
  for (let i = 1; i <= endOffset; i++) {
    days.push(new Date(year, month + 1, i));
  }
  
  return days;
}

function CalendarMonth({ 
  date, 
  selectedRange, 
  onDateClick,
  onNavigate,
  showNavigation
}: { 
  date: Date; 
  selectedRange: DateRange;
  onDateClick: (date: Date) => void;
  onNavigate?: (direction: "prev" | "next") => void;
  showNavigation: "left" | "right" | "none";
}) {
  const days = getDaysInMonth(date);
  const currentMonth = date.getMonth();
  const weekDays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  const isInRange = (d: Date) => {
    const time = d.getTime();
    const startTime = new Date(selectedRange.start.getFullYear(), selectedRange.start.getMonth(), selectedRange.start.getDate()).getTime();
    const endTime = new Date(selectedRange.end.getFullYear(), selectedRange.end.getMonth(), selectedRange.end.getDate()).getTime();
    return time >= startTime && time <= endTime;
  };

  const isRangeStart = (d: Date) => {
    return d.toDateString() === selectedRange.start.toDateString();
  };

  const isRangeEnd = (d: Date) => {
    return d.toDateString() === selectedRange.end.toDateString();
  };

  return (
    <div className="w-[280px]">
      <div className="flex items-center justify-between mb-4">
        {showNavigation === "left" ? (
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => onNavigate?.("prev")}
            data-testid="calendar-prev-month"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
        ) : (
          <div className="w-9" />
        )}
        <span className="font-semibold text-sm">
          {format(date, "MMMM yyyy")}
        </span>
        {showNavigation === "right" ? (
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => onNavigate?.("next")}
            data-testid="calendar-next-month"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        ) : (
          <div className="w-9" />
        )}
      </div>
      
      <div className="grid grid-cols-7 gap-0 mb-1">
        {weekDays.map((day) => (
          <div key={day} className="h-8 flex items-center justify-center text-xs text-muted-foreground font-medium">
            {day}
          </div>
        ))}
      </div>
      
      <div className="grid grid-cols-7 gap-0">
        {days.map((day, idx) => {
          const isCurrentMonth = day.getMonth() === currentMonth;
          const inRange = isInRange(day);
          const isStart = isRangeStart(day);
          const isEnd = isRangeEnd(day);
          
          return (
            <button
              key={idx}
              onClick={() => onDateClick(day)}
              className={cn(
                "h-8 w-full text-sm flex items-center justify-center relative",
                !isCurrentMonth && "text-muted-foreground/50",
                inRange && "bg-primary/20",
                isStart && "rounded-l-md",
                isEnd && "rounded-r-md",
                (isStart || isEnd) && "bg-primary text-primary-foreground font-medium",
                !inRange && isCurrentMonth && "hover:bg-muted"
              )}
              data-testid={`calendar-day-${format(day, "yyyy-MM-dd")}`}
            >
              {day.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DateRangePicker({ value, onChange, preset }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(value.start);
  const [selectionStart, setSelectionStart] = useState<Date | null>(null);
  const [activePreset, setActivePreset] = useState<DatePreset>(preset);

  const handlePresetClick = (presetId: DatePreset) => {
    setActivePreset(presetId);
    if (presetId !== "custom") {
      const range = getPresetRange(presetId);
      onChange(range, presetId);
      setOpen(false);
    }
  };

  const handleDateClick = (date: Date) => {
    setActivePreset("custom");
    
    if (!selectionStart) {
      setSelectionStart(date);
    } else {
      const start = date < selectionStart ? date : selectionStart;
      const end = date < selectionStart ? selectionStart : date;
      onChange({ start, end }, "custom");
      setSelectionStart(null);
    }
  };

  const handleNavigate = (direction: "prev" | "next") => {
    setViewDate(direction === "prev" ? subMonths(viewDate, 1) : addMonths(viewDate, 1));
  };

  const currentLabel = activePreset === "custom" 
    ? `${format(value.start, "MMM d")} - ${format(value.end, "MMM d, yyyy")}`
    : presets.find(p => p.id === activePreset)?.label || "Select Range";

  const leftMonth = viewDate;
  const rightMonth = addMonths(viewDate, 1);

  const displayRange = selectionStart 
    ? { start: selectionStart, end: selectionStart }
    : value;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="date-range-picker">
          {currentLabel}
          <ChevronDown className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <div className="flex">
          <div className="border-r p-4 space-y-1 min-w-[140px]">
            {presets.map((p) => (
              <button
                key={p.id}
                onClick={() => handlePresetClick(p.id)}
                className={cn(
                  "w-full text-left px-3 py-2 text-sm rounded-md transition-colors",
                  activePreset === p.id 
                    ? "text-primary font-medium" 
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
                data-testid={`date-preset-${p.id}`}
              >
                {p.label}
              </button>
            ))}
          </div>
          
          <div className="p-4 flex gap-4">
            <CalendarMonth
              date={leftMonth}
              selectedRange={displayRange}
              onDateClick={handleDateClick}
              onNavigate={handleNavigate}
              showNavigation="left"
            />
            <CalendarMonth
              date={rightMonth}
              selectedRange={displayRange}
              onDateClick={handleDateClick}
              onNavigate={handleNavigate}
              showNavigation="right"
            />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
