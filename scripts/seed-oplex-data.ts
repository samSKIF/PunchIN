import { db } from "../server/db";
import { users, schedules, timeEntries, skillRoles, userSkillRoles, employeeAvailability } from "../shared/schema";
import bcrypt from "bcrypt";
import { sql } from "drizzle-orm";

const OPLEX_TENANT_ID = "17123872-26e0-48b4-a60c-119a078fca3d";
const MEERA_TOWER_LOCATION_ID = "b891a96a-5d08-402c-a63f-1ae57dc81690";

const FIRST_NAMES = [
  "Ahmed", "Fatima", "Mohammed", "Sara", "Omar", "Layla", "Hassan", "Nour",
  "Khalid", "Amina", "Yusuf", "Hana", "Ali", "Maryam", "Ibrahim", "Zahra",
  "Rashid", "Reem", "Tariq", "Aisha", "Faisal", "Dana", "Saif", "Salma",
  "Nasser", "Lina", "Hamad", "Mariam", "Sultan", "Noura"
];

const LAST_NAMES = [
  "Al-Maktoum", "Al-Nahyan", "Al-Qasimi", "Al-Sharqi", "Al-Mualla",
  "Al-Nuaimi", "Al-Mansouri", "Al-Mazrouei", "Al-Ketbi", "Al-Shamsi",
  "Al-Falasi", "Al-Suwaidi", "Al-Hashimi", "Al-Rashid", "Al-Zaabi"
];

const JOB_TITLES = [
  "Senior Barista", "Junior Barista", "Head Cashier", "Cashier",
  "Senior Server", "Server", "Host", "Assistant Manager", "Shift Lead",
  "Team Lead", "Senior Host", "Kitchen Helper", "Prep Cook", "Cleaner",
  "Customer Service Rep"
];

const ADDITIONAL_SKILLS = [
  { name: "Kitchen Helper", color: "#10B981", description: "Food preparation assistance" },
  { name: "Cleaner", color: "#8B5CF6", description: "Facility cleaning and maintenance" },
  { name: "Shift Lead", color: "#F59E0B", description: "Shift supervision responsibilities" },
  { name: "Trainer", color: "#EC4899", description: "New employee training" },
  { name: "Inventory", color: "#14B8A6", description: "Stock and inventory management" },
];

const DAYS_OF_WEEK = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;

function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomElement<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function generatePhone(): string {
  return `+971 5${randomBetween(0, 9)} ${randomBetween(100, 999)} ${randomBetween(1000, 9999)}`;
}

function generateEmail(firstName: string, lastName: string): string {
  return `${firstName.toLowerCase()}.${lastName.toLowerCase().replace("Al-", "")}@email.com`;
}

function generateIdNumber(): string {
  return `784-${randomBetween(1980, 2000)}-${randomBetween(1000000, 9999999)}-${randomBetween(1, 9)}`;
}

function subtractDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() - days);
  return result;
}

function addHours(date: Date, hours: number): Date {
  const result = new Date(date);
  result.setTime(result.getTime() + hours * 60 * 60 * 1000);
  return result;
}

function addMinutes(date: Date, minutes: number): Date {
  const result = new Date(date);
  result.setTime(result.getTime() + minutes * 60 * 1000);
  return result;
}

function setTimeOnDate(date: Date, hours: number, minutes: number): Date {
  const result = new Date(date);
  result.setHours(hours, minutes, 0, 0);
  return result;
}

