import crypto from "crypto";

/**
 * WebAuthn configuration constants
 */
export const RP_NAME = "PunchPlex";
export const RP_ID = process.env.REPL_SLUG 
  ? `${process.env.REPL_SLUG}.${process.env.REPL_OWNER?.toLowerCase()}.repl.co` 
  : "localhost";
export const RP_ORIGIN = process.env.REPLIT_DEV_DOMAIN 
  ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
  : `http://localhost:5000`;

interface ChallengeData {
  challenge: string;
  userId: string;
  tenantId: string | null;
  expires: number;
}

/**
 * In-memory storage for WebAuthn challenges (expires after 5 minutes)
 * Keyed by a random token that is returned to the client
 */
const webauthnChallenges = new Map<string, ChallengeData>();

/**
 * Generates a unique challenge token
 */
export function generateChallengeToken(): string {
  return crypto.randomUUID();
}

/**
 * Stores a WebAuthn challenge with expiration
 */
export function storeChallenge(
  token: string, 
  challenge: string, 
  userId: string, 
  tenantId: string | null
): void {
  webauthnChallenges.set(token, { 
    challenge, 
    userId,
    tenantId,
    expires: Date.now() + 5 * 60 * 1000 
  });
}

/**
 * Retrieves and deletes a WebAuthn challenge
 */
export function getAndDeleteChallenge(
  token: string
): { challenge: string; userId: string; tenantId: string | null } | undefined {
  const data = webauthnChallenges.get(token);
  if (!data || data.expires < Date.now()) {
    webauthnChallenges.delete(token);
    return undefined;
  }
  webauthnChallenges.delete(token);
  return { challenge: data.challenge, userId: data.userId, tenantId: data.tenantId };
}
