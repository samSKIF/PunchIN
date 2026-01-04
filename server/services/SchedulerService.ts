import { storage } from "../storage";

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

/**
 * Formats minutes since midnight into HH:MM format.
 * @param minutes - Minutes since midnight
 * @returns Formatted time string (e.g., "09:30")
 */
function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

/**
 * Check if a shift conflicts with an employee's availability.
 * Handles overnight availability windows and shifts spanning midnight.
 * @param userId - Employee's user ID
 * @param shiftStart - Start time of the shift
 * @param shiftEnd - End time of the shift
 * @param timezoneOffset - Client timezone offset in minutes (negative for positive UTC offsets)
 * @returns Null if no conflict, or error message describing the conflict
 */
export async function checkAvailabilityConflict(
  userId: string,
  shiftStart: Date,
  shiftEnd: Date,
  timezoneOffset: number = 0
): Promise<string | null> {
  const availability = await storage.getEmployeeAvailability(userId);
  if (availability.length === 0) {
    return null;
  }

  const localStart = new Date(shiftStart.getTime() - timezoneOffset * 60 * 1000);
  const localEnd = new Date(shiftEnd.getTime() - timezoneOffset * 60 * 1000);

  const dayOfWeek = DAY_NAMES[localStart.getUTCDay()];
  const dayAvailability = availability.find(a => a.dayOfWeek === dayOfWeek);
  
  const prevDayIndex = (localStart.getUTCDay() + 6) % 7;
  const prevDayOfWeek = DAY_NAMES[prevDayIndex];
  const prevDayAvailability = availability.find(a => a.dayOfWeek === prevDayOfWeek);

  const shiftStartMinutes = localStart.getUTCHours() * 60 + localStart.getUTCMinutes();
  let shiftEndMinutes = localEnd.getUTCHours() * 60 + localEnd.getUTCMinutes();
  
  const shiftSpansMidnight = localEnd.getUTCDate() !== localStart.getUTCDate();
  if (shiftSpansMidnight) {
    shiftEndMinutes += 24 * 60;
  }

  const fitsInWindow = (avail: typeof dayAvailability, isFromPrevDay: boolean): boolean => {
    if (!avail || !avail.isAvailable) return false;
    if (!avail.startTime || !avail.endTime) return true;
    
    const [availStartH, availStartM] = avail.startTime.split(":").map(Number);
    const [availEndH, availEndM] = avail.endTime.split(":").map(Number);
    let availStartMinutes = availStartH * 60 + availStartM;
    let availEndMinutes = availEndH * 60 + availEndM;
    
    const availSpansOvernight = availEndMinutes <= availStartMinutes;
    if (availSpansOvernight) {
      availEndMinutes += 24 * 60;
    }
    
    if (isFromPrevDay && availSpansOvernight) {
      availStartMinutes = 0;
      availEndMinutes = availEndH * 60 + availEndM;
    }
    
    return shiftStartMinutes >= availStartMinutes && shiftEndMinutes <= availEndMinutes;
  };

  if (fitsInWindow(dayAvailability, false)) {
    return null;
  }
  
  if (shiftStartMinutes < 12 * 60 && fitsInWindow(prevDayAvailability, true)) {
    return null;
  }

  if (!dayAvailability) {
    return `Employee is not available on ${dayOfWeek}`;
  }
  if (!dayAvailability.isAvailable) {
    return `Employee is not available on ${dayOfWeek}`;
  }
  
  const displayShiftEnd = shiftSpansMidnight 
    ? formatTime(shiftEndMinutes - 24 * 60) + " (next day)" 
    : formatTime(shiftEndMinutes);
  return `Shift time (${formatTime(shiftStartMinutes)} - ${displayShiftEnd}) is outside employee's available hours (${dayAvailability.startTime} - ${dayAvailability.endTime})`;
}

/**
 * Check if adding a shift would exceed the employee's weekly hours limit.
 * @param userId - Employee's user ID
 * @param shiftStart - Start time of the new shift
 * @param shiftEnd - End time of the new shift
 * @param excludeScheduleId - Optional schedule ID to exclude (for updates)
 * @returns Null if within limit, or error message if exceeded
 */
export async function checkWeeklyHoursLimit(
  userId: string,
  shiftStart: Date,
  shiftEnd: Date,
  excludeScheduleId?: string
): Promise<string | null> {
  const user = await storage.getUser(userId);
  if (!user || !user.tenantId) {
    return null;
  }

  let weeklyLimit: number;
  if (user.useCompanyWeeklyLimit) {
    const tenant = await storage.getTenant(user.tenantId);
    weeklyLimit = tenant?.defaultWeeklyHoursLimit || 40;
  } else {
    weeklyLimit = user.maxWeeklyHours || 40;
  }

  const startOfWeek = new Date(shiftStart);
  const dayOfWeek = startOfWeek.getDay();
  const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  startOfWeek.setDate(startOfWeek.getDate() - daysToMonday);
  startOfWeek.setHours(0, 0, 0, 0);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(endOfWeek.getDate() + 7);

  const schedules = await storage.getSchedulesByUserAndDateRange(userId, startOfWeek, endOfWeek);
  
  let totalScheduledHours = 0;
  for (const schedule of schedules) {
    if (excludeScheduleId && schedule.id === excludeScheduleId) {
      continue;
    }
    const duration = (new Date(schedule.endTime).getTime() - new Date(schedule.startTime).getTime()) / (1000 * 60 * 60);
    totalScheduledHours += duration;
  }

  const newShiftHours = (shiftEnd.getTime() - shiftStart.getTime()) / (1000 * 60 * 60);
  const totalAfterAssignment = totalScheduledHours + newShiftHours;

  if (totalAfterAssignment > weeklyLimit) {
    return `Assigning this shift would exceed weekly hours limit. Current: ${totalScheduledHours.toFixed(1)}h, Shift: ${newShiftHours.toFixed(1)}h, Limit: ${weeklyLimit}h`;
  }

  return null;
}

