import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getClientIp,
  hashIpAddress,
  SAFE_RESPONDENT_SELECT,
  serializeClientProfile,
  setRespondentSessionCookie,
  signRespondentSessionToken,
  verifySecret,
} from "@/lib/respondent-auth";
import { extractAcceptLanguage, extractGeoHeaders } from "@/lib/request-forensics";
import { LoginAccountSchema } from "@/lib/schema";
import { DEFAULT_TC_VERSION } from "@/lib/terms";

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateLimit = checkRateLimit(`auth_login_${clientIp}`, 20, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many sign-in attempts. Please wait a moment and try again.",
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

    const parsed = LoginAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please enter a valid email and password.",
          code: "VALIDATION_FAILED",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { email, password, staySignedIn } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await db.respondentProfile.findUnique({
      where: { email: normalizedEmail },
      select: {
        ...SAFE_RESPONDENT_SELECT,
        passwordHash: true,
        status: true,
      },
    });

    if (!user || !(await verifySecret(password, user.passwordHash))) {
      return NextResponse.json(
        {
          error: "Invalid email address or password.",
          code: "INVALID_CREDENTIALS",
        },
        { status: 401 }
      );
    }

    if (user.status === "SUSPENDED") {
      return NextResponse.json(
        {
          error: "This account has been suspended by an administrator.",
          code: "ACCOUNT_SUSPENDED",
        },
        { status: 403 }
      );
    }

    const lastLoginIpHash = hashIpAddress(clientIp);
    const geo = extractGeoHeaders(request);
    const userAgent = request.headers.get("user-agent") || "unknown";
    const acceptLanguage = extractAcceptLanguage(request);

    await db.respondentProfile.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
        loginCount: { increment: 1 },
        lastLoginIpHash,
        lastCountry: geo.country,
        lastRegion: geo.region,
        lastUserAgent: userAgent,
        lastAcceptLanguage: acceptLanguage,
      },
    });

    const { passwordHash: _ph, status: _st, ...safeUser } = user;

    const token = signRespondentSessionToken(
      { pid: safeUser.id, pt: safeUser.profileToken },
      staySignedIn
    );

    const needsTermsUpdate =
      !safeUser.tosAccepted || safeUser.tosVersion !== DEFAULT_TC_VERSION;

    const response = NextResponse.json(
      {
        success: true,
        profile: serializeClientProfile(safeUser),
        needsTermsUpdate,
      },
      { status: 200 }
    );

    setRespondentSessionCookie(response, token, staySignedIn);
    return response;
  } catch (error) {
    console.error("Account login error:", error);
    return NextResponse.json(
      {
        error: "Could not sign in right now. Please try again.",
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}
