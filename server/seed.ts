import { db } from "./db";
import { users } from "@shared/schema";
import { hashPassword } from "./auth";
import { eq } from "drizzle-orm";

async function seed() {
  console.log("Seeding database...");

  // Check if super admin exists
  const existingAdmin = await db.select().from(users).where(eq(users.username, "superadmin"));
  
  if (existingAdmin.length === 0) {
    // Create super admin user with bcrypt hashed password
    const hashedPassword = await hashPassword("admin123");
    await db.insert(users).values({
      username: "superadmin",
      fullName: "Super Administrator",
      email: "admin@workpunch.com",
      passwordHash: hashedPassword,
      role: "super_admin",
      isActive: true,
      tenantId: null,
    });
    console.log("Super admin created:");
    console.log("  Username: superadmin");
    console.log("  Password: admin123");
  } else {
    console.log("Super admin already exists");
  }

  console.log("Seeding complete!");
}

seed().catch(console.error);
