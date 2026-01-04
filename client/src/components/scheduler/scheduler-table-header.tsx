import { format } from "date-fns";
import { isLocationClosed, isDateInPast } from "./scheduler-utils";
import { DAY_LABELS, type AvailabilityData } from "./types";

interface SchedulerTableHeaderProps {
  label: string;
  weekDays: Date[];
  availabilityData: AvailabilityData | undefined;
}

/**
 * Shared table header for scheduler grid views.
 * Displays day labels with date, closed status, and past date indicators.
 */
export function SchedulerTableHeader({ label, weekDays, availabilityData }: SchedulerTableHeaderProps) {
  return (
    <thead className="sticky top-0 z-10 bg-muted">
      <tr>
        <th className="w-[180px] p-2 text-left text-sm font-medium border-b border-r">{label}</th>
        {weekDays.map((day, i) => {
          const closed = isLocationClosed(availabilityData, i);
          const isPast = isDateInPast(day);
          return (
            <th 
              key={i} 
              className={`p-2 text-center text-sm font-medium border-b ${closed || isPast ? "bg-muted-foreground/20" : ""}`}
            >
              <div>{DAY_LABELS[i]}</div>
              <div className="text-xs text-muted-foreground">{format(day, "MMM d")}</div>
              {closed && <div className="text-xs text-muted-foreground">Closed</div>}
              {isPast && !closed && <div className="text-xs text-muted-foreground">Past</div>}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}
