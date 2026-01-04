import { Router, Request, Response } from "express";
import { z } from "zod";
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from "@simplewebauthn/server";
import type { AuthenticatorTransportFuture } from "@simplewebauthn/types";
import { storage } from "../storage";
import { verifyPassword, verifyPin, requireAuth, getSafeUser } from "../auth";
import { adminLoginSchema, employeeLoginSchema, employeePasswordLoginSchema, superAdminLoginSchema } from "@shared/schema";
import { authLimiter } from "./middleware";
import { RP_NAME, RP_ID, RP_ORIGIN, storeChallenge, getAndDeleteChallenge, generateChallengeToken } from "./webauthn-helpers";

const router = Router();

function setSession(req: Request, user: { id: string; role: string; tenantId: string | null }) {
  req.session.userId = user.id;
  req.session.role = user.role as "super_admin" | "tenant_admin" | "manager" | "employee";
  req.session.tenantId = user.tenantId;
}

router.get("/session", async (req: Request, res: Response) => {
  if (!req.session.userId) return res.status(401).json({ user: null });
  const user = await storage.getUser(req.session.userId);
  if (!user) { req.session.destroy(() => {}); return res.status(401).json({ user: null }); }
  const tenant = user.tenantId ? await storage.getTenant(user.tenantId) : null;
  res.json({ user: getSafeUser(user), tenant });
});

router.post("/login/super-admin", authLimiter, async (req: Request, res: Response) => {
  try {
    const data = superAdminLoginSchema.parse(req.body);
    const user = await storage.getUserByUsername(data.username);
    if (!user?.passwordHash || !(await verifyPassword(data.password, user.passwordHash))) return res.status(401).json({ error: "Invalid credentials" });
    if (user.role !== "super_admin") return res.status(403).json({ error: "Super admin access required" });
    if (!user.isActive) return res.status(403).json({ error: "Account is inactive" });
    setSession(req, user);
    res.json({ user: getSafeUser(user) });
  } catch (e) { res.status(e instanceof z.ZodError ? 400 : 500).json({ error: e instanceof z.ZodError ? "Invalid request data" : "Login failed" }); }
});

router.post("/login/admin", authLimiter, async (req: Request, res: Response) => {
  try {
    const data = adminLoginSchema.parse(req.body);
    const user = await storage.getUserByEmail(data.email);
    if (!user?.passwordHash || !(await verifyPassword(data.password, user.passwordHash))) return res.status(401).json({ error: "Invalid credentials" });
    if (user.role !== "tenant_admin" && user.role !== "manager") return res.status(403).json({ error: "Admin access required" });
    if (!user.isActive) return res.status(403).json({ error: "Account is inactive" });
    const tenant = user.tenantId ? await storage.getTenant(user.tenantId) : null;
    setSession(req, user);
    res.json({ user: getSafeUser(user), tenant });
  } catch (e) { res.status(e instanceof z.ZodError ? 400 : 500).json({ error: e instanceof z.ZodError ? "Invalid request data" : "Login failed" }); }
});

router.post("/login/employee", authLimiter, async (req: Request, res: Response) => {
  try {
    const data = employeeLoginSchema.parse(req.body);
    const tenant = await storage.getTenantByCompanyCode(data.companyCode);
    if (!tenant) return res.status(401).json({ error: "Invalid company code, username or PIN. Please try again." });
    const user = await storage.getUserByTenantAndUsername(tenant.id, data.username);
    if (!user?.pinHash || !(await verifyPin(data.pin, user.pinHash))) return res.status(401).json({ error: "Invalid company code, username or PIN. Please try again." });
    if (!user.isActive) return res.status(403).json({ error: "Account is inactive" });
    setSession(req, user);
    res.json({ user: getSafeUser(user), tenant });
  } catch (e) { res.status(e instanceof z.ZodError ? 400 : 500).json({ error: e instanceof z.ZodError ? "Invalid request data" : "Login failed" }); }
});

