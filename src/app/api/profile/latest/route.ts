import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { getAuthenticatedRespondent } from "@/lib/respondent-auth";
import { calculatePsychometrics } from "@/lib/scoring";
import { createShareToken } from "@/lib/share-token";
import type { SurveySchemaDefinition } from "@/types/survey";

const LatestQuerySchema = z.object({
  profileToken: z.string().trim().min(8),
});

/**
 * Returns the latest psychometric result per campaign slug for the authenticated
 * respondent session, falling back to a validated profileToken in the request body.
 * Never exposes other users' profiles or raw admin logs.
 */
export async function POST(request: NextRequest) {
  try {
    const authUser = await getAuthenticatedRespondent(request);

    let body: unknown = null;
    try {
      body = await request.json();
    } catch {
      body = null;
    }

    let whereClause: { id: string } | { profileToken: string } | null = null;

    if (authUser) {
      whereClause = { id: authUser.id };
    } else {
      const parsed = LatestQuerySchema.safeParse(body);
      if (parsed.success) {
        whereClause = { profileToken: parsed.data.profileToken };
      }
    }

    if (!whereClause) {
      return NextResponse.json({ results: {} }, { status: 200 });
    }

    const profile = await db.respondentProfile.findUnique({
      where: whereClause,
      select: {
        responses: {
          orderBy: { createdAt: "desc" },
          include: {
            campaign: { select: { slug: true, schemaJson: true } },
            consent: { select: { agreedAt: true, tcChecksum: true } },
          },
        },
      },
    });

    if (!profile) {
      return NextResponse.json({ results: {} }, { status: 200 });
    }

    const latestBySlug: Record<string, unknown> = {};
    for (const r of profile.responses) {
      const slug = r.campaign.slug;
      if (latestBySlug[slug]) continue;

      let psychometrics: unknown = null;
      try {
        const parsedAnswers = JSON.parse(r.answersJson) as Record<string, unknown>;
        if (parsedAnswers && typeof parsedAnswers === "object" && r.campaign.schemaJson) {
          try {
            const parsedSchema = JSON.parse(r.campaign.schemaJson) as SurveySchemaDefinition;
            psychometrics = calculatePsychometrics(parsedSchema, parsedAnswers);
          } catch {
            psychometrics = null;
          }
        }
        if (!psychometrics) {
          psychometrics = parsedAnswers?._psychometrics || null;
        }
      } catch {
        psychometrics = null;
      }

      latestBySlug[slug] = {
        result: psychometrics,
        referenceId: r.respondentRef || r.id,
        shareToken: createShareToken(r.id),
        consentedAt: (r.consent?.agreedAt || r.createdAt).toISOString(),
        tcChecksum: r.consent?.tcChecksum || "",
        savedAt: r.createdAt.toISOString(),
      };
    }

    return NextResponse.json({ results: latestBySlug }, { status: 200 });
  } catch (error) {
    console.error("Latest result lookup error:", error);
    return NextResponse.json({ results: {} }, { status: 200 });
  }
}
