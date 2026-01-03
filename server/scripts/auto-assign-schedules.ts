import { db } from "../db";
import { schedules, employeeAvailability, users, userSkillRoles } from "@shared/schema";
import { eq, isNull, and, inArray, isNotNull, gte, lte, or } from "drizzle-orm";

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

interface AvailabilityRecord {
  userId: string;
  dayOfWeek: string;
  isAvailable: boolean;
  startTime: string | null;
  endTime: string | null;
}

function isEmployeeAvailableForShift(
  availability: AvailabilityRecord[],
  shiftStart: Date,
  shiftEnd: Date
): boolean {
  if (availability.length === 0) {
    return true; // No availability set means available all the time
  }

  const dayOfWeek = DAY_NAMES[shiftStart.getDay()];
  const dayAvail = availability.find(a => a.dayOfWeek === dayOfWeek);
  
  const prevDayIndex = (shiftStart.getDay() + 6) % 7;
  const prevDayOfWeek = DAY_NAMES[prevDayIndex];
  const prevDayAvail = availability.find(a => a.dayOfWeek === prevDayOfWeek);

  const shiftStartMinutes = shiftStart.getHours() * 60 + shiftStart.getMinutes();
  let shiftEndMinutes = shiftEnd.getHours() * 60 + shiftEnd.getMinutes();
  
  const shiftSpansMidnight = shiftEnd.getDate() !== shiftStart.getDate();
  if (shiftSpansMidnight) {
    shiftEndMinutes += 24 * 60;
  }

  const fitsInWindow = (avail: AvailabilityRecord | undefined, isFromPrevDay: boolean): boolean => {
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

  if (fitsInWindow(dayAvail, false)) return true;
  if (shiftStartMinutes < 12 * 60 && fitsInWindow(prevDayAvail, true)) return true;
  
  return false;
}

async function hasOverlappingShift(
  employeeId: string,
  shiftStart: Date,
  shiftEnd: Date
): Promise<boolean> {
  // Check for existing shifts that overlap with this time window
  // Overlaps if: existing.start < new.end AND existing.end > new.start
  const overlapping = await db.select()
    .from(schedules)
    .where(and(
      eq(schedules.userId, employeeId),
      isNotNull(schedules.startTime),
      isNotNull(schedules.endTime)
    ))
    .limit(1000);
  
  for (const existing of overlapping) {
    if (!existing.startTime || !existing.endTime) continue;
    
    // Check overlap: !(end1 <= start2 || start1 >= end2) = overlap
    const overlaps = existing.startTime < shiftEnd && existing.endTime > shiftStart;
    if (overlaps) {
      return true;
    }
  }
  
  return false;
}

async function autoAssignSchedules() {
  console.log("Finding unassigned schedules...");
  
  const unassignedSchedules = await db.select()
    .from(schedules)
    .where(isNull(schedules.userId));

  console.log(`Found ${unassignedSchedules.length} unassigned schedules`);
  
  if (unassignedSchedules.length === 0) {
    console.log("No schedules to assign!");
    return;
  }

  // Get all tenants with unassigned schedules
  const tenantIds = [...new Set(unassignedSchedules.map(s => s.tenantId).filter(Boolean))];
  
  // Track assignments per employee to distribute fairly
  const employeeAssignmentCount = new Map<string, number>();
  let assignedCount = 0;
  let noMatchCount = 0;

  for (const schedule of unassignedSchedules) {
    if (!schedule.tenantId || !schedule.startTime || !schedule.endTime) {
      continue;
    }

    // Get all active employees for this tenant
    const tenantEmployees = await db.select()
      .from(users)
      .where(and(
        eq(users.tenantId, schedule.tenantId),
        eq(users.isActive, true),
        inArray(users.role, ["employee", "manager"])
      ));

    if (tenantEmployees.length === 0) {
      noMatchCount++;
      continue;
    }

    // Get availability for all employees
    const employeeIds = tenantEmployees.map(e => e.id);
    const allAvailability = await db.select()
      .from(employeeAvailability)
      .where(inArray(employeeAvailability.userId, employeeIds));

    // Group availability by user
    const availabilityByUser = new Map<string, AvailabilityRecord[]>();
    for (const avail of allAvailability) {
      if (!availabilityByUser.has(avail.userId)) {
        availabilityByUser.set(avail.userId, []);
      }
      availabilityByUser.get(avail.userId)!.push(avail);
    }

    // Find available employees who don't have overlapping shifts
    const availableEmployees: typeof tenantEmployees = [];
    for (const emp of tenantEmployees) {
      const empAvail = availabilityByUser.get(emp.id) || [];
      if (!isEmployeeAvailableForShift(empAvail, schedule.startTime, schedule.endTime)) {
        continue; // Not available according to availability settings
      }
      
      // Check for overlapping shifts
      const hasOverlap = await hasOverlappingShift(emp.id, schedule.startTime, schedule.endTime);
      if (hasOverlap) {
        continue; // Already has a shift during this time
      }
      
      // If schedule has a skill role, check if employee has that skill
      if (schedule.skillRoleId) {
        const hasSkill = await db.select()
          .from(userSkillRoles)
          .where(and(
            eq(userSkillRoles.userId, emp.id),
            eq(userSkillRoles.skillRoleId, schedule.skillRoleId)
          ))
          .limit(1);
        
        if (hasSkill.length > 0) {
          availableEmployees.push(emp);
        }
      } else {
        availableEmployees.push(emp);
      }
    }

    if (availableEmployees.length === 0) {
      noMatchCount++;
      continue;
    }

    // Sort by assignment count to distribute fairly
    availableEmployees.sort((a, b) => {
      const countA = employeeAssignmentCount.get(a.id) || 0;
      const countB = employeeAssignmentCount.get(b.id) || 0;
      return countA - countB;
    });

    const selectedEmployee = availableEmployees[0];
    
    // Assign the employee
    await db.update(schedules)
      .set({ userId: selectedEmployee.id })
      .where(eq(schedules.id, schedule.id));

    employeeAssignmentCount.set(
      selectedEmployee.id, 
      (employeeAssignmentCount.get(selectedEmployee.id) || 0) + 1
    );

    const empName = selectedEmployee.firstName && selectedEmployee.lastName
      ? `${selectedEmployee.firstName} ${selectedEmployee.lastName}`
      : selectedEmployee.username;
    
    console.log(`Assigned: ${schedule.startTime.toISOString().slice(0, 16)} -> ${empName}`);
    assignedCount++;
  }

  console.log(`\nSummary:`);
  console.log(`  Total unassigned schedules: ${unassignedSchedules.length}`);
  console.log(`  Successfully assigned: ${assignedCount}`);
  console.log(`  No available employees: ${noMatchCount}`);
  
  if (employeeAssignmentCount.size > 0) {
    console.log(`\nAssignments per employee:`);
    for (const [empId, count] of employeeAssignmentCount.entries()) {
      const emp = await db.select().from(users).where(eq(users.id, empId)).limit(1);
      const name = emp[0]?.firstName && emp[0]?.lastName
        ? `${emp[0].firstName} ${emp[0].lastName}`
        : emp[0]?.username || empId;
      console.log(`  ${name}: ${count} shifts`);
    }
  }
}

autoAssignSchedules()
  .then(() => {
    console.log("\nDone!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Error:", error);
    process.exit(1);
  });
