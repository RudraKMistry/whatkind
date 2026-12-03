import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  generateRecoveryCode,
  getClientIp,
  hashSecret,
  verifySecret,
} from "@/lib/respondent-auth";
import { RecoverAccountSchema } from "@/lib/schema";

export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateLimit = checkRateLimit(`auth_recover_${clientIp}`, 15, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many recovery attempts. Please wait a moment and try again.",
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

    const parsed = RecoverAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check your email, recovery code, and new password.",
          code: "VALIDATION_FAILED",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { email, recoveryCode, newPassword } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();

    const user = await db.respondentProfile.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        recoveryCodeHash: true,
      },
    });

    if (
      !user ||
      !(await verifySecret(recoveryCode.trim().toUpperCase(), user.recoveryCodeHash))
    ) {
      return NextResponse.json(
        {
          error: "The email address or backup recovery code is invalid.",
          code: "INVALID_RECOVERY_SECRET",
        },
        { status: 401 }
      );
    }

    const newRecoveryCode = generateRecoveryCode();
    const [newPasswordHash, newRecoveryCodeHash] = await Promise.all([
      hashSecret(newPassword),
      hashSecret(newRecoveryCode),
    ]);

    await db.respondentProfile.update({
      where: { id: user.id },
      data: {
        passwordHash: newPasswordHash,
        recoveryCodeHash: newRecoveryCodeHash,
        lastRecoveredAt: new Date(),
      },
    });

    return NextResponse.json(
      {
        success: true,
        newRecoveryCode,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Account recovery error:", error);
    return NextResponse.json(
      {
        error: "Could not complete account recovery right now.",
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}
