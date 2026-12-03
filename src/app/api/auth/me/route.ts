import { NextRequest, NextResponse } from "next/server";
import {
  getAuthenticatedRespondent,
  serializeClientProfile,
} from "@/lib/respondent-auth";
import { DEFAULT_TC_VERSION } from "@/lib/terms";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const authUser = await getAuthenticatedRespondent(request);

    if (!authUser) {
      return NextResponse.json(
        {
          authenticated: false,
          profile: null,
          needsTermsUpdate: false,
          currentTcVersion: DEFAULT_TC_VERSION,
        },
        { status: 200 }
      );
    }

    const needsTermsUpdate =
      !authUser.tosAccepted || authUser.tosVersion !== DEFAULT_TC_VERSION;

    return NextResponse.json(
      {
        authenticated: true,
        profile: serializeClientProfile(authUser),
        needsTermsUpdate,
        currentTcVersion: DEFAULT_TC_VERSION,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Session lookup error:", error);
    return NextResponse.json(
      {
        error: "Could not verify your session.",
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}
