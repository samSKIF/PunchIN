import { z } from "zod";

/**
 * Zod schema for shift form validation.
 */
export const shiftFormSchema = z.object({
  userId: z.string(),
  startTime: z.string().min(1, "Start time is required"),
  endTime: z.string().min(1, "End time is required"),
  skillRoleId: z.string(),
  notes: z.string().optional(),
});

/**
 * Type representing the shift form data structure.
 */
export type ShiftFormData = z.infer<typeof shiftFormSchema>;

/**
 * Converts 24-hour time to 12-hour format with AM/PM.
 */
export function formatTime12h(time24: string): string {
  const [hours, minutes] = time24.split(":").map(Number);
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${minutes.toString().padStart(2, "0")} ${period}`;
}

/**
 * Converts a time string (HH:MM) to total minutes since midnight.
 */
export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}
