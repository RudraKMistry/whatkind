import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildPersonDossierPayload, parseAdminTags } from "@/lib/admin-dossier";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getClientIp, hashIpAddress } from "@/lib/respondent-auth";

export const dynamic = "force-dynamic";

const PatchProfileModerationSchema = z
  .object({
    status: z.enum(["ACTIVE", "FLAGGED", "SUSPENDED"]).optional(),
    isVerified: z.boolean().optional(),
    adminTags: z
      .array(z.string().trim().min(1).max(40))
      .max(25)
      .optional(),
    adminNotes: z.string().max(4000).nullable().optional(),
  })
  .refine(
    (data) =>
      data.status !== undefined ||
      data.isVerified !== undefined ||
      data.adminTags !== undefined ||
      data.adminNotes !== undefined,
    { message: "At least one moderation field must be provided." }
  );

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = getAdminSession(request);
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized administrative access.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  try {
    const dossier = await buildPersonDossierPayload(params.id);
    if (!dossier) {
      return NextResponse.json(
        { error: "Respondent profile not found.", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    return NextResponse.json(dossier, { status: 200 });
  } catch (error) {
    console.error("Admin profile dossier GET error:", error);
    return NextResponse.json(
      { error: "Failed to load respondent dossier.", code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = getAdminSession(request);
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized administrative access.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload.", code: "INVALID_JSON" },
      { status: 400 }
    );
  }

  const parsed = PatchProfileModerationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid moderation update payload.",
        code: "VALIDATION_FAILED",
        details: parsed.error.flatten(),
      },
      { status: 400 }
    );
  }

  try {
    const existing = await db.respondentProfile.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        status: true,
        isVerified: true,
        adminTags: true,
        adminNotes: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Respondent profile not found.", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    const { status, isVerified, adminTags, adminNotes } = parsed.data;
    const deduplicatedTags =
      adminTags !== undefined
        ? Array.from(new Set(adminTags.map((t) => t.trim()).filter(Boolean)))
        : undefined;

    const updated = await db.respondentProfile.update({
      where: { id: params.id },
      data: {
        ...(status !== undefined ? { status } : {}),
        ...(isVerified !== undefined ? { isVerified } : {}),
        ...(deduplicatedTags !== undefined
          ? { adminTags: JSON.stringify(deduplicatedTags) }
          : {}),
        ...(adminNotes !== undefined ? { adminNotes } : {}),
      },
      select: {
        id: true,
        status: true,
        isVerified: true,
        adminTags: true,
        adminNotes: true,
        updatedAt: true,
      },
    });

    const ipHash = hashIpAddress(getClientIp(request));
    let action = "PROFILE_MODERATION_UPDATE";
    if (status !== undefined && isVerified === undefined && adminTags === undefined && adminNotes === undefined) {
      action = "PROFILE_STATUS_UPDATE";
    } else if (adminTags !== undefined && status === undefined && isVerified === undefined && adminNotes === undefined) {
      action = "PROFILE_TAGS_UPDATE";
    } else if (adminNotes !== undefined && status === undefined && isVerified === undefined && adminTags === undefined) {
      action = "PROFILE_NOTES_UPDATE";
    }

    await db.adminAuditLog.create({
      data: {
        adminActor: session.adminActor,
        action,
        targetType: "RespondentProfile",
        targetId: params.id,
        detailsJson: JSON.stringify({
          before: {
            status: existing.status,
            isVerified: existing.isVerified,
            adminTags: parseAdminTags(existing.adminTags),
            adminNotesLength: existing.adminNotes?.length ?? 0,
          },
          after: {
            status: updated.status,
            isVerified: updated.isVerified,
            adminTags: parseAdminTags(updated.adminTags),
            adminNotesLength: updated.adminNotes?.length ?? 0,
          },
        }),
        ipHash,
      },
    });

    return NextResponse.json(
      {
        success: true,
        profile: {
          id: updated.id,
          status: updated.status,
          isVerified: updated.isVerified,
          adminTags: parseAdminTags(updated.adminTags),
          adminNotes: updated.adminNotes,
          updatedAt: updated.updatedAt.toISOString(),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin profile moderation PATCH error:", error);
    return NextResponse.json(
      { error: "Failed to update respondent moderation state.", code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}
