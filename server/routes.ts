import type { Express } from "express";
import { createServer, type Server } from "http";
import session from "express-session";
import pgSession from "connect-pg-simple";
import pg from "pg";
import rateLimit from "express-rate-limit";
import { storage } from "./storage";
import { 
  hashPassword, verifyPassword, hashPin, verifyPin, generatePin,
  requireAuth, requireRole, requireTenant, requireRoleWithTenant, verifyTenantAccess, getSafeUser 
} from "./auth";
import { adminLoginSchema, employeeLoginSchema, employeePasswordLoginSchema, superAdminLoginSchema } from "@shared/schema";
import { z } from "zod";

// ==================== RATE LIMITING CONFIGURATION ====================
// General API rate limiter - 100 requests per minute per IP
const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 100, // 100 requests per minute
  message: { error: "Too many requests, please try again later" },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks and static assets
    return req.path === "/api/health" || !req.path.startsWith("/api");
  },
});

// Strict rate limiter for auth endpoints - 10 attempts per 15 minutes per IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // 10 login attempts per 15 minutes
  message: { error: "Too many login attempts, please try again in 15 minutes" },
  standardHeaders: true,
  legacyHeaders: false,
});

// Very strict limiter for sensitive operations - 5 per hour
const sensitiveLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 attempts per hour
  message: { error: "Rate limit exceeded for this operation" },
  standardHeaders: true,
  legacyHeaders: false,
});
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import type { AuthenticatorTransportFuture } from "@simplewebauthn/types";

// PostgreSQL session store configuration
const PostgresStore = pgSession(session);
const sessionPool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

// WebAuthn configuration
const RP_NAME = "PunchPlex";
const RP_ID = process.env.REPL_SLUG ? `${process.env.REPL_SLUG}.${process.env.REPL_OWNER?.toLowerCase()}.repl.co` : "localhost";
const RP_ORIGIN = process.env.REPLIT_DEV_DOMAIN 
  ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
  : `http://localhost:5000`;

// In-memory storage for WebAuthn challenges (expires after 5 minutes)
// Keyed by a random token that is returned to the client
const webauthnChallenges = new Map<string, { 
  challenge: string; 
  userId: string;
  tenantId: string | null;
  expires: number;
}>();

function generateChallengeToken(): string {
  return crypto.randomUUID();
}

function storeChallenge(token: string, challenge: string, userId: string, tenantId: string | null) {
  webauthnChallenges.set(token, { 
    challenge, 
    userId,
    tenantId,
    expires: Date.now() + 5 * 60 * 1000 
  });
}

function getAndDeleteChallenge(token: string): { challenge: string; userId: string; tenantId: string | null } | undefined {
  const data = webauthnChallenges.get(token);
  if (!data || data.expires < Date.now()) {
    webauthnChallenges.delete(token);
    return undefined;
  }
  webauthnChallenges.delete(token);
  return { challenge: data.challenge, userId: data.userId, tenantId: data.tenantId };
}

import crypto from "crypto";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import type { EmployeeAvailability } from "@shared/schema";

// Day of week mapping for availability check
const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;

/**
 * Check if a shift conflicts with an employee's availability.
 * Returns null if no conflict, or an error message describing the conflict.
 * Handles overnight availability windows (e.g., 22:00-06:00) and shifts spanning midnight.
 * @param timezoneOffset - Client timezone offset in minutes (e.g., -240 for UTC+4)
 */
async function checkAvailabilityConflict(
  userId: string,
  shiftStart: Date,
  shiftEnd: Date,
  timezoneOffset: number = 0
): Promise<string | null> {
  const availability = await storage.getEmployeeAvailability(userId);
  if (availability.length === 0) {
    // No availability set means available all the time
    return null;
  }

  // Convert UTC times to local times using the provided offset
  // timezoneOffset is in minutes, negative for positive UTC offsets (e.g., -240 for UTC+4)
  const localStart = new Date(shiftStart.getTime() - timezoneOffset * 60 * 1000);
  const localEnd = new Date(shiftEnd.getTime() - timezoneOffset * 60 * 1000);

  // Get the day of week for the shift start in local time
  const dayOfWeek = DAY_NAMES[localStart.getUTCDay()];
  const dayAvailability = availability.find(a => a.dayOfWeek === dayOfWeek);
  
  // Also check previous day for overnight availability that might cover this shift
  const prevDayIndex = (localStart.getUTCDay() + 6) % 7;
  const prevDayOfWeek = DAY_NAMES[prevDayIndex];
  const prevDayAvailability = availability.find(a => a.dayOfWeek === prevDayOfWeek);

  const shiftStartMinutes = localStart.getUTCHours() * 60 + localStart.getUTCMinutes();
  let shiftEndMinutes = localEnd.getUTCHours() * 60 + localEnd.getUTCMinutes();
  
  // Handle overnight shifts (end time on next day) - use local dates for comparison
  const shiftSpansMidnight = localEnd.getUTCDate() !== localStart.getUTCDate();
  if (shiftSpansMidnight) {
    shiftEndMinutes += 24 * 60;
  }

  // Helper to check if shift fits within an availability window
  const fitsInWindow = (avail: typeof dayAvailability, isFromPrevDay: boolean): boolean => {
    if (!avail || !avail.isAvailable) return false;
    if (!avail.startTime || !avail.endTime) return true; // Available all day
    
    const [availStartH, availStartM] = avail.startTime.split(":").map(Number);
    const [availEndH, availEndM] = avail.endTime.split(":").map(Number);
    let availStartMinutes = availStartH * 60 + availStartM;
    let availEndMinutes = availEndH * 60 + availEndM;
    
    // Handle overnight availability (e.g., 22:00-06:00)
    const availSpansOvernight = availEndMinutes <= availStartMinutes;
    if (availSpansOvernight) {
      availEndMinutes += 24 * 60;
    }
    
    // If checking previous day's overnight availability for early morning shifts
    if (isFromPrevDay && availSpansOvernight) {
      // Shift the availability window to represent "previous night into this morning"
      // E.g., Monday 22:00-06:00 covers Tuesday 00:00-06:00
      availStartMinutes = 0;
      availEndMinutes = availEndH * 60 + availEndM;
    }
    
    return shiftStartMinutes >= availStartMinutes && shiftEndMinutes <= availEndMinutes;
  };

  // Check current day availability first
  if (fitsInWindow(dayAvailability, false)) {
    return null;
  }
  
  // Check if previous day's overnight availability covers this shift (for early morning shifts)
  if (shiftStartMinutes < 12 * 60 && fitsInWindow(prevDayAvailability, true)) {
    return null;
  }

  // Build error message
  if (!dayAvailability) {
    return `Employee is not available on ${dayOfWeek}`;
  }
  if (!dayAvailability.isAvailable) {
    return `Employee is not available on ${dayOfWeek}`;
  }
  
  const displayShiftEnd = shiftSpansMidnight ? formatTime(shiftEndMinutes - 24 * 60) + " (next day)" : formatTime(shiftEndMinutes);
  return `Shift time (${formatTime(shiftStartMinutes)} - ${displayShiftEnd}) is outside employee's available hours (${dayAvailability.startTime} - ${dayAvailability.endTime})`;
}

function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

/**
 * Check if adding a shift would exceed the employee's weekly hours limit.
 * Returns null if within limit, or an error message if exceeded.
 * @param userId - The employee's user ID
 * @param shiftStart - Start time of the new shift
 * @param shiftEnd - End time of the new shift
 * @param excludeScheduleId - Optional schedule ID to exclude (for updates)
 */
async function checkWeeklyHoursLimit(
  userId: string,
  shiftStart: Date,
  shiftEnd: Date,
  excludeScheduleId?: string
): Promise<string | null> {
  const user = await storage.getUser(userId);
  if (!user || !user.tenantId) {
    return null; // Skip check if user not found
  }

  // Get the employee's weekly hours limit
  let weeklyLimit: number;
  if (user.useCompanyWeeklyLimit) {
    const tenant = await storage.getTenant(user.tenantId);
    weeklyLimit = tenant?.defaultWeeklyHoursLimit || 40;
  } else {
    weeklyLimit = user.maxWeeklyHours || 40;
  }

  // Calculate the start of the week (Monday) for the shift
  const startOfWeek = new Date(shiftStart);
  const dayOfWeek = startOfWeek.getDay();
  const daysToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  startOfWeek.setDate(startOfWeek.getDate() - daysToMonday);
  startOfWeek.setHours(0, 0, 0, 0);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(endOfWeek.getDate() + 7);

  // Get all schedules for this user in this week
  const schedules = await storage.getSchedulesByUserAndDateRange(userId, startOfWeek, endOfWeek);
  
  // Calculate total scheduled hours (excluding the one being updated if applicable)
  let totalScheduledHours = 0;
  for (const schedule of schedules) {
    if (excludeScheduleId && schedule.id === excludeScheduleId) {
      continue;
    }
    const duration = (new Date(schedule.endTime).getTime() - new Date(schedule.startTime).getTime()) / (1000 * 60 * 60);
    totalScheduledHours += duration;
  }

  // Calculate duration of the new shift
  const newShiftHours = (shiftEnd.getTime() - shiftStart.getTime()) / (1000 * 60 * 60);
  const totalAfterAssignment = totalScheduledHours + newShiftHours;

  if (totalAfterAssignment > weeklyLimit) {
    return `Assigning this shift would exceed weekly hours limit. Current: ${totalScheduledHours.toFixed(1)}h, Shift: ${newShiftHours.toFixed(1)}h, Limit: ${weeklyLimit}h`;
  }

  return null;
}

