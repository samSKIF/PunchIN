import { Coffee, Square, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TimeEntryStatus } from "@shared/schema";

interface PunchActionsProps {
  status: TimeEntryStatus | "not_clocked_in";
  isPending: boolean;
  isLoadingLocations: boolean;
  isWithinGeofence: boolean;
  hasLocationsConfigured: boolean;
  isLoadingActiveShift: boolean;
  hasActiveShift: boolean;
  onClockIn: () => void;
  onClockOut: () => void;
  onStartBreak: () => void;
  onEndBreak: () => void;
}

export function PunchActions({
  status,
  isPending,
  isLoadingLocations,
  isWithinGeofence,
  hasLocationsConfigured,
  isLoadingActiveShift,
  hasActiveShift,
  onClockIn,
  onClockOut,
  onStartBreak,
  onEndBreak,
}: PunchActionsProps) {
  if (status === "not_clocked_in") {
    return (
      <>
        <button
          onClick={onClockIn}
          disabled={isPending || isLoadingLocations || !isWithinGeofence || (hasLocationsConfigured && (isLoadingActiveShift || !hasActiveShift))}
          className="relative w-48 h-48 rounded-full bg-primary flex flex-col items-center justify-center text-primary-foreground shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-transform active:scale-95"
          data-testid="button-clock-in"
        >
          <div className="absolute inset-0 rounded-full border-8 border-primary/30" />
          <svg className="w-12 h-12 mb-2" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 11.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm6 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8 0-.29.02-.58.05-.86 2.36-1.05 4.23-2.98 5.21-5.37C11.07 8.33 14.05 10 17.42 10c.78 0 1.53-.09 2.25-.26.21.71.33 1.47.33 2.26 0 4.41-3.59 8-8 8z"/>
          </svg>
          <span className="text-xl font-bold">Tap to</span>
          <span className="text-xl font-bold">Clock In</span>
        </button>
        {hasLocationsConfigured && isWithinGeofence && !isLoadingActiveShift && !hasActiveShift && (
          <p className="mt-4 text-sm text-muted-foreground text-center px-4" data-testid="text-no-scheduled-shift">
            You are not scheduled to work at this location right now
          </p>
        )}
      </>
    );
  }

  if (status === "clocked_in") {
    return (
      <div className="flex flex-col gap-4 w-full max-w-xs">
        <Button
          variant="outline"
          className="w-full h-16 text-lg font-semibold"
          onClick={onStartBreak}
          disabled={isPending}
          data-testid="button-start-break"
        >
          <Coffee className="h-6 w-6 mr-2" />
          {isPending ? "Starting..." : "Start Break"}
        </Button>
        <button
          onClick={onClockOut}
          disabled={isPending}
          className="relative w-48 h-48 mx-auto rounded-full bg-destructive flex flex-col items-center justify-center text-destructive-foreground shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-transform active:scale-95"
          data-testid="button-clock-out"
        >
          <div className="absolute inset-0 rounded-full border-8 border-destructive/30" />
          <Square className="w-12 h-12 mb-2" />
          <span className="text-xl font-bold">Tap to</span>
          <span className="text-xl font-bold">Clock Out</span>
        </button>
      </div>
    );
  }

  if (status === "on_break") {
    return (
      <button
        onClick={onEndBreak}
        disabled={isPending}
        className="relative w-48 h-48 rounded-full bg-amber-500 flex flex-col items-center justify-center text-white shadow-lg disabled:opacity-50 disabled:cursor-not-allowed transition-transform active:scale-95"
        data-testid="button-end-break"
      >
        <div className="absolute inset-0 rounded-full border-8 border-amber-400/50" />
        <ArrowRight className="w-12 h-12 mb-2" />
        <span className="text-xl font-bold">Tap to</span>
        <span className="text-xl font-bold">End Break</span>
      </button>
    );
  }

  return null;
}
