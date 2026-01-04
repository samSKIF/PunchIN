/**
 * Shared utility functions for employee components
 * @module components/employee/employee-utils
 */
import { differenceInMinutes } from "date-fns";
import { format } from "date-fns";

/**
 * Get initials from a full name
 */
export function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

/**
 * Format duration between two dates
 */
export function formatDuration(startTime: Date | string, endTime?: Date | string | null): string {
  const start = new Date(startTime);
  const end = endTime ? new Date(endTime) : new Date();
  const totalMinutes = differenceInMinutes(end, start);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

/**
 * Format time for display
 */
export function formatTimeDisplay(date: Date | string): string {
  return format(new Date(date), "h:mm a");
}

/**
 * Format date for display
 */
export function formatDateDisplay(date: Date | string): string {
  return format(new Date(date), "MMM d, yyyy");
}

/**
 * Get CSS class for time entry status
 */
export function getStatusColor(status: string): string {
  switch (status) {
    case "clocked_in":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
    case "on_break":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400";
    case "clocked_out":
      return "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-400";
    default:
      return "bg-gray-100 text-gray-800";
  }
}

/**
 * Get display label for time entry status
 */
export function getStatusLabel(status: string): string {
  switch (status) {
    case "clocked_in":
      return "Working";
    case "on_break":
      return "On Break";
    case "clocked_out":
      return "Completed";
    default:
      return status;
  }
}
