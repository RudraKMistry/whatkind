import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";

export const ADMIN_COOKIE_NAME = "survey_admin_token";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AdminSessionPayload {
  sub: string;
  role: string;
  exp: number; // Unix timestamp in seconds
}

export interface AdminSession {
  adminActor: string;
  role: string;
}

export function getAdminSecret(): string {
  return process.env.ADMIN_SECRET || "";
}

/**
 * Constant-time secret comparison using SHA-256 digests + crypto.timingSafeEqual
 * so differing string lengths never leak timing information.
 */
export function safeCompareSecrets(a: string, b: string): boolean {
  if (!a || !b) return false;
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Signs an HMAC-SHA256 admin session token using ADMIN_SECRET.
 * Never stores the raw ADMIN_SECRET inside the cookie.
 */
export function signAdminSessionToken(payload: AdminSessionPayload): string {
  const secret = getAdminSecret();
  if (!secret) {
    throw new Error("ADMIN_SECRET is not configured");
  }
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(encodedPayload, "utf8")
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 signed admin session token and checks expiration.
 */
export function verifyAdminSessionToken(token: string | undefined | null): AdminSession | null {
  if (!token || typeof token !== "string") return null;
  const secret = getAdminSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(encodedPayload, "utf8")
    .digest("base64url");

  if (!safeCompareSecrets(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as Partial<AdminSessionPayload>;

    if (
      typeof parsed.sub !== "string" ||
      !parsed.sub ||
      typeof parsed.role !== "string" ||
      !parsed.role ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed.exp <= nowSec) {
      return null;
    }

    return {
      adminActor: parsed.sub,
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

/**
 * Resolves the active admin session from Bearer/x-admin-key headers (for CLI/scripts)
 * or the HMAC-signed HttpOnly session cookie.
 */
export function getAdminSession(request?: NextRequest): AdminSession | null {
  const secret = getAdminSecret();
  if (!secret) return null;

  if (request) {
    const authHeader = request.headers.get("authorization");
    if (authHeader) {
      const bearer = authHeader.replace(/^Bearer\s+/i, "").trim();
      if (safeCompareSecrets(bearer, secret)) {
        return { adminActor: "admin-secret", role: "ADMIN" };
      }
    }

    const headerKey = request.headers.get("x-admin-key");
    if (headerKey && safeCompareSecrets(headerKey.trim(), secret)) {
      return { adminActor: "admin-secret", role: "ADMIN" };
    }

    const cookieToken = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    const verifiedCookie = verifyAdminSessionToken(cookieToken);
    if (verifiedCookie) {
      return verifiedCookie;
    }
  }

  try {
    const cookieStore = cookies();
    const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
    return verifyAdminSessionToken(token);
  } catch {
    return null;
  }
}

/**
 * Checks if the current request has valid administrative credentials
 * via HMAC-signed session cookie or Authorization/x-admin-key header.
 */
export function isAuthenticatedAdmin(request?: NextRequest): boolean {
  return getAdminSession(request) !== null;
}
