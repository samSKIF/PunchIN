import { getDay } from "date-fns";
import { DAYS_OF_WEEK, type AvailabilityData } from "./types";
import { toMinutes } from "./scheduler-form";

/**
 * Checks if a location is closed on a specific day.
 */
export function isLocationClosed(availabilityData: AvailabilityData | undefined, dayIndex: number): boolean {
  if (!availabilityData?.operatingHours) return false;
  const dayName = DAYS_OF_WEEK[dayIndex];
  const hours = availabilityData.operatingHours.find(h => h.dayOfWeek === dayName);
  return hours ? !hours.isOpen : false;
}

/**
 * Checks if a date is in the past (before today).
 */
export function isDateInPast(date: Date): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);
  return checkDate < today;
}

/**
 * Checks if an employee is unavailable on a specific day of the week.
 */
export function isEmployeeUnavailable(
  availabilityData: AvailabilityData | undefined, 
  userId: string, 
  dayIndex: number
): boolean {
  if (!availabilityData?.employeeAvailability) return false;
  const availability = availabilityData.employeeAvailability[userId];
  if (!availability || availability.length === 0) return false;
  const dayName = DAYS_OF_WEEK[dayIndex];
  const dayAvail = availability.find(a => a.dayOfWeek === dayName);
  return dayAvail ? !dayAvail.isAvailable : false;
}

/**
 * Checks if an employee is available for a specific shift time window.
 */
export function isEmployeeAvailableForShift(
  availabilityData: AvailabilityData | undefined, 
  userId: string, 
  date: Date, 
  shiftStartTime: string, 
  shiftEndTime: string
): boolean {
  if (!availabilityData?.employeeAvailability) return true;
  const availability = availabilityData.employeeAvailability[userId];
  if (!availability || availability.length === 0) return true;
  
  const dayIndex = (getDay(date) + 6) % 7;
  const dayName = DAYS_OF_WEEK[dayIndex];
  const dayAvail = availability.find(a => a.dayOfWeek === dayName);
  
  if (!dayAvail || !dayAvail.isAvailable) return false;
  if (!dayAvail.startTime || !dayAvail.endTime) return true;
  
  const availStart = toMinutes(dayAvail.startTime);
  const availEnd = toMinutes(dayAvail.endTime);
  const shiftStart = toMinutes(shiftStartTime);
  const shiftEnd = toMinutes(shiftEndTime);
  
  const availIsOvernight = availEnd < availStart;
  const shiftIsOvernight = shiftEnd < shiftStart;
  
  if (!availIsOvernight && !shiftIsOvernight) {
    return shiftStart >= availStart && shiftEnd <= availEnd;
  }
  
  if (availIsOvernight && !shiftIsOvernight) {
    return shiftStart >= availStart || shiftEnd <= availEnd;
  }
  
  if (availIsOvernight && shiftIsOvernight) {
    return shiftStart >= availStart && shiftEnd <= availEnd;
  }
  
  return false;
}

/**
 * Checks if an employee is available on a specific date (day-level check only).
 */
export function isEmployeeAvailableOnDate(
  availabilityData: AvailabilityData | undefined, 
  userId: string, 
  date: Date
): boolean {
  if (!availabilityData?.employeeAvailability) return true;
  const availability = availabilityData.employeeAvailability[userId];
  if (!availability || availability.length === 0) return true;
  const dayIndex = (getDay(date) + 6) % 7;
  const dayName = DAYS_OF_WEEK[dayIndex];
  const dayAvail = availability.find(a => a.dayOfWeek === dayName);
  return dayAvail ? dayAvail.isAvailable : true;
}
