import { db } from "../db";
import { schedules, employeeAvailability, users } from "@shared/schema";
import { eq, isNotNull, and } from "drizzle-orm";

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

async function fixAvailabilityConflicts() {
  console.log("Finding schedules with assigned employees...");
  
  const allSchedules = await db.select()
    .from(schedules)
    .where(isNotNull(schedules.userId));

  console.log(`Found ${allSchedules.length} schedules with assigned employees`);
  
  let conflictCount = 0;
  let fixedCount = 0;

  for (const schedule of allSchedules) {
    if (!schedule.userId || !schedule.startTime || !schedule.endTime) continue;

    const availability = await db.select()
      .from(employeeAvailability)
      .where(eq(employeeAvailability.userId, schedule.userId));

    if (availability.length === 0) {
      continue;
    }

    const dayOfWeek = DAY_NAMES[schedule.startTime.getDay()];
    const dayAvailability = availability.find(a => a.dayOfWeek === dayOfWeek);

    let hasConflict = false;
    let conflictReason = "";

    if (!dayAvailability) {
      hasConflict = true;
      conflictReason = `No availability record for ${dayOfWeek}`;
    } else if (!dayAvailability.isAvailable) {
      hasConflict = true;
      conflictReason = `Not available on ${dayOfWeek}`;
    } else if (dayAvailability.startTime && dayAvailability.endTime) {
      const shiftStartMinutes = schedule.startTime.getHours() * 60 + schedule.startTime.getMinutes();
      const shiftEndMinutes = schedule.endTime.getHours() * 60 + schedule.endTime.getMinutes();
      
      const [availStartH, availStartM] = dayAvailability.startTime.split(":").map(Number);
      const [availEndH, availEndM] = dayAvailability.endTime.split(":").map(Number);
      const availStartMinutes = availStartH * 60 + availStartM;
      const availEndMinutes = availEndH * 60 + availEndM;

      if (shiftStartMinutes < availStartMinutes || shiftEndMinutes > availEndMinutes) {
        hasConflict = true;
        conflictReason = `Shift time outside availability (${dayAvailability.startTime}-${dayAvailability.endTime})`;
      }
    }

    if (hasConflict) {
      conflictCount++;
      const user = await db.select().from(users).where(eq(users.id, schedule.userId)).limit(1);
      const userName = user[0]?.firstName && user[0]?.lastName 
        ? `${user[0].firstName} ${user[0].lastName}` 
        : user[0]?.username || "Unknown";
      
      console.log(`Conflict found: Schedule ${schedule.id}`);
      console.log(`  Employee: ${userName}`);
      console.log(`  Shift: ${schedule.startTime.toISOString()} - ${schedule.endTime.toISOString()}`);
      console.log(`  Reason: ${conflictReason}`);
      
      await db.update(schedules)
        .set({ userId: null, isPublished: false })
        .where(eq(schedules.id, schedule.id));
      
      console.log(`  -> Unassigned employee from shift`);
      fixedCount++;
    }
  }

  console.log(`\nSummary:`);
  console.log(`  Total schedules checked: ${allSchedules.length}`);
  console.log(`  Conflicts found: ${conflictCount}`);
  console.log(`  Schedules fixed: ${fixedCount}`);
}

fixAvailabilityConflicts()
  .then(() => {
    console.log("\nDone!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Error:", error);
    process.exit(1);
  });
