/**
 * WebAuthn Credential Storage Operations
 * @module storage/webauthn
 */
import { webauthnCredentials, type WebauthnCredential, type InsertWebauthnCredential } from "@shared/schema";
import { db } from "../db";
import { eq, desc } from "drizzle-orm";

/**
 * Get all WebAuthn credentials for a user
 */
export async function getWebauthnCredentialsByUser(userId: string): Promise<WebauthnCredential[]> {
  return db.select().from(webauthnCredentials)
    .where(eq(webauthnCredentials.userId, userId))
    .orderBy(desc(webauthnCredentials.createdAt));
}

/**
 * Get a WebAuthn credential by credential ID
 */
export async function getWebauthnCredentialByCredentialId(credentialId: string): Promise<WebauthnCredential | undefined> {
  const [credential] = await db.select().from(webauthnCredentials)
    .where(eq(webauthnCredentials.credentialId, credentialId));
  return credential || undefined;
}

/**
 * Create a new WebAuthn credential
 */
export async function createWebauthnCredential(credential: InsertWebauthnCredential): Promise<WebauthnCredential> {
  const [created] = await db.insert(webauthnCredentials).values(credential).returning();
  return created;
}

/**
 * Update the counter for a WebAuthn credential
 */
export async function updateWebauthnCredentialCounter(id: string, counter: number): Promise<void> {
  await db.update(webauthnCredentials)
    .set({ counter, lastUsedAt: new Date() })
    .where(eq(webauthnCredentials.id, id));
}

/**
 * Delete a WebAuthn credential
 */
export async function deleteWebauthnCredential(id: string): Promise<boolean> {
  await db.delete(webauthnCredentials).where(eq(webauthnCredentials.id, id));
  return true;
}

/**
 * Check if a user has any WebAuthn credentials
 */
export async function hasUserWebauthnCredentials(userId: string): Promise<boolean> {
  const creds = await db.select({ id: webauthnCredentials.id })
    .from(webauthnCredentials)
    .where(eq(webauthnCredentials.userId, userId))
    .limit(1);
  return creds.length > 0;
}
