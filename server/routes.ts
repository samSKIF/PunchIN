import type { Express } from "express";
import { type Server } from "http";
import session from "express-session";
import pgSession from "connect-pg-simple";
import pg from "pg";
import { storage } from "./storage";
import { requireRole } from "./auth";
import { errorHandler } from "./middleware/errorHandler";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { apiLimiter } from "./routes/middleware";

import schedulerRouter from "./routes/scheduler";
import authRouter from "./routes/auth";
import employeesRouter from "./routes/employees";
import tenantsRouter, { tenantSettingsRouter } from "./routes/tenants";
import skillsRouter from "./routes/skills";
import locationsRouter from "./routes/locations";
import timeEntriesRouter from "./routes/time-entries";
import reportsRouter from "./routes/reports";
import shiftTemplatesRouter from "./microservices/shift-templates/routes";
import staffingPlanRouter from "./microservices/staffing-plan/routes";

const PostgresStore = pgSession(session);
const sessionPool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  app.use(
    session({
      store: new PostgresStore({
        pool: sessionPool,
        tableName: "session",
        createTableIfMissing: true,
      }),
      secret: process.env.SESSION_SECRET || "workpunch-session-secret-change-in-production",
      resave: false,
      saveUninitialized: false,
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000,
        sameSite: "lax",
      },
    })
  );

  registerObjectStorageRoutes(app);
  app.use("/api", apiLimiter);

  app.use("/api/scheduler", schedulerRouter);
  app.use("/api/auth", authRouter);
  app.use("/api", employeesRouter);
  app.use("/api/tenants", tenantsRouter);
  app.use("/api/tenant", tenantSettingsRouter);
  app.use("/api", skillsRouter);
  app.use("/api/locations", locationsRouter);
  app.use("/api/time-entries", timeEntriesRouter);
  app.use("/api/reports", reportsRouter);
  app.use("/api/shift-templates", shiftTemplatesRouter);
  app.use("/api/staffing-plan", staffingPlanRouter);

  app.get("/api/employee/locations", requireRole("employee"), async (req, res) => {
    try {
      const user = await storage.getUser(req.session.userId!);
      if (!user || !user.tenantId) {
        return res.status(400).json({ error: "User not found" });
      }
      res.json(await storage.getLocationsByTenant(user.tenantId));
    } catch {
      res.status(500).json({ error: "Failed to fetch locations" });
    }
  });

  app.use(errorHandler);

  return httpServer;
}