/**
 * Check if a new shift overlaps with any existing shifts for the same employee.
 * Returns null if no overlap, or an error message describing the conflict.
 * Handles overnight shifts by expanding the query window.
 * @param userId - The employee's user ID
 * @param shiftStart - Start time of the new shift
 * @param shiftEnd - End time of the new shift
 * @param excludeScheduleId - Optional schedule ID to exclude (for updates)
 */
async function checkShiftOverlap(
  userId: string,
  shiftStart: Date,
  shiftEnd: Date,
  excludeScheduleId?: string
): Promise<string | null> {
  // Expand query window to catch overnight shifts
  // Query from previous day start to end of next day to catch all possible overlaps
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
    // Skip the schedule being updated
    if (excludeScheduleId && schedule.id === excludeScheduleId) {
      continue;
    }

    const existingStart = new Date(schedule.startTime).getTime();
    const existingEnd = new Date(schedule.endTime).getTime();

    // Check for overlap: two time ranges overlap if one starts before the other ends
    // and ends after the other starts
    const overlaps = newStart < existingEnd && newEnd > existingStart;
    
    if (overlaps) {
      // Format times properly for the error message
      const existingStartDate = new Date(schedule.startTime);
      const existingEndDate = new Date(schedule.endTime);
      const existingStartStr = existingStartDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      const existingEndStr = existingEndDate.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
      
      // Check if it's an exact duplicate
      if (newStart === existingStart && newEnd === existingEnd) {
        return `Employee already has an identical shift scheduled at this time`;
      }
      return `Shift overlaps with existing schedule (${existingStartStr} - ${existingEndStr})`;
    }
  }

  return null;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Session middleware with PostgreSQL store for persistence across restarts
  app.use(
    session({
      store: new PostgresStore({
        pool: sessionPool,
        tableName: "session", // Table will be auto-created if it doesn't exist
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET || "workpunch-session-secret-change-in-production",
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        sameSite: "lax",
      },
    })
  );

  // Register object storage routes for file uploads
  registerObjectStorageRoutes(app);

  // Apply general rate limiting to all API routes
  app.use("/api", apiLimiter);

  // ==================== AUTH ROUTES ====================

  // Get current session
  app.get("/api/auth/session", async (req, res) => {
    if (!req.session.userId) {
      return res.status(401).json({ user: null });
    }
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      req.session.destroy(() => {});
      return res.status(401).json({ user: null });
    }
    
    // Include tenant info if available
    let tenant = null;
    if (user.tenantId) {
      tenant = await storage.getTenant(user.tenantId);
    }
    
    res.json({ user: getSafeUser(user), tenant });
  });

  // Super Admin login (no company code needed)
  app.post("/api/auth/login/super-admin", authLimiter, async (req, res) => {
    try {
      const data = superAdminLoginSchema.parse(req.body);
      const user = await storage.getUserByUsername(data.username);
      
      if (!user || !user.passwordHash) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const passwordValid = await verifyPassword(data.password, user.passwordHash);
      if (!passwordValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      if (user.role !== "super_admin") {
        return res.status(403).json({ error: "Super admin access required" });
      }

      if (!user.isActive) {
        return res.status(403).json({ error: "Account is inactive" });
      }

      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.tenantId = user.tenantId;

      res.json({ user: getSafeUser(user) });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data" });
      }
      res.status(500).json({ error: "Login failed" });
    }
  });

  // Admin login (email + password - globally unique email)
  app.post("/api/auth/login/admin", authLimiter, async (req, res) => {
    try {
      const data = adminLoginSchema.parse(req.body);
      
      // Find user by email (globally unique)
      const user = await storage.getUserByEmail(data.email);
      
      if (!user || !user.passwordHash) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const passwordValid = await verifyPassword(data.password, user.passwordHash);
      if (!passwordValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      if (user.role !== "tenant_admin" && user.role !== "manager") {
        return res.status(403).json({ error: "Admin access required" });
      }

      if (!user.isActive) {
        return res.status(403).json({ error: "Account is inactive" });
      }

      // Get tenant info
      let tenant = null;
      if (user.tenantId) {
        tenant = await storage.getTenant(user.tenantId);
      }

      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.tenantId = user.tenantId;

      res.json({ user: getSafeUser(user), tenant });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data" });
      }
      res.status(500).json({ error: "Login failed" });
    }
  });

  // Employee login (company code + username + PIN)
  app.post("/api/auth/login/employee", authLimiter, async (req, res) => {
    try {
      const data = employeeLoginSchema.parse(req.body);
      
      console.log("Employee login attempt:", { companyCode: data.companyCode, username: data.username, pinLength: data.pin?.length });
      
      // Find tenant by company code
      const tenant = await storage.getTenantByCompanyCode(data.companyCode);
      if (!tenant) {
        console.log("Tenant not found for company code:", data.companyCode);
        return res.status(401).json({ error: "Invalid company code, username or PIN. Please try again." });
      }

      console.log("Found tenant:", tenant.id, tenant.name);

      // Find user by tenant and username
      const user = await storage.getUserByTenantAndUsername(tenant.id, data.username);
      
      if (!user || !user.pinHash) {
        console.log("User not found or no PIN hash:", { found: !!user, hasPin: !!user?.pinHash, username: data.username });
        return res.status(401).json({ error: "Invalid company code, username or PIN. Please try again." });
      }

      console.log("Found user:", user.id, user.username, user.fullName);

      const pinValid = await verifyPin(data.pin, user.pinHash);
      if (!pinValid) {
        console.log("PIN verification failed for user:", user.username);
        return res.status(401).json({ error: "Invalid company code, username or PIN. Please try again." });
      }

      if (!user.isActive) {
        return res.status(403).json({ error: "Account is inactive" });
      }

      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.tenantId = user.tenantId;

      res.json({ user: getSafeUser(user), tenant });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data" });
      }
      res.status(500).json({ error: "Login failed" });
    }
  });

  // Employee password login (company code + username + password)
  app.post("/api/auth/login/employee-password", authLimiter, async (req, res) => {
    try {
      const data = employeePasswordLoginSchema.parse(req.body);
      
      // Find tenant by company code
      const tenant = await storage.getTenantByCompanyCode(data.companyCode);
      if (!tenant) {
        return res.status(401).json({ error: "Invalid company code, username or password. Please try again." });
      }

      // Find user by tenant and username
      const user = await storage.getUserByTenantAndUsername(tenant.id, data.username);
      
      if (!user || !user.passwordHash) {
        return res.status(401).json({ error: "Invalid company code, username or password. Please try again." });
      }

      const passwordValid = await verifyPassword(data.password, user.passwordHash);
      if (!passwordValid) {
        return res.status(401).json({ error: "Invalid company code, username or password. Please try again." });
      }

      if (!user.isActive) {
        return res.status(403).json({ error: "Account is inactive" });
      }

      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.tenantId = user.tenantId;

      res.json({ user: getSafeUser(user), tenant });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data" });
      }
      res.status(500).json({ error: "Login failed" });
    }
  });

  // Check available auth methods for an employee
  // SECURITY: Does NOT expose userId to prevent enumeration/spoofing attacks
  // Rate limited to prevent user enumeration attacks
  app.post("/api/auth/check-methods", authLimiter, async (req, res) => {
    try {
      const { companyCode, username } = req.body;
      
      if (!companyCode || !username) {
        return res.status(400).json({ error: "Company code and username are required" });
      }
      
      const tenant = await storage.getTenantByCompanyCode(companyCode);
      if (!tenant) {
        // Return generic response to avoid leaking tenant existence
        return res.json({ hasPin: false, hasPassword: false, hasWebauthn: false });
      }

      const user = await storage.getUserByTenantAndUsername(tenant.id, username);
      if (!user) {
        return res.json({ hasPin: false, hasPassword: false, hasWebauthn: false });
      }

      const hasWebauthn = await storage.hasUserWebauthnCredentials(user.id);

      // SECURITY: Do NOT expose userId - client must use companyCode+username for auth
      res.json({
        hasPin: !!user.pinHash,
        hasPassword: !!user.passwordHash,
        hasWebauthn,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to check auth methods" });
    }
  });

  // ==================== WebAuthn Registration ====================

  // Begin WebAuthn registration (requires authenticated user)
  // SECURITY: Uses session-based user verification, not client-provided userId
  app.post("/api/auth/webauthn/register/begin", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }

      // Get existing credentials to exclude
      const existingCredentials = await storage.getWebauthnCredentialsByUser(user.id);

      const options = await generateRegistrationOptions({
        rpName: RP_NAME,
        rpID: RP_ID,
        userID: new TextEncoder().encode(user.id),
        userName: user.username,
        userDisplayName: user.fullName,
        attestationType: "none",
        excludeCredentials: existingCredentials.map(cred => ({
          id: cred.credentialId,
          type: "public-key" as const,
          transports: cred.transports ? JSON.parse(cred.transports) as AuthenticatorTransportFuture[] : undefined,
        })),
        authenticatorSelection: {
          authenticatorAttachment: "platform", // Use platform authenticators (Face ID, Touch ID)
          userVerification: "required",
          residentKey: "preferred",
        },
      });

      // SECURITY: Store challenge with a random token that binds to user
      const challengeToken = generateChallengeToken();
      storeChallenge(challengeToken, options.challenge, user.id, user.tenantId);

      res.json({ ...options, challengeToken });
    } catch (error) {
      console.error("WebAuthn registration begin error:", error);
      res.status(500).json({ error: "Failed to start registration" });
    }
  });

  // Complete WebAuthn registration
  // SECURITY: Validates challengeToken and binds to session user
  app.post("/api/auth/webauthn/register/finish", requireAuth, async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }

      const { credential, deviceName, challengeToken } = req.body;
      if (!credential || !challengeToken) {
        return res.status(400).json({ error: "Credential response and challenge token required" });
      }

      const challengeData = getAndDeleteChallenge(challengeToken);
      if (!challengeData) {
        return res.status(400).json({ error: "Registration session expired. Please try again." });
      }

      // SECURITY: Verify the challenge was issued for this user
      if (challengeData.userId !== user.id) {
        return res.status(403).json({ error: "Invalid registration session" });
      }

      const verification = await verifyRegistrationResponse({
        response: credential,
        expectedChallenge: challengeData.challenge,
        expectedOrigin: RP_ORIGIN,
        expectedRPID: RP_ID,
      });

      if (!verification.verified || !verification.registrationInfo) {
        return res.status(400).json({ error: "Verification failed" });
      }

      const { credential: regCredential, credentialDeviceType } = verification.registrationInfo;

      // Store the credential
      await storage.createWebauthnCredential({
        userId: user.id,
        credentialId: regCredential.id,
        publicKey: Buffer.from(regCredential.publicKey).toString("base64"),
        counter: regCredential.counter,
        deviceType: credentialDeviceType,
        transports: credential.response.transports ? JSON.stringify(credential.response.transports) : null,
        deviceName: deviceName || "Unknown Device",
      });

      res.json({ success: true });
    } catch (error) {
      console.error("WebAuthn registration finish error:", error);
      res.status(500).json({ error: "Failed to complete registration" });
    }
  });

  // ==================== WebAuthn Authentication ====================

  // Begin WebAuthn authentication (public - before login)
  // SECURITY: Derives user from companyCode+username, not client-provided userId
  app.post("/api/auth/webauthn/authenticate/begin", async (req, res) => {
    try {
      const { companyCode, username } = req.body;
      
      if (!companyCode || !username) {
        return res.status(400).json({ error: "Company code and username are required" });
      }

      const tenant = await storage.getTenantByCompanyCode(companyCode);
      if (!tenant) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const user = await storage.getUserByTenantAndUsername(tenant.id, username);
      if (!user) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const credentials = await storage.getWebauthnCredentialsByUser(user.id);
      if (credentials.length === 0) {
        return res.status(400).json({ error: "No biometric credentials registered" });
      }

      const options = await generateAuthenticationOptions({
        rpID: RP_ID,
        allowCredentials: credentials.map(cred => ({
          id: cred.credentialId,
          type: "public-key" as const,
          transports: cred.transports ? JSON.parse(cred.transports) as AuthenticatorTransportFuture[] : undefined,
        })),
        userVerification: "required",
      });

      // SECURITY: Store challenge with token binding to user and tenant
      const challengeToken = generateChallengeToken();
      storeChallenge(challengeToken, options.challenge, user.id, tenant.id);

      // Return options with challengeToken (NOT userId)
      res.json({ ...options, challengeToken });
    } catch (error) {
      console.error("WebAuthn auth begin error:", error);
      res.status(500).json({ error: "Failed to start authentication" });
    }
  });

  // Complete WebAuthn authentication
  // SECURITY: Uses challengeToken to validate user binding, not client-provided userId
  app.post("/api/auth/webauthn/authenticate/finish", async (req, res) => {
    try {
      const { credential, challengeToken } = req.body;
      
      if (!credential || !challengeToken) {
        return res.status(400).json({ error: "Credential and challenge token required" });
      }

      const challengeData = getAndDeleteChallenge(challengeToken);
      if (!challengeData) {
        return res.status(400).json({ error: "Authentication session expired. Please try again." });
      }

      // Get user from the challenge data (server-validated, not client-provided)
      const user = await storage.getUser(challengeData.userId);
      if (!user) {
        return res.status(401).json({ error: "User not found" });
      }

      // Find the credential
      const storedCredential = await storage.getWebauthnCredentialByCredentialId(credential.id);
      if (!storedCredential || storedCredential.userId !== user.id) {
        return res.status(401).json({ error: "Invalid credential" });
      }

      const verification = await verifyAuthenticationResponse({
        response: credential,
        expectedChallenge: challengeData.challenge,
        expectedOrigin: RP_ORIGIN,
        expectedRPID: RP_ID,
        credential: {
          id: storedCredential.credentialId,
          publicKey: Buffer.from(storedCredential.publicKey, "base64"),
          counter: storedCredential.counter,
          transports: storedCredential.transports ? JSON.parse(storedCredential.transports) : undefined,
        },
      });

      if (!verification.verified) {
        return res.status(401).json({ error: "Authentication failed" });
      }

      // Update counter
      await storage.updateWebauthnCredentialCounter(storedCredential.id, verification.authenticationInfo.newCounter);

      if (!user.isActive) {
        return res.status(403).json({ error: "Account is inactive" });
      }

      // Get tenant info
      let tenant = null;
      if (user.tenantId) {
        tenant = await storage.getTenant(user.tenantId);
      }

      req.session.userId = user.id;
      req.session.role = user.role;
      req.session.tenantId = user.tenantId;

      res.json({ user: getSafeUser(user), tenant });
    } catch (error) {
      console.error("WebAuthn auth finish error:", error);
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  // Get user's WebAuthn credentials (for management)
  app.get("/api/auth/webauthn/credentials", requireAuth, async (req, res) => {
    try {
      const credentials = await storage.getWebauthnCredentialsByUser(req.session.userId!);
      res.json(credentials.map(c => ({
        id: c.id,
        deviceName: c.deviceName,
        deviceType: c.deviceType,
        lastUsedAt: c.lastUsedAt,
        createdAt: c.createdAt,
      })));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch credentials" });
    }
  });

  // Delete a WebAuthn credential
  app.delete("/api/auth/webauthn/credentials/:id", requireAuth, async (req, res) => {
    try {
      const credential = await storage.getWebauthnCredentialByCredentialId(req.params.id);
      if (!credential) {
        // Try by database ID
        const creds = await storage.getWebauthnCredentialsByUser(req.session.userId!);
        const found = creds.find(c => c.id === req.params.id);
        if (!found) {
          return res.status(404).json({ error: "Credential not found" });
        }
        if (found.userId !== req.session.userId) {
          return res.status(403).json({ error: "Cannot delete another user's credential" });
        }
        await storage.deleteWebauthnCredential(found.id);
        return res.json({ success: true });
      }
      
      if (credential.userId !== req.session.userId) {
        return res.status(403).json({ error: "Cannot delete another user's credential" });
      }

      await storage.deleteWebauthnCredential(credential.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete credential" });
    }
  });

  // Logout
  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Logout failed" });
      }
      res.json({ success: true });
    });
  });

  // ==================== TENANT ROUTES (Super Admin) ====================

  // Get tenant info by company code (public - for employee login page)
  app.get("/api/tenants/by-code/:companyCode", async (req, res) => {
    try {
      const { companyCode } = req.params;
      const tenant = await storage.getTenantByCompanyCode(companyCode.toUpperCase());
      
      if (!tenant) {
        return res.status(404).json({ error: "Company not found" });
      }

      // Only return public info
      res.json({
        id: tenant.id,
        name: tenant.name,
        companyCode: tenant.companyCode,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch company info" });
    }
  });

  // Get all tenants
  app.get("/api/tenants", requireRole("super_admin"), async (req, res) => {
    try {
      const tenants = await storage.getAllTenants();
      res.json(tenants);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tenants" });
    }
  });

  // Create tenant with admin user
  app.post("/api/tenants", requireRole("super_admin"), async (req, res) => {
    try {
      const { name, companyCode, subscriptionStatus, adminEmail, adminPassword, adminFullName } = req.body;

      if (!companyCode) {
        return res.status(400).json({ error: "Company code is required" });
      }

      if (!adminEmail) {
        return res.status(400).json({ error: "Admin email is required" });
      }

      // Check if company code already exists
      const existingTenant = await storage.getTenantByCompanyCode(companyCode);
      if (existingTenant) {
        return res.status(400).json({ error: "Company code already exists" });
      }

      // Check if email is already in use
      const existingUser = await storage.getUserByEmail(adminEmail);
      if (existingUser) {
        return res.status(400).json({ error: "Email is already in use" });
      }

      // Create tenant
      const tenant = await storage.createTenant({
        name,
        companyCode,
        subscriptionStatus: subscriptionStatus || "trial",
      });

      // Create tenant admin user with hashed password
      // Use email as username for admin users (since they login with email)
      const hashedPassword = await hashPassword(adminPassword);
      const adminUser = await storage.createUser({
        tenantId: tenant.id,
        username: adminEmail.split("@")[0], // Use email prefix as username
        email: adminEmail,
        fullName: adminFullName,
        passwordHash: hashedPassword,
        role: "tenant_admin",
        isActive: true,
      });

      res.status(201).json({ tenant, admin: getSafeUser(adminUser) });
    } catch (error) {
      console.error("Create tenant error:", error);
      res.status(500).json({ error: "Failed to create tenant" });
    }
  });

  // Get tenant admin info (for editing)
  app.get("/api/tenants/:id/admin", requireRole("super_admin"), async (req, res) => {
    try {
      const { id } = req.params;
      const admin = await storage.getTenantAdmin(id);
      if (!admin) {
        return res.status(404).json({ error: "Tenant admin not found" });
      }
      res.json(getSafeUser(admin));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tenant admin" });
    }
  });

  // Zod schema for updating tenant
  const updateTenantSchema = z.object({
    name: z.string().min(1, "Company name is required"),
    subscriptionStatus: z.enum(["active", "trial", "suspended", "cancelled"]),
  });

  // Update tenant info
  app.patch("/api/tenants/:id", requireRole("super_admin"), async (req, res) => {
    try {
      const { id } = req.params;
      const data = updateTenantSchema.parse(req.body);

      const updated = await storage.updateTenant(id, { 
        name: data.name, 
        subscriptionStatus: data.subscriptionStatus 
      });

      if (!updated) {
        return res.status(404).json({ error: "Tenant not found" });
      }

      res.json(updated);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      res.status(500).json({ error: "Failed to update tenant" });
    }
  });

  // Zod schema for updating tenant admin
  const updateTenantAdminSchema = z.object({
    email: z.string().email("Valid email is required"),
    password: z.string().min(6, "Password must be at least 6 characters").optional().or(z.literal("")),
    fullName: z.string().min(1, "Full name is required"),
  });

  // Update tenant admin info (email/password)
  app.patch("/api/tenants/:id/admin", requireRole("super_admin"), async (req, res) => {
    try {
      const { id } = req.params;
      const data = updateTenantAdminSchema.parse(req.body);

      const admin = await storage.getTenantAdmin(id);
      if (!admin) {
        return res.status(404).json({ error: "Tenant admin not found" });
      }

      const updateData: { email?: string; passwordHash?: string; fullName?: string } = {};

      if (data.email && data.email !== admin.email) {
        // Check if email is already in use by another user
        const existingUser = await storage.getUserByEmail(data.email);
        if (existingUser && existingUser.id !== admin.id) {
          return res.status(400).json({ error: "Email is already in use" });
        }
        updateData.email = data.email;
      }

      if (data.password && data.password.length > 0) {
        updateData.passwordHash = await hashPassword(data.password);
      }

      if (data.fullName && data.fullName !== admin.fullName) {
        updateData.fullName = data.fullName;
      }

      if (Object.keys(updateData).length === 0) {
        return res.json(getSafeUser(admin));
      }

      const updated = await storage.updateUser(admin.id, updateData);
      if (!updated) {
        return res.status(500).json({ error: "Failed to update admin" });
      }

      res.json(getSafeUser(updated));
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Invalid request data", details: error.errors });
      }
      console.error("Update tenant admin error:", error);
      res.status(500).json({ error: "Failed to update tenant admin" });
    }
  });

  // ==================== SKILL ROLES ROUTES (Tenant Admin) ====================

  // Get all skill roles for tenant
  app.get("/api/skill-roles", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }
      const roles = await storage.getSkillRolesByTenant(req.session.tenantId);
      res.json(roles);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch skill roles" });
    }
  });

  // Create skill role
  app.post("/api/skill-roles", requireRole("tenant_admin"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }
      const { name, description, color } = req.body;
      if (!name) {
        return res.status(400).json({ error: "Role name is required" });
      }
      const skillRole = await storage.createSkillRole({
        tenantId: req.session.tenantId,
        name,
        description: description || null,
        color: color || "#6366f1",
      });
      res.status(201).json(skillRole);
    } catch (error) {
      res.status(500).json({ error: "Failed to create skill role" });
    }
  });

  // Update skill role
  app.patch("/api/skill-roles/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const existing = await storage.getSkillRole(req.params.id);
      if (!existing || existing.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Skill role not found" });
      }
      const { name, description, color } = req.body;
      const skillRole = await storage.updateSkillRole(req.params.id, {
        name: name || existing.name,
        description: description !== undefined ? description : existing.description,
        color: color || existing.color,
      });
      res.json(skillRole);
    } catch (error) {
      res.status(500).json({ error: "Failed to update skill role" });
    }
  });

  // Delete skill role
  app.delete("/api/skill-roles/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const existing = await storage.getSkillRole(req.params.id);
      if (!existing || existing.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Skill role not found" });
      }
      await storage.deleteSkillRole(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete skill role" });
    }
  });

  // ============= SHIFT TEMPLATES =============

  // Get all shift templates for tenant
  app.get("/api/shift-templates", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }
      const templates = await storage.getShiftTemplatesByTenant(req.session.tenantId);
      res.json(templates);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch shift templates" });
    }
  });

  // Create shift template
  app.post("/api/shift-templates", requireRole("tenant_admin"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }
      const { name, startTime, endTime, defaultRoleId, color } = req.body;
      if (!name || !startTime || !endTime) {
        return res.status(400).json({ error: "Name, start time, and end time are required" });
      }
      const template = await storage.createShiftTemplate({
        tenantId: req.session.tenantId,
        name,
        startTime,
        endTime,
        defaultRoleId: defaultRoleId || null,
        color: color || "#6366f1",
      });
      res.status(201).json(template);
    } catch (error: any) {
      if (error?.code === "23505") {
        return res.status(400).json({ error: "A shift template with this name already exists" });
      }
      res.status(500).json({ error: "Failed to create shift template" });
    }
  });

  // Update shift template
  app.patch("/api/shift-templates/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const existing = await storage.getShiftTemplate(req.params.id);
      if (!existing || existing.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Shift template not found" });
      }
      const { name, startTime, endTime, defaultRoleId, color } = req.body;
      const template = await storage.updateShiftTemplate(req.params.id, {
        name: name || existing.name,
        startTime: startTime || existing.startTime,
        endTime: endTime || existing.endTime,
        defaultRoleId: defaultRoleId !== undefined ? defaultRoleId : existing.defaultRoleId,
        color: color || existing.color,
      });
      res.json(template);
    } catch (error: any) {
      if (error?.code === "23505") {
        return res.status(400).json({ error: "A shift template with this name already exists" });
      }
      res.status(500).json({ error: "Failed to update shift template" });
    }
  });

  // Delete shift template
  app.delete("/api/shift-templates/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const existing = await storage.getShiftTemplate(req.params.id);
      if (!existing || existing.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Shift template not found" });
      }
      await storage.deleteShiftTemplate(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete shift template" });
    }
  });

  // Get skill roles for the current logged-in employee (self)
  app.get("/api/my-skill-roles", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const skillRoles = await storage.getUserSkillRoles(req.session.userId);
      res.json(skillRoles);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch your skill roles" });
    }
  });

  // Get upcoming shifts for the current logged-in employee
  app.get("/api/my-shifts", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const shifts = await storage.getUpcomingShiftsForUser(req.session.userId);
      res.json(shifts);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch your upcoming shifts" });
    }
  });

  // Check if user has an active shift at a specific location (for clock-in validation)
  app.get("/api/my-active-shift/:locationId", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({ error: "Not authenticated" });
      }
      const activeShift = await storage.getActiveShiftForUser(req.session.userId, req.params.locationId);
      res.json({ hasActiveShift: !!activeShift, shift: activeShift });
    } catch (error) {
      res.status(500).json({ error: "Failed to check active shift" });
    }
  });

  // Get skill roles for a specific user
  app.get("/api/employees/:id/skill-roles", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const employee = await storage.getUser(req.params.id);
      if (!employee || employee.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Employee not found" });
      }
      const skillRoles = await storage.getUserSkillRoles(req.params.id);
      res.json(skillRoles);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch employee skill roles" });
    }
  });

  // Set skill roles for a user (replace all)
  app.put("/api/employees/:id/skill-roles", requireRole("tenant_admin"), async (req, res) => {
    try {
      const employee = await storage.getUser(req.params.id);
      if (!employee || employee.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Employee not found" });
      }
      const { skillRoleIds } = req.body;
      if (!Array.isArray(skillRoleIds)) {
        return res.status(400).json({ error: "skillRoleIds must be an array" });
      }
      await storage.setUserSkillRoles(req.params.id, skillRoleIds);
      const updatedRoles = await storage.getUserSkillRoles(req.params.id);
      res.json(updatedRoles);
    } catch (error) {
      res.status(500).json({ error: "Failed to update employee skill roles" });
    }
  });

  // ==================== SCHEDULER ROUTES (Admin/Manager) ====================

  // Get employees by tenant (for scheduler dropdown - includes all active employees)
  // NOTE: This route MUST be defined before /api/scheduler/:locationId to avoid route matching issues
  app.get("/api/scheduler/employees", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const employees = await storage.getManagersAndEmployeesByTenant(req.session.tenantId!);
      const activeEmployees = employees.filter(e => e.isActive && (e.role === "employee" || e.role === "manager"));
      res.json(activeEmployees.map(getSafeUser));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch employees" });
    }
  });

  // Get employees with their skill roles for drag-and-drop scheduler
  // NOTE: This route MUST be defined before /api/scheduler/:locationId to avoid route matching issues
  app.get("/api/scheduler/employees-with-skills", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const locationId = req.query.locationId as string | undefined;
      let tenantId = req.session.tenantId!;
      
      if (locationId) {
        const location = await storage.getLocation(locationId);
        if (!location || location.tenantId !== req.session.tenantId) {
          return res.status(404).json({ error: "Location not found" });
        }
        tenantId = location.tenantId;
      }
      
      const employeesWithSkills = await storage.getEmployeesWithSkillRoles(tenantId);
      res.json(employeesWithSkills.map(({ user, skillRoleIds }) => ({
        ...getSafeUser(user),
        skillRoleIds,
      })));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch employees with skills" });
    }
  });

  // Get schedules for a location within a date range
  app.get("/api/scheduler/:locationId", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const location = await storage.getLocation(req.params.locationId);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }

      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      const schedules = await storage.getSchedulesByLocationAndDateRange(
        req.params.locationId,
        new Date(startDate as string),
        new Date(endDate as string)
      );
      res.json(schedules);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch schedules" });
    }
  });

  // Get count of unpublished schedules for a location/week
  app.get("/api/scheduler/:locationId/unpublished-count", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const location = await storage.getLocation(req.params.locationId);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }

      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      const count = await storage.countUnpublishedSchedules(
        req.params.locationId,
        new Date(startDate as string),
        new Date(endDate as string)
      );
      res.json({ count });
    } catch (error) {
      res.status(500).json({ error: "Failed to count unpublished schedules" });
    }
  });

  // Create a new shift
  app.post("/api/scheduler/shifts", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const { locationId, userId, startTime, endTime, skillRoleId, notes, timezoneOffset } = req.body;

      // Validate location
      const location = await storage.getLocation(locationId);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }

      // Prevent scheduling shifts in the past
      const shiftDate = new Date(startTime);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const shiftDateOnly = new Date(shiftDate);
      shiftDateOnly.setHours(0, 0, 0, 0);
      if (shiftDateOnly < today) {
        return res.status(400).json({ error: "Cannot schedule shifts in the past" });
      }

      // Validate user if assigned
      if (userId) {
        const user = await storage.getUser(userId);
        if (!user || user.tenantId !== req.session.tenantId) {
          return res.status(404).json({ error: "Employee not found" });
        }

        // Check availability conflict (use timezone offset for proper local time comparison)
        const shiftStart = new Date(startTime);
        const shiftEnd = new Date(endTime);
        const conflict = await checkAvailabilityConflict(userId, shiftStart, shiftEnd, timezoneOffset || 0);
        if (conflict) {
          return res.status(400).json({ error: conflict });
        }

        // Check for overlapping shifts
        const overlapConflict = await checkShiftOverlap(userId, shiftStart, shiftEnd);
        if (overlapConflict) {
          return res.status(400).json({ error: overlapConflict });
        }

        // Check weekly hours limit
        const weeklyConflict = await checkWeeklyHoursLimit(userId, shiftStart, shiftEnd);
        if (weeklyConflict) {
          return res.status(400).json({ error: weeklyConflict });
        }
      }

      const schedule = await storage.createSchedule({
        tenantId: req.session.tenantId!,
        locationId,
        userId: userId || null,
        startTime: new Date(startTime),
        endTime: new Date(endTime),
        skillRoleId: skillRoleId || null,
        notes: notes || null,
        isPublished: false,
      });
      res.json(schedule);
    } catch (error) {
      res.status(500).json({ error: "Failed to create shift" });
    }
  });

  // Update a shift
  app.patch("/api/scheduler/shifts/:id", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const schedule = await storage.getSchedule(req.params.id);
      if (!schedule) {
        return res.status(404).json({ error: "Shift not found" });
      }

      // Validate tenant ownership via location
      const location = await storage.getLocation(schedule.locationId!);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Shift not found" });
      }

      const { userId, startTime, endTime, skillRoleId, notes, timezoneOffset } = req.body;
      const updates: any = {};

      // Prevent updating shift to a past date
      if (startTime) {
        const shiftDate = new Date(startTime);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const shiftDateOnly = new Date(shiftDate);
        shiftDateOnly.setHours(0, 0, 0, 0);
        if (shiftDateOnly < today) {
          return res.status(400).json({ error: "Cannot schedule shifts in the past" });
        }
      }

      if (userId !== undefined) {
        if (userId) {
          const user = await storage.getUser(userId);
          if (!user || user.tenantId !== req.session.tenantId) {
            return res.status(404).json({ error: "Employee not found" });
          }
        }
        updates.userId = userId || null;
      }

      if (startTime) updates.startTime = new Date(startTime);
      if (endTime) updates.endTime = new Date(endTime);
      if (skillRoleId !== undefined) updates.skillRoleId = skillRoleId || null;
      if (notes !== undefined) updates.notes = notes || null;

      // Check availability conflict for the final user/times
      const finalUserId = updates.userId !== undefined ? updates.userId : schedule.userId;
      const finalStartTime = updates.startTime || schedule.startTime;
      const finalEndTime = updates.endTime || schedule.endTime;
      
      if (finalUserId && finalStartTime && finalEndTime) {
        const conflict = await checkAvailabilityConflict(finalUserId, finalStartTime, finalEndTime, timezoneOffset || 0);
        if (conflict) {
          return res.status(400).json({ error: conflict });
        }

        // Check for overlapping shifts (exclude current schedule)
        const overlapConflict = await checkShiftOverlap(finalUserId, finalStartTime, finalEndTime, req.params.id);
        if (overlapConflict) {
          return res.status(400).json({ error: overlapConflict });
        }

        // Check weekly hours limit (exclude current schedule from calculation)
        const weeklyConflict = await checkWeeklyHoursLimit(finalUserId, finalStartTime, finalEndTime, req.params.id);
        if (weeklyConflict) {
          return res.status(400).json({ error: weeklyConflict });
        }
      }

      // Any edit resets publish status
      updates.isPublished = false;

      const updated = await storage.updateSchedule(req.params.id, updates);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update shift" });
    }
  });

  // Delete a shift
  app.delete("/api/scheduler/shifts/:id", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const schedule = await storage.getSchedule(req.params.id);
      if (!schedule) {
        return res.status(404).json({ error: "Shift not found" });
      }

      const location = await storage.getLocation(schedule.locationId!);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Shift not found" });
      }

      await storage.deleteSchedule(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete shift" });
    }
  });

  // Publish schedules for a location/week
  app.post("/api/scheduler/:locationId/publish", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const location = await storage.getLocation(req.params.locationId);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }

      const { startDate, endDate } = req.body;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "startDate and endDate are required" });
      }

      // Get all unpublished schedules in range
      const schedules = await storage.getSchedulesByLocationAndDateRange(
        req.params.locationId,
        new Date(startDate),
        new Date(endDate)
      );

      const unpublishedIds = schedules
        .filter(s => !s.isPublished)
        .map(s => s.id);

      await storage.publishSchedules(unpublishedIds);
      res.json({ published: unpublishedIds.length });
    } catch (error) {
      res.status(500).json({ error: "Failed to publish schedules" });
    }
  });

  // Get employee availability and location operating hours for scheduler
  app.get("/api/scheduler/:locationId/availability-data", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const location = await storage.getLocation(req.params.locationId);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }

      // Get operating hours for this location
      const operatingHours = await storage.getLocationOperatingHours(req.params.locationId);

      // Get all active employees and their availability
      const employees = await storage.getManagersAndEmployeesByTenant(req.session.tenantId!);
      const activeEmployees = employees.filter(e => e.isActive && (e.role === "employee" || e.role === "manager"));

      const employeeAvailability: Record<string, any[]> = {};
      for (const emp of activeEmployees) {
        employeeAvailability[emp.id] = await storage.getEmployeeAvailability(emp.id);
      }

      res.json({
        operatingHours,
        employeeAvailability,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch availability data" });
    }
  });

  // ==================== LOCATION OPERATING HOURS ROUTES ====================

  // Get operating hours for a location
  app.get("/api/locations/:id/operating-hours", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      const location = await storage.getLocation(req.params.id);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }
      const hours = await storage.getLocationOperatingHours(req.params.id);
      res.json(hours);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch operating hours" });
    }
  });

  // Set operating hours for a location (admin only)
  app.put("/api/locations/:id/operating-hours", requireRole("tenant_admin"), async (req, res) => {
    try {
      const location = await storage.getLocation(req.params.id);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }
      
      const { hours } = req.body;
      if (!Array.isArray(hours)) {
        return res.status(400).json({ error: "hours must be an array" });
      }
      
      // Validate and format hours data
      const formattedHours = hours.map((h: any) => ({
        locationId: req.params.id,
        dayOfWeek: h.dayOfWeek,
        isOpen: h.isOpen ?? true,
        openTime: h.openTime || null,
        closeTime: h.closeTime || null,
      }));
      
      const created = await storage.setLocationOperatingHours(req.params.id, formattedHours);
      res.json(created);
    } catch (error) {
      res.status(500).json({ error: "Failed to update operating hours" });
    }
  });

  // ==================== EMPLOYEE AVAILABILITY ROUTES ====================

  // Get availability for an employee
  app.get("/api/employees/:id/availability", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      const employee = await storage.getUser(req.params.id);
      if (!employee || employee.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      // Employees can only view their own availability
      if (req.session.role === "employee" && req.session.userId !== req.params.id) {
        return res.status(403).json({ error: "You can only view your own availability" });
      }
      
      const availability = await storage.getEmployeeAvailability(req.params.id);
      res.json(availability);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch availability" });
    }
  });

  // Set availability for an employee (permission-based)
  app.put("/api/employees/:id/availability", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      const employee = await storage.getUser(req.params.id);
      if (!employee || employee.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      // Get tenant settings for availability edit permission
      const tenant = await storage.getTenant(req.session.tenantId!);
      const permission = tenant?.availabilityEditPermission || "admin_only";
      
      // Check if current user can edit based on permission settings
      const canEdit = 
        req.session.role === "tenant_admin" ||
        (permission === "admin_manager" && req.session.role === "manager") ||
        (permission === "admin_manager_employee" && (req.session.role === "manager" || req.session.userId === req.params.id));
      
      if (!canEdit) {
        return res.status(403).json({ error: "You don't have permission to edit availability" });
      }
      
      const { availability } = req.body;
      if (!Array.isArray(availability)) {
        return res.status(400).json({ error: "availability must be an array" });
      }
      
      // Validate and format availability data
      const formattedAvailability = availability.map((a: any) => ({
        userId: req.params.id,
        dayOfWeek: a.dayOfWeek,
        isAvailable: a.isAvailable ?? true,
        startTime: a.startTime || null,
        endTime: a.endTime || null,
      }));
      
      const created = await storage.setEmployeeAvailability(req.params.id, formattedAvailability);
      res.json(created);
    } catch (error) {
      res.status(500).json({ error: "Failed to update availability" });
    }
  });

  // Get own availability (employee shortcut)
  app.get("/api/my-availability", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      const availability = await storage.getEmployeeAvailability(req.session.userId!);
      res.json(availability);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch your availability" });
    }
  });

  // Update own availability (employee shortcut)
  app.put("/api/my-availability", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      // Get tenant settings for availability edit permission
      const tenant = await storage.getTenant(req.session.tenantId!);
      const permission = tenant?.availabilityEditPermission || "admin_only";
      
      // Check if employee can edit their own availability
      const canEdit = 
        req.session.role === "tenant_admin" ||
        req.session.role === "manager" ||
        permission === "admin_manager_employee";
      
      if (!canEdit) {
        return res.status(403).json({ error: "You don't have permission to edit your own availability. Please contact your manager." });
      }
      
      const { availability } = req.body;
      if (!Array.isArray(availability)) {
        return res.status(400).json({ error: "availability must be an array" });
      }
      
      // Validate and format availability data
      const formattedAvailability = availability.map((a: any) => ({
        userId: req.session.userId!,
        dayOfWeek: a.dayOfWeek,
        isAvailable: a.isAvailable ?? true,
        startTime: a.startTime || null,
        endTime: a.endTime || null,
      }));
      
      const created = await storage.setEmployeeAvailability(req.session.userId!, formattedAvailability);
      res.json(created);
    } catch (error) {
      res.status(500).json({ error: "Failed to update your availability" });
    }
  });

  // ==================== TENANT SETTINGS ROUTES ====================

  // Update tenant settings (availability permission and weekly hours limit)
  app.patch("/api/tenant/settings", requireRole("tenant_admin"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }
      
      const { availabilityEditPermission, defaultWeeklyHoursLimit, currency } = req.body;
      
      const updateData: any = {};
      if (availabilityEditPermission && ["admin_only", "admin_manager", "admin_manager_employee"].includes(availabilityEditPermission)) {
        updateData.availabilityEditPermission = availabilityEditPermission;
      }
      if (typeof defaultWeeklyHoursLimit === "number" && defaultWeeklyHoursLimit > 0 && defaultWeeklyHoursLimit <= 168) {
        updateData.defaultWeeklyHoursLimit = defaultWeeklyHoursLimit;
      }
      if (currency && typeof currency === "string" && currency.length <= 10) {
        updateData.currency = currency;
      }
      
      const updated = await storage.updateTenant(req.session.tenantId, updateData);
      res.json(updated);
    } catch (error) {
      res.status(500).json({ error: "Failed to update tenant settings" });
    }
  });

  // Get tenant settings
  app.get("/api/tenant/settings", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }
      
      const tenant = await storage.getTenant(req.session.tenantId);
      if (!tenant) {
        return res.status(404).json({ error: "Tenant not found" });
      }
      
      res.json({
        availabilityEditPermission: tenant.availabilityEditPermission,
        defaultWeeklyHoursLimit: tenant.defaultWeeklyHoursLimit,
        currency: tenant.currency,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch tenant settings" });
    }
  });

  // ==================== EMPLOYEE ROUTES (Tenant Admin & Manager) ====================

  // Get employees for current tenant
  app.get("/api/employees", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }

      const employees = await storage.getUsersByTenant(req.session.tenantId);
      res.json(employees.map(emp => getSafeUser(emp)));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch employees" });
    }
  });

  // Get single employee
  app.get("/api/employees/:id", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const employee = await storage.getUser(req.params.id);
      if (!employee || employee.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      res.json(getSafeUser(employee));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch employee" });
    }
  });

  // Create employee
  app.post("/api/employees", requireRole("tenant_admin"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }

      const { 
        fullName, username, email, phone, 
        jobTitle, hourlyRate, maxWeeklyHours, 
        overtimeAllowed, canEditOwnTimesheets, canManageSchedules,
        password, role: requestedRole,
        hiringDate, profilePictureUrl, 
        identityDocumentType, identityDocumentNumber, identityDocumentUrl,
        managerViewScope
      } = req.body;

      if (!fullName || !username) {
        return res.status(400).json({ error: "Full name and username are required" });
      }
      
      // Determine role first for email validation
      let role: "employee" | "manager" = "employee";
      if (requestedRole === "manager" || canManageSchedules) {
        role = "manager";
      }
      
      // Email is required for manager/admin roles
      if ((role === "manager" || requestedRole === "tenant_admin") && !email) {
        return res.status(400).json({ error: "Email is required for Manager and Admin roles" });
      }
      
      // Check if username exists within this tenant
      const existing = await storage.getUserByTenantAndUsername(req.session.tenantId, username);
      if (existing) {
        return res.status(400).json({ error: "This username is already taken. Please choose a different username." });
      }

      // For managers: use default password "123456"
      // For employees: generate a PIN
      let pin: string | null = null;
      let hashedPin: string | null = null;
      let hashedPassword: string | null = null;
      const DEFAULT_MANAGER_PASSWORD = "123456";
      
      if (role === "manager") {
        // Managers get a default password
        hashedPassword = await hashPassword(DEFAULT_MANAGER_PASSWORD);
      } else {
        // Regular employees get a PIN
        pin = generatePin();
        hashedPin = await hashPin(pin);
      }

      const employee = await storage.createUser({
        tenantId: req.session.tenantId,
        username,
        fullName,
        email: email || null,
        phone: phone || null,
        pinHash: hashedPin,
        passwordHash: hashedPassword,
        role,
        isActive: true,
        jobTitle: jobTitle || null,
        hourlyRate: hourlyRate ? parseFloat(hourlyRate) : null,
        maxWeeklyHours: maxWeeklyHours ? parseFloat(maxWeeklyHours) : 40.0,
        overtimeAllowed: overtimeAllowed || false,
        canEditOwnTimesheets: canEditOwnTimesheets || false,
        canManageSchedules: role === "manager" ? true : (canManageSchedules || false),
        hiringDate: hiringDate ? new Date(hiringDate) : null,
        profilePictureUrl: profilePictureUrl || null,
        identityDocumentType: identityDocumentType || null,
        identityDocumentNumber: identityDocumentNumber || null,
        identityDocumentUrl: identityDocumentUrl || null,
        managerViewScope: role === "manager" ? (managerViewScope || "OWN_TEAM") : null,
      });

      // Create default 24-hour availability for all 7 days
      const daysOfWeek = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
      const defaultAvailability = daysOfWeek.map(day => ({
        userId: employee.id,
        dayOfWeek: day,
        isAvailable: true,
        startTime: "00:00",
        endTime: "23:59",
      }));
      await storage.setEmployeeAvailability(employee.id, defaultAvailability);

      // Return appropriate credentials based on role
      const response: any = { employee: getSafeUser(employee) };
      if (role === "manager") {
        response.defaultPassword = DEFAULT_MANAGER_PASSWORD;
        response.message = "Manager created with default password. They should change it after first login.";
      } else {
        response.generatedPin = pin;
      }
      
      res.status(201).json(response);
    } catch (error) {
      console.error("Create employee error:", error);
      res.status(500).json({ error: "Failed to create employee" });
    }
  });

  // Update employee
  app.patch("/api/employees/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const existing = await storage.getUser(req.params.id);
      if (!existing || existing.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Employee not found" });
      }

      const { 
        fullName, username, email, phone,
        jobTitle, hourlyRate, maxWeeklyHours,
        overtimeAllowed, canEditOwnTimesheets, canManageSchedules,
        isActive, password, regeneratePin, role: requestedRole,
        hiringDate, profilePictureUrl,
        identityDocumentType, identityDocumentNumber, identityDocumentUrl,
        managerViewScope, skillRoleIds
      } = req.body;

      const updates: any = {};
      
      // Determine new role for email validation
      let newRole = existing.role;
      if (requestedRole !== undefined) {
        newRole = requestedRole;
      } else if (canManageSchedules !== undefined) {
        newRole = canManageSchedules ? "manager" : "employee";
      }
      
      // Email validation for manager/admin roles
      const finalEmail = email !== undefined ? email : existing.email;
      if ((newRole === "manager" || newRole === "tenant_admin") && !finalEmail) {
        return res.status(400).json({ error: "Email is required for Manager and Admin roles" });
      }
      
      // Basic fields
      if (fullName !== undefined) updates.fullName = fullName;
      if (username !== undefined) {
        // Check if new username conflicts with another user in the tenant
        if (username !== existing.username) {
          const conflict = await storage.getUserByTenantAndUsername(req.session.tenantId!, username);
          if (conflict) {
            return res.status(400).json({ error: "Username already exists in this company" });
          }
        }
        updates.username = username;
      }
      if (email !== undefined) updates.email = email || null;
      if (phone !== undefined) updates.phone = phone || null;
      if (isActive !== undefined) updates.isActive = isActive;
      
      // Work role fields
      if (jobTitle !== undefined) updates.jobTitle = jobTitle || null;
      if (hourlyRate !== undefined) updates.hourlyRate = hourlyRate ? parseFloat(hourlyRate) : null;
      if (maxWeeklyHours !== undefined) updates.maxWeeklyHours = maxWeeklyHours ? parseFloat(maxWeeklyHours) : 40.0;
      if (overtimeAllowed !== undefined) updates.overtimeAllowed = overtimeAllowed;
      if (canEditOwnTimesheets !== undefined) updates.canEditOwnTimesheets = canEditOwnTimesheets;
      if (requestedRole !== undefined) {
        updates.role = requestedRole;
        if (requestedRole === "manager") {
          updates.canManageSchedules = true;
        }
      } else if (canManageSchedules !== undefined) {
        updates.canManageSchedules = canManageSchedules;
        updates.role = canManageSchedules ? "manager" : "employee";
      }
      
      // HR fields
      if (hiringDate !== undefined) updates.hiringDate = hiringDate ? new Date(hiringDate) : null;
      if (profilePictureUrl !== undefined) updates.profilePictureUrl = profilePictureUrl || null;
      if (identityDocumentType !== undefined) updates.identityDocumentType = identityDocumentType || null;
      if (identityDocumentNumber !== undefined) updates.identityDocumentNumber = identityDocumentNumber || null;
      if (identityDocumentUrl !== undefined) updates.identityDocumentUrl = identityDocumentUrl || null;
      if (managerViewScope !== undefined) updates.managerViewScope = managerViewScope || "OWN_TEAM";
      
      // Password update
      if (password) {
        updates.passwordHash = await hashPassword(password);
      }
      
      // Regenerate PIN if requested
      let newPin = null;
      if (regeneratePin) {
        newPin = generatePin();
        updates.pinHash = await hashPin(newPin);
      }

      const employee = await storage.updateUser(req.params.id, updates);
      
      // Update skill roles if provided
      if (Array.isArray(skillRoleIds)) {
        await storage.setUserSkillRoles(req.params.id, skillRoleIds);
      }
      
      const response: any = { employee: getSafeUser(employee!) };
      if (newPin) {
        response.generatedPin = newPin;
      }
      
      res.json(response);
    } catch (error) {
      res.status(500).json({ error: "Failed to update employee" });
    }
  });

  // Delete employee
  app.delete("/api/employees/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const existing = await storage.getUser(req.params.id);
      if (!existing || existing.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Employee not found" });
      }

      await storage.deleteUser(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete employee" });
    }
  });

  // ==================== TIME ENTRY ROUTES (Employee) ====================

  // Get current time entry status
  app.get("/api/time-entries/current", requireRole("employee"), async (req, res) => {
    try {
      const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
      
      if (!currentEntry) {
        return res.json({ status: "not_clocked_in", currentEntry: null });
      }

      res.json({ status: currentEntry.status, currentEntry });
    } catch (error) {
      res.status(500).json({ error: "Failed to get current status" });
    }
  });

  // Get recent time entries
  app.get("/api/time-entries/recent", requireRole("employee"), async (req, res) => {
    try {
      const entries = await storage.getTimeEntriesByUser(req.session.userId!, 10);
      res.json(entries);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch time entries" });
    }
  });

  // Get time entries for a specific employee (admin/manager view)
  app.get("/api/employees/:id/time-entries", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const employee = await storage.getUser(req.params.id);
      if (!employee || employee.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Employee not found" });
      }
      
      const limit = parseInt(req.query.limit as string) || 50;
      const entries = await storage.getTimeEntriesByUser(req.params.id, limit);
      
      // Enrich with location info
      const entriesWithLocation = await Promise.all(
        entries.map(async (entry) => {
          let location = null;
          if (entry.locationId) {
            location = await storage.getLocation(entry.locationId);
          }
          return { ...entry, location };
        })
      );
      
      res.json(entriesWithLocation);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch time entries" });
    }
  });

  // Get active time entries for tenant (admin/manager dashboard)
  app.get("/api/time-entries/active", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }
      const activeEntries = await storage.getActiveTimeEntriesForTenant(req.session.tenantId);
      res.json(activeEntries);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch active time entries" });
    }
  });

  // Clock in
  app.post("/api/time-entries/clock_in", requireRole("employee"), async (req, res) => {
    try {
      const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
      if (currentEntry) {
        return res.status(400).json({ error: "Already clocked in" });
      }

      const user = await storage.getUser(req.session.userId!);
      if (!user || !user.tenantId) {
        return res.status(400).json({ error: "User not found" });
      }

      const { latitude, longitude, locationId } = req.body;

      // Validate that employee has an active scheduled shift at the specified location
      if (!locationId) {
        return res.status(400).json({ error: "No location specified" });
      }

      const activeShift = await storage.getActiveShiftForUser(user.id, locationId);
      if (!activeShift) {
        return res.status(400).json({ 
          error: "No scheduled shift", 
          message: "You don't have a scheduled shift at this location right now" 
        });
      }

      const entry = await storage.createTimeEntry({
        tenantId: user.tenantId,
        userId: user.id,
        status: "clocked_in",
        clockInTime: new Date(),
        punchInLat: latitude ? parseFloat(latitude) : null,
        punchInLong: longitude ? parseFloat(longitude) : null,
        locationId: locationId,
      });

      res.status(201).json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to clock in" });
    }
  });

  // Clock out
  app.post("/api/time-entries/clock_out", requireRole("employee"), async (req, res) => {
    try {
      const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
      if (!currentEntry) {
        return res.status(400).json({ error: "Not clocked in" });
      }

      const entry = await storage.updateTimeEntry(currentEntry.id, {
        clockOutTime: new Date(),
        status: "clocked_out",
      });

      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to clock out" });
    }
  });

  // Start break
  app.post("/api/time-entries/start_break", requireRole("employee"), async (req, res) => {
    try {
      const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
      if (!currentEntry || currentEntry.status !== "clocked_in") {
        return res.status(400).json({ error: "Must be clocked in to start break" });
      }

      const entry = await storage.updateTimeEntry(currentEntry.id, {
        breakStart: new Date(),
        status: "on_break",
      });

      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to start break" });
    }
  });

  // End break
  app.post("/api/time-entries/end_break", requireRole("employee"), async (req, res) => {
    try {
      const currentEntry = await storage.getCurrentTimeEntry(req.session.userId!);
      if (!currentEntry || currentEntry.status !== "on_break") {
        return res.status(400).json({ error: "Must be on break to end break" });
      }

      const entry = await storage.updateTimeEntry(currentEntry.id, {
        breakEnd: new Date(),
        status: "clocked_in",
      });

      res.json(entry);
    } catch (error) {
      res.status(500).json({ error: "Failed to end break" });
    }
  });

  // ==================== LOCATION ROUTES (Tenant Admin + Manager View) ====================

  // Get all locations for tenant (employees need this for clock-in, managers can view, admins can edit)
  app.get("/api/locations", requireRole("tenant_admin", "manager", "employee"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }
      const locations = await storage.getLocationsByTenant(req.session.tenantId);
      res.json(locations);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch locations" });
    }
  });

  // Get single location (managers can view, admins can edit)
  app.get("/api/locations/:id", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const location = await storage.getLocation(req.params.id);
      if (!location || location.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }
      res.json(location);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch location" });
    }
  });

  // Create location
  app.post("/api/locations", requireRole("tenant_admin"), async (req, res) => {
    try {
      if (!req.session.tenantId) {
        return res.status(400).json({ error: "No tenant associated" });
      }

      const { name, address, latitude, longitude, radius } = req.body;

      if (!name || latitude === undefined || longitude === undefined) {
        return res.status(400).json({ error: "Name, latitude, and longitude are required" });
      }

      const location = await storage.createLocation({
        tenantId: req.session.tenantId,
        name,
        address: address || null,
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        radius: radius || 50,
      });

      res.status(201).json(location);
    } catch (error) {
      console.error("Create location error:", error);
      res.status(500).json({ error: "Failed to create location" });
    }
  });

  // Update location
  app.patch("/api/locations/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const existing = await storage.getLocation(req.params.id);
      if (!existing || existing.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }

      const { name, address, latitude, longitude, radius } = req.body;
      const updates: any = {};
      if (name !== undefined) updates.name = name;
      if (address !== undefined) updates.address = address;
      if (latitude !== undefined) updates.latitude = parseFloat(latitude);
      if (longitude !== undefined) updates.longitude = parseFloat(longitude);
      if (radius !== undefined) updates.radius = radius;

      const location = await storage.updateLocation(req.params.id, updates);
      res.json(location);
    } catch (error) {
      res.status(500).json({ error: "Failed to update location" });
    }
  });

  // Delete location
  app.delete("/api/locations/:id", requireRole("tenant_admin"), async (req, res) => {
    try {
      const existing = await storage.getLocation(req.params.id);
      if (!existing || existing.tenantId !== req.session.tenantId) {
        return res.status(404).json({ error: "Location not found" });
      }

      await storage.deleteLocation(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete location" });
    }
  });

  // Get locations for employee (their scheduled location)
  app.get("/api/employee/locations", requireRole("employee"), async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user || !user.tenantId) {
        return res.status(400).json({ error: "User not found" });
      }
      const locations = await storage.getLocationsByTenant(user.tenantId);
      res.json(locations);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch locations" });
    }
  });

  // =========================================
  // Reports API endpoints
  // =========================================

  // Get report data for a date range
  app.get("/api/reports/data", requireRole("tenant_admin", "manager"), async (req, res) => {
    try {
      const tenantId = req.session.tenantId;
      if (!tenantId) {
        return res.status(400).json({ error: "Tenant not found" });
      }

      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: "Start date and end date are required" });
      }

      const start = new Date(startDate as string);
      const end = new Date(endDate as string);
      end.setHours(23, 59, 59, 999);

      const [timeEntriesData, schedulesData, skillRolesData, employees] = await Promise.all([
        storage.getTimeEntriesForDateRange(tenantId, start, end),
        storage.getSchedulesForDateRange(tenantId, start, end),
        storage.getSkillRolesByTenant(tenantId),
        storage.getManagersAndEmployeesByTenant(tenantId),
      ]);

      // Calculate scheduled hours per day
      const scheduledHoursByDay: Record<string, number> = {};
      const actualHoursByDay: Record<string, number> = {};
      const scheduledClockInsByDay: Record<string, number> = {};
      const actualClockInsByDay: Record<string, number> = {};
      const onTimeArrivals: { userId: string; fullName: string; scheduledStart: Date; actualStart: Date; difference: number }[] = [];
      const laborBySkill: Record<string, { skillName: string; color: string; scheduledHours: number; actualHours: number }> = {};

      // Process schedules (only published)
      for (const schedule of schedulesData) {
        if (!schedule.isPublished) continue;

        const dayKey = schedule.startTime.toISOString().split('T')[0];
        const hoursScheduled = (schedule.endTime.getTime() - schedule.startTime.getTime()) / (1000 * 60 * 60);

        scheduledHoursByDay[dayKey] = (scheduledHoursByDay[dayKey] || 0) + hoursScheduled;
        scheduledClockInsByDay[dayKey] = (scheduledClockInsByDay[dayKey] || 0) + 1;

        // Track labor by skill
        if (schedule.skillRoleId && schedule.skillRole) {
          if (!laborBySkill[schedule.skillRoleId]) {
            laborBySkill[schedule.skillRoleId] = {
              skillName: schedule.skillRole.name,
              color: schedule.skillRole.color || '#6366f1',
              scheduledHours: 0,
              actualHours: 0,
            };
          }
          laborBySkill[schedule.skillRoleId].scheduledHours += hoursScheduled;
        }
      }

      // Process time entries
      for (const entry of timeEntriesData) {
        const dayKey = entry.clockInTime.toISOString().split('T')[0];
        actualClockInsByDay[dayKey] = (actualClockInsByDay[dayKey] || 0) + 1;

        if (entry.clockOutTime) {
          let hoursWorked = (entry.clockOutTime.getTime() - entry.clockInTime.getTime()) / (1000 * 60 * 60);
          
          // Subtract break time if any
          if (entry.breakStart && entry.breakEnd) {
            const breakHours = (entry.breakEnd.getTime() - entry.breakStart.getTime()) / (1000 * 60 * 60);
            hoursWorked -= breakHours;
          }

          actualHoursByDay[dayKey] = (actualHoursByDay[dayKey] || 0) + Math.max(0, hoursWorked);
        }

        // Check for on-time arrival by matching with schedules
        const matchingSchedule = schedulesData.find(s => 
          s.userId === entry.userId &&
          s.isPublished &&
          s.startTime.toISOString().split('T')[0] === dayKey
        );

        if (matchingSchedule) {
          const difference = (entry.clockInTime.getTime() - matchingSchedule.startTime.getTime()) / (1000 * 60); // in minutes
          onTimeArrivals.push({
            userId: entry.userId,
            fullName: entry.user.fullName,
            scheduledStart: matchingSchedule.startTime,
            actualStart: entry.clockInTime,
            difference: Math.round(difference),
          });

          // Add actual hours to skill if matched
          if (matchingSchedule.skillRoleId && entry.clockOutTime) {
            let hoursWorked = (entry.clockOutTime.getTime() - entry.clockInTime.getTime()) / (1000 * 60 * 60);
            if (entry.breakStart && entry.breakEnd) {
              const breakHours = (entry.breakEnd.getTime() - entry.breakStart.getTime()) / (1000 * 60 * 60);
              hoursWorked -= breakHours;
            }
            if (laborBySkill[matchingSchedule.skillRoleId]) {
              laborBySkill[matchingSchedule.skillRoleId].actualHours += Math.max(0, hoursWorked);
            }
          }
        }
      }

      // Calculate on-time stats
      const totalArrivals = onTimeArrivals.length;
      const onTimeCount = onTimeArrivals.filter(a => a.difference <= 5).length; // within 5 minutes
      const earlyCount = onTimeArrivals.filter(a => a.difference < -5).length; // more than 5 min early
      const lateCount = onTimeArrivals.filter(a => a.difference > 5).length; // more than 5 min late

      res.json({
        scheduledHoursByDay,
        actualHoursByDay,
        scheduledClockInsByDay,
        actualClockInsByDay,
        onTimeStats: {
          total: totalArrivals,
          onTime: onTimeCount,
          early: earlyCount,
          late: lateCount,
          onTimePercentage: totalArrivals > 0 ? Math.round((onTimeCount / totalArrivals) * 100) : 0,
        },
        onTimeArrivals: onTimeArrivals.slice(0, 50), // Limit to 50 most recent
        laborBySkill: Object.values(laborBySkill),
        summary: {
          totalScheduledHours: Object.values(scheduledHoursByDay).reduce((a, b) => a + b, 0),
          totalActualHours: Object.values(actualHoursByDay).reduce((a, b) => a + b, 0),
          totalScheduledShifts: Object.values(scheduledClockInsByDay).reduce((a, b) => a + b, 0),
          totalActualClockIns: Object.values(actualClockInsByDay).reduce((a, b) => a + b, 0),
          totalEmployees: employees.length,
        },
      });
    } catch (error) {
      console.error("Error fetching report data:", error);
      res.status(500).json({ error: "Failed to fetch report data" });
    }
  });

  return httpServer;
}