router.post("/login/employee-password", authLimiter, async (req: Request, res: Response) => {
  try {
    const data = employeePasswordLoginSchema.parse(req.body);
    const tenant = await storage.getTenantByCompanyCode(data.companyCode);
    if (!tenant) return res.status(401).json({ error: "Invalid company code, username or password. Please try again." });
    const user = await storage.getUserByTenantAndUsername(tenant.id, data.username);
    if (!user?.passwordHash || !(await verifyPassword(data.password, user.passwordHash))) return res.status(401).json({ error: "Invalid company code, username or password. Please try again." });
    if (!user.isActive) return res.status(403).json({ error: "Account is inactive" });
    setSession(req, user);
    res.json({ user: getSafeUser(user), tenant });
  } catch (e) { res.status(e instanceof z.ZodError ? 400 : 500).json({ error: e instanceof z.ZodError ? "Invalid request data" : "Login failed" }); }
});

router.post("/check-methods", authLimiter, async (req: Request, res: Response) => {
  try {
    const { companyCode, username } = req.body;
    if (!companyCode || !username) return res.status(400).json({ error: "Company code and username are required" });
    const tenant = await storage.getTenantByCompanyCode(companyCode);
    if (!tenant) return res.json({ hasPin: false, hasPassword: false, hasWebauthn: false });
    const user = await storage.getUserByTenantAndUsername(tenant.id, username);
    if (!user) return res.json({ hasPin: false, hasPassword: false, hasWebauthn: false });
    const hasWebauthn = await storage.hasUserWebauthnCredentials(user.id);
    res.json({ hasPin: !!user.pinHash, hasPassword: !!user.passwordHash, hasWebauthn });
  } catch { res.status(500).json({ error: "Failed to check auth methods" }); }
});

router.post("/webauthn/register/begin", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = await storage.getUser(req.session.userId!);
    if (!user) return res.status(401).json({ error: "User not found" });
    const existingCreds = await storage.getWebauthnCredentialsByUser(user.id);
    const options = await generateRegistrationOptions({
      rpName: RP_NAME, rpID: RP_ID, userID: new TextEncoder().encode(user.id),
      userName: user.username, userDisplayName: user.fullName, attestationType: "none",
      excludeCredentials: existingCreds.map(c => ({ id: c.credentialId, type: "public-key" as const, transports: c.transports ? JSON.parse(c.transports) as AuthenticatorTransportFuture[] : undefined })),
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
    });
    const challengeToken = generateChallengeToken();
    storeChallenge(challengeToken, options.challenge, user.id, user.tenantId);
    res.json({ ...options, challengeToken });
  } catch { res.status(500).json({ error: "Failed to start registration" }); }
});

router.post("/webauthn/register/finish", requireAuth, async (req: Request, res: Response) => {
  try {
    const user = await storage.getUser(req.session.userId!);
    if (!user) return res.status(401).json({ error: "User not found" });
    const { credential, deviceName, challengeToken } = req.body;
    if (!credential || !challengeToken) return res.status(400).json({ error: "Credential response and challenge token required" });
    const challengeData = getAndDeleteChallenge(challengeToken);
    if (!challengeData) return res.status(400).json({ error: "Registration session expired. Please try again." });
    if (challengeData.userId !== user.id) return res.status(403).json({ error: "Invalid registration session" });
    const verification = await verifyRegistrationResponse({ response: credential, expectedChallenge: challengeData.challenge, expectedOrigin: RP_ORIGIN, expectedRPID: RP_ID });
    if (!verification.verified || !verification.registrationInfo) return res.status(400).json({ error: "Verification failed" });
    const { credential: regCred, credentialDeviceType } = verification.registrationInfo;
    await storage.createWebauthnCredential({ userId: user.id, credentialId: regCred.id, publicKey: Buffer.from(regCred.publicKey).toString("base64"), counter: regCred.counter, deviceType: credentialDeviceType, transports: credential.response.transports ? JSON.stringify(credential.response.transports) : null, deviceName: deviceName || "Unknown Device" });
    res.json({ success: true });
  } catch { res.status(500).json({ error: "Failed to complete registration" }); }
});

