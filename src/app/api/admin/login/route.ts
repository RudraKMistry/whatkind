import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  getAdminSecret,
  safeCompareSecrets,
  signAdminSessionToken,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp } from "@/lib/respondent-auth";

const AdminLoginSchema = z.object({
  secret: z.string().min(1, "Administrative secret is required."),
});

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateLimit = checkRateLimit(`admin_login_${clientIp}`, 10, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many administrative sign-in attempts. Please wait a minute and try again.",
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

    const parsed = AdminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid administrative credentials.",
          code: "VALIDATION_FAILED",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const validSecret = getAdminSecret().trim();
    if (!validSecret || !safeCompareSecrets(parsed.data.secret.trim(), validSecret)) {
      return NextResponse.json(
        { error: "Invalid administrative credentials.", code: "UNAUTHORIZED" },
        { status: 401 }
      );
    }

    const sessionToken = signAdminSessionToken({
      sub: "admin-secret",
      role: "ADMIN",
      exp: Math.floor(Date.now() / 1000) + ADMIN_SESSION_TTL_SECONDS,
    });

    const response = NextResponse.json(
      { success: true, message: "Administrative session established." },
      { status: 200 }
    );

    response.cookies.set({
      name: ADMIN_COOKIE_NAME,
      value: sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: ADMIN_SESSION_TTL_SECONDS,
    });

    return response;
  } catch (err) {
    console.error("Admin login error:", err);
    return NextResponse.json(
      { error: "Internal server error during authentication.", code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}
