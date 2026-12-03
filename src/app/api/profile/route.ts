import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getAuthenticatedRespondent,
  getClientIp,
  hashSecret,
  SAFE_RESPONDENT_SELECT,
  serializeClientProfile,
  verifySecret,
} from "@/lib/respondent-auth";
import { UpdateProfileSchema } from "@/lib/schema";

/**
 * Authenticated endpoint allowing a signed-in respondent to update their own profile
 * details and optionally change their password.
 */
export async function POST(request: NextRequest) {
  try {
    const clientIp = getClientIp(request);
    const rateLimit = checkRateLimit(`profile_${clientIp}`, 20, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many profile updates. Please wait a moment and try again.",
          code: "RATE_LIMITED",
        },
        { status: 429 }
      );
    }

    const authUser = await getAuthenticatedRespondent(request);
    if (!authUser) {
      return NextResponse.json(
        {
          error: "Please sign in to update your profile.",
          code: "AUTH_REQUIRED",
        },
        { status: 401 }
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

    const parsed = UpdateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please fill out all required profile fields accurately.",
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
      notes,
      currentPassword,
      newPassword,
    } = parsed.data;

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail !== authUser.email) {
      const existingByEmail = await db.respondentProfile.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });
      if (existingByEmail && existingByEmail.id !== authUser.id) {
        return NextResponse.json(
          {
            error: "Another account is already registered with that email address.",
            code: "EMAIL_EXISTS",
          },
          { status: 409 }
        );
      }
    }

    let updatedPasswordHash: string | undefined;
    if (newPassword && newPassword.length > 0) {
      const secretRecord = await db.respondentProfile.findUnique({
        where: { id: authUser.id },
        select: { passwordHash: true },
      });
      if (
        !secretRecord ||
        !(await verifySecret(currentPassword || "", secretRecord.passwordHash))
      ) {
        return NextResponse.json(
          {
            error: "Your current password is incorrect.",
            code: "INVALID_PASSWORD",
          },
          { status: 401 }
        );
      }
      updatedPasswordHash = await hashSecret(newPassword);
    }

    const cleanFirst = firstName.trim();
    const cleanMiddle = middleName.trim();
    const cleanLast = lastName.trim();
    const fullName = `${cleanFirst} ${cleanMiddle} ${cleanLast}`;

    const updated = await db.respondentProfile.update({
      where: { id: authUser.id },
      data: {
        firstName: cleanFirst,
        middleName: cleanMiddle,
        lastName: cleanLast,
        fullName,
        email: normalizedEmail,
        birthDate: birthDate.trim(),
        gender: gender.trim(),
        notes: notes?.trim() || null,
        ...(updatedPasswordHash ? { passwordHash: updatedPasswordHash } : {}),
      },
      select: SAFE_RESPONDENT_SELECT,
    });

    return NextResponse.json(
      {
        success: true,
        profile: serializeClientProfile(updated),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json(
      {
        error: "Could not save your profile right now. Please try again.",
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}
