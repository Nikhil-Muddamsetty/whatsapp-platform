import { EncryptJWT, jwtDecrypt } from "jose";
import { z } from "zod";
import { roles } from "./roles";

/**
 * Encrypted cookies. The browser can't read or change what's inside.
 * Uses only Web Crypto, so it also runs in the proxy (src/proxy.ts).
 */

async function key(secret: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret)));
}

export async function seal(data: Record<string, unknown>, secret: string, maxAgeSeconds: number): Promise<string> {
  return new EncryptJWT(data)
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds}s`)
    .encrypt(await key(secret));
}

/** Returns the data, or null if the cookie is missing, tampered with or expired. */
export async function unseal(token: string | undefined, secret: string): Promise<Record<string, unknown> | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtDecrypt(token, await key(secret));
    return payload;
  } catch {
    return null;
  }
}

export const SESSION_COOKIE = "wa_session";
export const LOGIN_COOKIE = "wa_login";
export const SESSION_MAX_AGE = 8 * 60 * 60; // 8 hours, then sign in again
export const LOGIN_MAX_AGE = 10 * 60;

export const sessionData = z.object({
  userId: z.string(),
  orgId: z.string().nullable(),
  orgName: z.string().nullable(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  roles: z.array(z.enum(roles)),
});
export type Session = z.infer<typeof sessionData>;

export const loginData = z.object({ state: z.string(), verifier: z.string(), returnTo: z.string() });

/** Only allow returning to a page on our own site, never to another website. */
export function safeReturnTo(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/inbox";
  return value;
}
