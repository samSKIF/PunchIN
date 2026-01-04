import { Router, Request, Response } from "express";
import { z } from "zod";
import { storage } from "../storage";
import { hashPassword, requireRole, getSafeUser } from "../auth";
import type { TenantSettingsUpdateData } from "@shared/api-types";

const router = Router();
const settingsRouter = Router();

const updateTenantSchema = z.object({
  name: z.string().min(1, "Company name is required"),
  subscriptionStatus: z.enum(["active", "trial", "suspended", "cancelled"]),
});

const updateTenantAdminSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(6, "Password must be at least 6 characters").optional().or(z.literal("")),
  fullName: z.string().min(1, "Full name is required"),
});

router.get("/by-code/:companyCode", async (req: Request, res: Response) => {
  try {
    const { companyCode } = req.params;
    const tenant = await storage.getTenantByCompanyCode(companyCode.toUpperCase());
    if (!tenant) {
      return res.status(404).json({ error: "Company not found" });
    }
    res.json({ id: tenant.id, name: tenant.name, companyCode: tenant.companyCode });
  } catch {
    res.status(500).json({ error: "Failed to fetch company info" });
  }
});

router.get("/", requireRole("super_admin"), async (_req: Request, res: Response) => {
  try {
    res.json(await storage.getAllTenants());
  } catch {
    res.status(500).json({ error: "Failed to fetch tenants" });
  }
});

router.post("/", requireRole("super_admin"), async (req: Request, res: Response) => {
  try {
    const { name, companyCode, subscriptionStatus, adminEmail, adminPassword, adminFullName } = req.body;
    if (!companyCode) return res.status(400).json({ error: "Company code is required" });
    if (!adminEmail) return res.status(400).json({ error: "Admin email is required" });

    const existingTenant = await storage.getTenantByCompanyCode(companyCode);
    if (existingTenant) return res.status(400).json({ error: "Company code already exists" });

    const existingUser = await storage.getUserByEmail(adminEmail);
    if (existingUser) return res.status(400).json({ error: "Email is already in use" });

    const tenant = await storage.createTenant({
      name,
      companyCode,
      subscriptionStatus: subscriptionStatus || "trial",
    });

    const hashedPassword = await hashPassword(adminPassword);
    const adminUser = await storage.createUser({
      tenantId: tenant.id,
      username: adminEmail.split("@")[0],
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

router.get("/:id/admin", requireRole("super_admin"), async (req: Request, res: Response) => {
  try {
    const admin = await storage.getTenantAdmin(req.params.id);
    if (!admin) return res.status(404).json({ error: "Tenant admin not found" });
    res.json(getSafeUser(admin));
  } catch {
    res.status(500).json({ error: "Failed to fetch tenant admin" });
  }
});

router.patch("/:id", requireRole("super_admin"), async (req: Request, res: Response) => {
  try {
    const data = updateTenantSchema.parse(req.body);
    const updated = await storage.updateTenant(req.params.id, {
      name: data.name,
      subscriptionStatus: data.subscriptionStatus,
    });
    if (!updated) return res.status(404).json({ error: "Tenant not found" });
    res.json(updated);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid request data", details: error.errors });
    }
    res.status(500).json({ error: "Failed to update tenant" });
  }
});

router.patch("/:id/admin", requireRole("super_admin"), async (req: Request, res: Response) => {
  try {
    const data = updateTenantAdminSchema.parse(req.body);
    const admin = await storage.getTenantAdmin(req.params.id);
    if (!admin) return res.status(404).json({ error: "Tenant admin not found" });

    const updateData: { email?: string; passwordHash?: string; fullName?: string } = {};

    if (data.email && data.email !== admin.email) {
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
    if (!updated) return res.status(500).json({ error: "Failed to update admin" });
    res.json(getSafeUser(updated));
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid request data", details: error.errors });
    }
    console.error("Update tenant admin error:", error);
    res.status(500).json({ error: "Failed to update tenant admin" });
  }
});

settingsRouter.patch("/settings", requireRole("tenant_admin"), async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });

    const { availabilityEditPermission, defaultWeeklyHoursLimit, currency } = req.body;
    const updateData: TenantSettingsUpdateData = {};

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
  } catch {
    res.status(500).json({ error: "Failed to update tenant settings" });
  }
});

settingsRouter.get("/settings", requireRole("tenant_admin", "manager", "employee"), async (req: Request, res: Response) => {
  try {
    if (!req.session.tenantId) return res.status(400).json({ error: "No tenant associated" });

    const tenant = await storage.getTenant(req.session.tenantId);
    if (!tenant) return res.status(404).json({ error: "Tenant not found" });

    res.json({
      availabilityEditPermission: tenant.availabilityEditPermission,
      defaultWeeklyHoursLimit: tenant.defaultWeeklyHoursLimit,
      currency: tenant.currency,
    });
  } catch {
    res.status(500).json({ error: "Failed to fetch tenant settings" });
  }
});

export default router;
export { settingsRouter as tenantSettingsRouter };
