import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  getAuthenticatedRespondent,
  getClientIp,
  hashIpAddress,
  SAFE_RESPONDENT_SELECT,
  serializeClientProfile,
} from "@/lib/respondent-auth";
import { AcceptTermsSchema } from "@/lib/schema";
import { DEFAULT_TC_VERSION, DEFAULT_TERMS_AND_CONDITIONS } from "@/lib/terms";
import { computeTermsChecksum } from "@/lib/terms-server";

export async function POST(request: NextRequest) {
  try {
    const authUser = await getAuthenticatedRespondent(request);
    if (!authUser) {
      return NextResponse.json(
        {
          error: "Authentication is required to accept the Terms & Conditions.",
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

    const parsed = AcceptTermsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Explicit acceptance of the Terms & Conditions is required.",
          code: "VALIDATION_FAILED",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { tcVersion, tcChecksum } = parsed.data;
    const canonicalChecksum = computeTermsChecksum(DEFAULT_TERMS_AND_CONDITIONS);
    if (tcChecksum !== canonicalChecksum || tcVersion !== DEFAULT_TC_VERSION) {
      return NextResponse.json(
        {
          error: "Terms & Conditions version or checksum mismatch. Please refresh and try again.",
          code: "INVALID_TERMS",
        },
        { status: 400 }
      );
    }

    const clientIp = getClientIp(request);
    const tosIpHash = hashIpAddress(clientIp);
    const tosUserAgent = request.headers.get("user-agent") || "unknown";
    const tosAgreedAt = new Date();

    const updated = await db.respondentProfile.update({
      where: { id: authUser.id },
      data: {
        tosAccepted: true,
        tosVersion: tcVersion,
        tosChecksum: canonicalChecksum,
        tosIpHash,
        tosUserAgent,
        tosAgreedAt,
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
    console.error("Accept terms error:", error);
    return NextResponse.json(
      {
        error: "Could not save your Terms acceptance right now.",
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}