async function seedOplexData() {
  console.log("Starting OPLEX data seeding...");
  
  const now = new Date();
  const twoMonthsAgo = subtractDays(now, 60);
  
  // Step 1: Add additional skills
  console.log("Adding additional skills...");
  const existingSkills = await db.select().from(skillRoles).where(sql`tenant_id = ${OPLEX_TENANT_ID}`);
  const existingSkillNames = existingSkills.map(s => s.name);
  
  const newSkillIds: string[] = [];
  for (const skill of ADDITIONAL_SKILLS) {
    if (!existingSkillNames.includes(skill.name)) {
      const [inserted] = await db.insert(skillRoles).values({
        tenantId: OPLEX_TENANT_ID,
        name: skill.name,
        description: skill.description,
        color: skill.color,
      }).returning();
      newSkillIds.push(inserted.id);
      console.log(`  Created skill: ${skill.name}`);
    }
  }
  
  // Get all skills for assignment
  const allSkills = await db.select().from(skillRoles).where(sql`tenant_id = ${OPLEX_TENANT_ID}`);
  console.log(`Total skills available: ${allSkills.length}`);
  
  // Step 2: Create 30 employees (5 managers, 25 employees)
  console.log("\nCreating 30 employees...");
  const defaultPinHash = await bcrypt.hash("1234", 10);
  const defaultPasswordHash = await bcrypt.hash("password123", 10);
  
  const createdEmployees: Array<{ id: string; fullName: string; role: string }> = [];
  
  for (let i = 0; i < 30; i++) {
    const firstName = FIRST_NAMES[i];
    const lastName = randomElement(LAST_NAMES);
    const fullName = `${firstName} ${lastName}`;
    const isManager = i < 5;
    const role = isManager ? "manager" : "employee";
    
    const username = `${firstName.toLowerCase()}${randomBetween(100, 999)}`;
    const email = generateEmail(firstName, lastName);
    const phone = generatePhone();
    const jobTitle = isManager ? "Assistant Manager" : randomElement(JOB_TITLES);
    const hourlyRate = isManager ? randomBetween(80, 120) : randomBetween(35, 75);
    const maxWeeklyHours = randomBetween(35, 48);
    const hiringDate = subtractDays(twoMonthsAgo, randomBetween(30, 365));
    
    try {
      const [employee] = await db.insert(users).values({
        tenantId: OPLEX_TENANT_ID,
        username,
        fullName,
        email,
        phone,
        passwordHash: defaultPasswordHash,
        pinHash: defaultPinHash,
        role,
        isActive: true,
        jobTitle,
        hourlyRate,
        maxWeeklyHours,
        overtimeAllowed: Math.random() > 0.7,
        canEditOwnTimesheets: isManager,
        canManageSchedules: isManager,
        hiringDate,
        identityDocumentType: "NATIONAL_ID",
        identityDocumentNumber: generateIdNumber(),
        managerViewScope: isManager ? "ALL_EMPLOYEES" : "OWN_TEAM",
      }).returning();
      
      createdEmployees.push({ id: employee.id, fullName, role });
      console.log(`  Created ${role}: ${fullName}`);
    } catch (err: any) {
      if (err.message?.includes("duplicate")) {
        console.log(`  Skipping duplicate: ${fullName}`);
      } else {
        throw err;
      }
    }
  }
  
  console.log(`\nCreated ${createdEmployees.length} employees`);
  
  // Step 3: Assign skills to employees (1-3 skills each)
  console.log("\nAssigning skills to employees...");
  for (const employee of createdEmployees) {
    const numSkills = randomBetween(1, 3);
    const assignedSkillIds = new Set<string>();
    
    for (let i = 0; i < numSkills; i++) {
      const skill = randomElement(allSkills);
      if (!assignedSkillIds.has(skill.id)) {
        assignedSkillIds.add(skill.id);
        try {
          await db.insert(userSkillRoles).values({
            userId: employee.id,
            skillRoleId: skill.id,
          });
        } catch {
          // Ignore duplicates
        }
      }
    }
    console.log(`  ${employee.fullName}: ${assignedSkillIds.size} skills`);
  }
  
  // Step 4: Create availability for each employee
  console.log("\nCreating employee availability...");
  for (const employee of createdEmployees) {
    for (const day of DAYS_OF_WEEK) {
      const isAvailable = Math.random() > 0.15; // 85% chance available
      const startHour = randomBetween(6, 10);
      const endHour = randomBetween(18, 23);
      
      await db.insert(employeeAvailability).values({
        userId: employee.id,
        dayOfWeek: day,
        isAvailable,
        startTime: isAvailable ? `${startHour.toString().padStart(2, "0")}:00` : null,
        endTime: isAvailable ? `${endHour.toString().padStart(2, "0")}:00` : null,
      });
    }
  }
  console.log(`  Created availability for ${createdEmployees.length} employees`);
  
  // Step 5: Create 2 months of schedules
  console.log("\nCreating 2 months of schedules...");
  const shiftPatterns = [
    { startHour: 7, endHour: 15 },   // Morning shift
    { startHour: 9, endHour: 17 },   // Day shift
    { startHour: 11, endHour: 19 },  // Mid shift
    { startHour: 14, endHour: 22 },  // Evening shift
    { startHour: 16, endHour: 24 },  // Night shift
  ];
  
  let scheduleCount = 0;
  const createdScheduleIds: Array<{ id: string; userId: string; startTime: Date; endTime: Date }> = [];
  
  // Iterate through each day in the 2 month period
  for (let dayOffset = 0; dayOffset <= 60; dayOffset++) {
    const currentDate = subtractDays(now, 60 - dayOffset);
    
    // Schedule 8-15 employees per day
    const employeesForDay = randomBetween(8, 15);
    const shuffledEmployees = [...createdEmployees].sort(() => Math.random() - 0.5);
    
    for (let i = 0; i < Math.min(employeesForDay, shuffledEmployees.length); i++) {
      const employee = shuffledEmployees[i];
      const shift = randomElement(shiftPatterns);
      const skill = randomElement(allSkills);
      
      const startTime = setTimeOnDate(currentDate, shift.startHour, randomBetween(0, 30));
      const endTime = setTimeOnDate(currentDate, shift.endHour === 24 ? 23 : shift.endHour, shift.endHour === 24 ? 59 : randomBetween(0, 30));
      
      try {
        const [schedule] = await db.insert(schedules).values({
          tenantId: OPLEX_TENANT_ID,
          userId: employee.id,
          startTime,
          endTime,
          locationId: MEERA_TOWER_LOCATION_ID,
          skillRoleId: skill.id,
          notes: Math.random() > 0.8 ? "Regular shift" : null,
          isPublished: true,
        }).returning();
        
        createdScheduleIds.push({ 
          id: schedule.id, 
          userId: employee.id, 
          startTime, 
          endTime 
        });
        scheduleCount++;
      } catch {
        // Ignore duplicates or errors
      }
    }
    
    if (dayOffset % 10 === 0) {
      console.log(`  Processed ${dayOffset + 1}/61 days...`);
    }
  }
  console.log(`  Created ${scheduleCount} schedules`);
  
  // Step 6: Create time entries (attendance) for scheduled shifts
  console.log("\nCreating time entries (attendance)...");
  let timeEntryCount = 0;
  
  for (const schedule of createdScheduleIds) {
    // Skip future schedules
    if (schedule.startTime > now) continue;
    
    // 90% attendance rate
    if (Math.random() > 0.90) continue;
    
    // Add some variance to clock in/out times (-15 to +30 minutes)
    const clockInVariance = randomBetween(-15, 30);
    const clockOutVariance = randomBetween(-15, 30);
    
    const clockInTime = addMinutes(schedule.startTime, clockInVariance);
    const clockOutTime = addMinutes(schedule.endTime, clockOutVariance);
    
    // Skip if clock out is in the future
    if (clockOutTime > now) continue;
    
    // Add break for longer shifts (>6 hours)
    const shiftDuration = (schedule.endTime.getTime() - schedule.startTime.getTime()) / (1000 * 60 * 60);
    let breakStart: Date | null = null;
    let breakEnd: Date | null = null;
    
    if (shiftDuration > 6) {
      const breakStartOffset = randomBetween(3, 5);
      breakStart = addHours(clockInTime, breakStartOffset);
      breakEnd = addMinutes(breakStart!, randomBetween(30, 60));
    }
    
    try {
      await db.insert(timeEntries).values({
        tenantId: OPLEX_TENANT_ID,
        userId: schedule.userId,
        clockInTime,
        clockOutTime,
        breakStart,
        breakEnd,
        status: "clocked_out",
        locationId: MEERA_TOWER_LOCATION_ID,
      });
      timeEntryCount++;
    } catch {
      // Ignore errors
    }
    
    if (timeEntryCount % 100 === 0) {
      console.log(`  Created ${timeEntryCount} time entries...`);
    }
  }
  console.log(`  Created ${timeEntryCount} time entries total`);
  
  console.log("\n=== OPLEX Data Seeding Complete ===");
  console.log(`Employees created: ${createdEmployees.length}`);
  console.log(`Schedules created: ${scheduleCount}`);
  console.log(`Time entries created: ${timeEntryCount}`);
  console.log(`Skills available: ${allSkills.length}`);
}

seedOplexData()
  .then(() => {
    console.log("Seeding completed successfully!");
    process.exit(0);
  })
  .catch((err) => {
    console.error("Seeding failed:", err);
    process.exit(1);
  });