router.post("/webauthn/authenticate/begin", async (req: Request, res: Response) => {
  try {
    const { companyCode, username } = req.body;
    if (!companyCode || !username) return res.status(400).json({ error: "Company code and username are required" });
    const tenant = await storage.getTenantByCompanyCode(companyCode);
    if (!tenant) return res.status(401).json({ error: "Invalid credentials" });
    const user = await storage.getUserByTenantAndUsername(tenant.id, username);
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const creds = await storage.getWebauthnCredentialsByUser(user.id);
    if (creds.length === 0) return res.status(400).json({ error: "No biometric credentials registered" });
    const options = await generateAuthenticationOptions({ rpID: RP_ID, allowCredentials: creds.map(c => ({ id: c.credentialId, type: "public-key" as const, transports: c.transports ? JSON.parse(c.transports) as AuthenticatorTransportFuture[] : undefined })), userVerification: "required" });
    const challengeToken = generateChallengeToken();
    storeChallenge(challengeToken, options.challenge, user.id, tenant.id);
    res.json({ ...options, challengeToken });
  } catch { res.status(500).json({ error: "Failed to start authentication" }); }
});

router.post("/webauthn/authenticate/finish", async (req: Request, res: Response) => {
  try {
    const { credential, challengeToken } = req.body;
    if (!credential || !challengeToken) return res.status(400).json({ error: "Credential and challenge token required" });
    const challengeData = getAndDeleteChallenge(challengeToken);
    if (!challengeData) return res.status(400).json({ error: "Authentication session expired. Please try again." });
    const user = await storage.getUser(challengeData.userId);
    if (!user) return res.status(401).json({ error: "User not found" });
    const storedCred = await storage.getWebauthnCredentialByCredentialId(credential.id);
    if (!storedCred || storedCred.userId !== user.id) return res.status(401).json({ error: "Invalid credential" });
    const verification = await verifyAuthenticationResponse({ response: credential, expectedChallenge: challengeData.challenge, expectedOrigin: RP_ORIGIN, expectedRPID: RP_ID, credential: { id: storedCred.credentialId, publicKey: Buffer.from(storedCred.publicKey, "base64"), counter: storedCred.counter, transports: storedCred.transports ? JSON.parse(storedCred.transports) : undefined } });
    if (!verification.verified) return res.status(401).json({ error: "Authentication failed" });
    await storage.updateWebauthnCredentialCounter(storedCred.id, verification.authenticationInfo.newCounter);
    if (!user.isActive) return res.status(403).json({ error: "Account is inactive" });
    const tenant = user.tenantId ? await storage.getTenant(user.tenantId) : null;
    setSession(req, user);
    res.json({ user: getSafeUser(user), tenant });
  } catch { res.status(500).json({ error: "Authentication failed" }); }
});

router.get("/webauthn/credentials", requireAuth, async (req: Request, res: Response) => {
  try {
    const creds = await storage.getWebauthnCredentialsByUser(req.session.userId!);
    res.json(creds.map(c => ({ id: c.id, deviceName: c.deviceName, deviceType: c.deviceType, lastUsedAt: c.lastUsedAt, createdAt: c.createdAt })));
  } catch { res.status(500).json({ error: "Failed to fetch credentials" }); }
});

router.delete("/webauthn/credentials/:id", requireAuth, async (req: Request, res: Response) => {
  try {
    const cred = await storage.getWebauthnCredentialByCredentialId(req.params.id);
    if (!cred) {
      const userCreds = await storage.getWebauthnCredentialsByUser(req.session.userId!);
      const found = userCreds.find(c => c.id === req.params.id);
      if (!found) return res.status(404).json({ error: "Credential not found" });
      if (found.userId !== req.session.userId) return res.status(403).json({ error: "Cannot delete another user's credential" });
      await storage.deleteWebauthnCredential(found.id);
      return res.json({ success: true });
    }
    if (cred.userId !== req.session.userId) return res.status(403).json({ error: "Cannot delete another user's credential" });
    await storage.deleteWebauthnCredential(cred.id);
    res.json({ success: true });
  } catch { res.status(500).json({ error: "Failed to delete credential" }); }
});

router.post("/logout", (req: Request, res: Response) => {
  req.session.destroy((err) => { err ? res.status(500).json({ error: "Logout failed" }) : res.json({ success: true }); });
});

export default router;
