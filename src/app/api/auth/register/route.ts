import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  generateRecoveryCode,
  getClientIp,
  hashIpAddress,
  hashSecret,
  SAFE_RESPONDENT_SELECT,
  serializeClientProfile,
  setRespondentSessionCookie,
  signRespondentSessionToken,
} from "@/lib/respondent-auth";
import { RegisterAccountSchema } from "@/lib/schema";
import { extractAcceptLanguage, extractGeoHeaders } from "@/lib/request-forensics";
import { DEFAULT_TC_VERSION, DEFAULT_TERMS_AND_CONDITIONS } from "@/lib/terms";
import { computeTermsChecksum } from "@/lib/terms-server";

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateLimit = checkRateLimit(`auth_register_${clientIp}`, 15, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many registration attempts. Please wait a moment and try again.",
          code: "RATE_LIMITED",
        },
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request payload.", code: "INVALID_JSON" },
        { status: 400 }
      );
    }

    const parsed = RegisterAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check all required account fields and try again.",
          code: "VALIDATION_FAILED",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const {
      firstName,
      middleName,
      lastName,
      email,
      birthDate,
      gender,
      password,
      notes,
      staySignedIn,
      tcVersion,
      tcChecksum,
    } = parsed.data;

    const canonicalChecksum = computeTermsChecksum(DEFAULT_TERMS_AND_CONDITIONS);
    if (tcChecksum !== canonicalChecksum || tcVersion !== DEFAULT_TC_VERSION) {
      return NextResponse.json(
        {
          error: "Terms & Conditions verification failed. Please reload and accept the latest terms.",
          code: "INVALID_TERMS",
        },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await db.respondentProfile.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        {
          error: "An account with this email address already exists. Please sign in instead.",
          code: "EMAIL_EXISTS",
        },
        { status: 409 }
      );
    }

    const cleanFirst = firstName.trim();
    const cleanMiddle = middleName.trim();
    const cleanLast = lastName.trim();
    const fullName = `${cleanFirst} ${cleanMiddle} ${cleanLast}`;
    const profileToken = crypto.randomUUID();
    const recoveryCode = generateRecoveryCode();
    const userAgent = request.headers.get("user-agent") || "unknown";
    const tosIpHash = hashIpAddress(clientIp);
    const tosAgreedAt = new Date();
    const geo = extractGeoHeaders(request);
    const acceptLanguage = extractAcceptLanguage(request);

    const [passwordHash, recoveryCodeHash] = await Promise.all([
      hashSecret(password),
      hashSecret(recoveryCode),
    ]);

    const created = await db.respondentProfile.create({
      data: {
        profileToken,
        firstName: cleanFirst,
        middleName: cleanMiddle,
        lastName: cleanLast,
        fullName,
        email: normalizedEmail,
        birthDate: birthDate.trim(),
        gender: gender.trim(),
        notes: notes?.trim() || null,
        passwordHash,
        recoveryCodeHash,
        tosAccepted: true,
        tosVersion: tcVersion,
        tosChecksum: canonicalChecksum,
        tosIpHash,
        tosUserAgent: userAgent,
        tosAgreedAt,
        lastLoginAt: tosAgreedAt,
        loginCount: 1,
        lastLoginIpHash: tosIpHash,
        lastCountry: geo.country,
        lastRegion: geo.region,
        lastUserAgent: userAgent,
        lastAcceptLanguage: acceptLanguage,
      },
      select: SAFE_RESPONDENT_SELECT,
    });

    const token = signRespondentSessionToken(
      { pid: created.id, pt: created.profileToken },
      staySignedIn
    );

    const response = NextResponse.json(
      {
        success: true,
        profile: serializeClientProfile(created),
        recoveryCode,
      },
      { status: 201 }
    );

    setRespondentSessionCookie(response, token, staySignedIn);
    return response;
  } catch (error) {
    console.error("Account registration error:", error);
    return NextResponse.json(
      {
        error: "Could not create your account right now. Please try again.",
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}