/**
 * Check if a new shift overlaps with any existing shifts for the same employee.
 * Handles overnight shifts by expanding the query window.
 * @param userId - Employee's user ID
 * @param shiftStart - Start time of the new shift
 * @param shiftEnd - End time of the new shift
 * @param excludeScheduleId - Optional schedule ID to exclude (for updates)
 * @returns Null if no overlap, or error message describing the conflict
 */
export async function checkShiftOverlap(
  userId: string,
  shiftStart: Date,
  shiftEnd: Date,
  excludeScheduleId?: string
): Promise<string | null> {
  const queryStart = new Date(shiftStart);
  queryStart.setDate(queryStart.getDate() - 1);
  queryStart.setHours(0, 0, 0, 0);
  
  const queryEnd = new Date(shiftEnd);
  queryEnd.setDate(queryEnd.getDate() + 1);
  queryEnd.setHours(23, 59, 59, 999);

  const schedules = await storage.getSchedulesByUserAndDateRange(userId, queryStart, queryEnd);
  
  const newStart = shiftStart.getTime();
  const newEnd = shiftEnd.getTime();

  for (const schedule of schedules) {
    if (excludeScheduleId && schedule.id === excludeScheduleId) {
      continue;
    }

    const existingStart = new Date(schedule.startTime).getTime();
    const existingEnd = new Date(schedule.endTime).getTime();

    const overlaps = newStart < existingEnd && newEnd > existingStart;
    
    if (overlaps) {
      const existingStartDate = new Date(schedule.startTime);
      const existingEndDate = new Date(schedule.endTime);
      const existingStartStr = existingStartDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      const existingEndStr = existingEndDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      
      if (newStart === existingStart && newEnd === existingEnd) {
        return `Employee already has an identical shift scheduled at this time`;
      }
      return `Shift overlaps with existing schedule (${existingStartStr} - ${existingEndStr})`;
    }
  }

  return null;
}

/**
 * Check if a date is in the past (before today).
 * @param date - Date to check
 * @returns True if date is before today
 */
export function isDateInPast(date: Date): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);
  return checkDate < today;
}

/**
 * Check if an employee is assigned to work at a specific location.
 * @param userId - Employee's user ID
 * @param locationId - Location ID to check
 * @returns Null if assigned, or error message if not assigned
 */
export async function checkLocationAssignment(
  userId: string,
  locationId: string
): Promise<string | null> {
  const isAssigned = await storage.isUserAssignedToLocation(userId, locationId);
  if (!isAssigned) {
    const location = await storage.getLocation(locationId);
    const locationName = location?.name || "this location";
    return `Employee is not assigned to work at ${locationName}`;
  }
  return null;
}

/**
 * Validate shift creation/update constraints.
 * Combines all validation checks into one function.
 * @param userId - Employee's user ID (optional for open shifts)
 * @param locationId - Location ID for the shift
 * @param shiftStart - Start time of the shift
 * @param shiftEnd - End time of the shift
 * @param timezoneOffset - Client timezone offset in minutes
 * @param excludeScheduleId - Optional schedule ID to exclude (for updates)
 * @returns Null if valid, or error message if invalid
 */
export async function validateShiftAssignment(
  userId: string | null,
  locationId: string,
  shiftStart: Date,
  shiftEnd: Date,
  timezoneOffset: number = 0,
  excludeScheduleId?: string
): Promise<string | null> {
  if (isDateInPast(shiftStart)) {
    return "Cannot schedule shifts in the past";
  }

  if (!userId) {
    return null;
  }

  const locationError = await checkLocationAssignment(userId, locationId);
  if (locationError) {
    return locationError;
  }

  const availabilityError = await checkAvailabilityConflict(userId, shiftStart, shiftEnd, timezoneOffset);
  if (availabilityError) {
    return availabilityError;
  }

  const overlapError = await checkShiftOverlap(userId, shiftStart, shiftEnd, excludeScheduleId);
  if (overlapError) {
    return overlapError;
  }

  const weeklyHoursError = await checkWeeklyHoursLimit(userId, shiftStart, shiftEnd, excludeScheduleId);
  if (weeklyHoursError) {
    return weeklyHoursError;
  }

  return null;
}
