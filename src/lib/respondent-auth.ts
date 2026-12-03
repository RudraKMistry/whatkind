import crypto from "crypto";
import { promisify } from "util";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

const scryptAsync = promisify(crypto.scrypt);

export const RESPONDENT_COOKIE_NAME = "survey_respondent_session";

const THIRTY_DAYS_SECONDS = 60 * 60 * 24 * 30;
const SESSION_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 7;
const RECOVERY_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function getRespondentSessionSecret(): string {
  return (
    process.env.RESPONDENT_SESSION_SECRET ||
    process.env.ADMIN_SECRET ||
    "dev-respondent-secret-change-in-prod"
  );
}

export interface RespondentSessionPayload {
  pid: string;
  pt: string;
  exp: number;
}

export const SAFE_RESPONDENT_SELECT = {
  id: true,
  profileToken: true,
  firstName: true,
  middleName: true,
  lastName: true,
  fullName: true,
  email: true,
  birthDate: true,
  gender: true,
  notes: true,
  tosAccepted: true,
  tosVersion: true,
  tosChecksum: true,
  tosIpHash: true,
  tosUserAgent: true,
  tosAgreedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface AuthenticatedRespondent {
  id: string;
  profileToken: string;
  firstName: string;
  middleName: string;
  lastName: string;
  fullName: string;
  email: string;
  birthDate: string;
  gender: string;
  notes: string | null;
  tosAccepted: boolean;
  tosVersion: string;
  tosChecksum: string;
  tosIpHash: string;
  tosUserAgent: string;
  tosAgreedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

/** Hash a password or recovery code asynchronously with a random 16-byte salt using scrypt. */
export async function hashSecret(value: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = (await scryptAsync(value, salt, 64)) as Buffer;
  return `${salt}:${derived.toString("hex")}`;
}

/** Verify a plaintext secret asynchronously against a stored "salt:hash" string in constant time. */
export async function verifySecret(
  value: string,
  stored: string | null | undefined
): Promise<boolean> {
  if (!stored || typeof stored !== "string") return false;
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  if (!salt || !hashHex) return false;

  try {
    const expectedBuffer = Buffer.from(hashHex, "hex");
    if (expectedBuffer.length === 0) return false;
    const actualBuffer = (await scryptAsync(value, salt, expectedBuffer.length)) as Buffer;
    if (actualBuffer.length !== expectedBuffer.length) return false;
    return crypto.timingSafeEqual(actualBuffer, expectedBuffer);
  } catch {
    return false;
  }
}

/** Generate a human-readable backup recovery code (REC-XXXX-XXXX) without ambiguous 0/O/1/I characters. */
export function generateRecoveryCode(): string {
  const randomBytes = crypto.randomBytes(8);
  let chars = "";
  for (let i = 0; i < 8; i++) {
    chars += RECOVERY_ALPHABET[randomBytes[i] % RECOVERY_ALPHABET.length];
  }
  return `REC-${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

/** Sign a respondent session token using base64url JSON payload and HMAC-SHA256. */
export function signRespondentSessionToken(
  payload: { pid: string; pt: string; exp?: number },
  staySignedIn = true
): string {
  const ttl = staySignedIn ? THIRTY_DAYS_SECONDS : SESSION_TOKEN_TTL_SECONDS;
  const fullPayload: RespondentSessionPayload = {
    pid: payload.pid,
    pt: payload.pt,
    exp: payload.exp ?? Math.floor(Date.now() / 1000) + ttl,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", getRespondentSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

/** Verify a signed respondent session token and return its payload if valid and unexpired. */
export function verifyRespondentSessionToken(
  token: string | null | undefined
): RespondentSessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac("sha256", getRespondentSessionSecret())
      .update(encoded)
      .digest();
    const providedBuffer = Buffer.from(providedSig, "base64url");
    if (providedBuffer.length !== expectedSig.length) return null;
    if (!crypto.timingSafeEqual(providedBuffer, expectedSig)) return null;

    const decoded = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as Partial<RespondentSessionPayload>;

    if (
      !decoded ||
      typeof decoded.pid !== "string" ||
      decoded.pid.length === 0 ||
      typeof decoded.pt !== "string" ||
      decoded.pt.length === 0 ||
      typeof decoded.exp !== "number" ||
      decoded.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }

    return {
      pid: decoded.pid,
      pt: decoded.pt,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

/** Attach the HttpOnly respondent session cookie to a NextResponse. */
export function setRespondentSessionCookie(
  res: NextResponse,
  token: string,
  staySignedIn: boolean
): void {
  res.cookies.set({
    name: RESPONDENT_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(staySignedIn ? { maxAge: THIRTY_DAYS_SECONDS } : {}),
  });
}

/** Clear the HttpOnly respondent session cookie on a NextResponse. */
export function clearRespondentSessionCookie(res: NextResponse): void {
  res.cookies.set({
    name: RESPONDENT_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/** Extract client IP address from request headers safely. */
export function getClientIp(request: NextRequest): string {
  return (
    request.headers.get("cf-connecting-ip")?.trim() ||
    request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "127.0.0.1"
  );
}

/** Compute one-way SHA-256 hash of a client IP address for consent audit logs. */
export function hashIpAddress(ip: string): string {
  return crypto.createHash("sha256").update(ip).digest("hex");
}

/** Serialize safe respondent profile fields for API responses to the client. */
export function serializeClientProfile(record: AuthenticatedRespondent) {
  return {
    id: record.id,
    profileToken: record.profileToken,
    firstName: record.firstName,
    middleName: record.middleName,
    lastName: record.lastName,
    fullName: record.fullName,
    email: record.email,
    birthDate: record.birthDate,
    gender: record.gender,
    notes: record.notes ?? "",
    tosAccepted: record.tosAccepted,
    tosVersion: record.tosVersion,
    tosAgreedAt: record.tosAgreedAt.toISOString(),
  };
}

/**
 * Resolve and return the authenticated respondent's safe profile fields from the session cookie,
 * or null if unauthenticated, expired, or invalid. Never returns password or recovery hashes.
 */
export async function getAuthenticatedRespondent(
  request?: NextRequest
): Promise<AuthenticatedRespondent | null> {
  let rawToken: string | undefined;

  if (request) {
    rawToken = request.cookies.get(RESPONDENT_COOKIE_NAME)?.value;
  }

  if (!rawToken) {
    try {
      const cookieStore = cookies();
      rawToken = cookieStore.get(RESPONDENT_COOKIE_NAME)?.value;
    } catch {
      return null;
    }
  }

  const payload = verifyRespondentSessionToken(rawToken);
  if (!payload) return null;

  const profile = await db.respondentProfile.findUnique({
    where: { id: payload.pid },
    select: {
      ...SAFE_RESPONDENT_SELECT,
      status: true,
    },
  });

  if (!profile || profile.profileToken !== payload.pt || profile.status === "SUSPENDED") {
    return null;
  }

  const { status: _status, ...safeProfile } = profile;
  return safeProfile;
}
