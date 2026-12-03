import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { computeTermsChecksum } from "@/lib/terms-server";
import type { SubmissionIntegrityReport } from "@/types/dossier";
import type { SurveySchemaDefinition } from "@/types/survey";

export const dynamic = "force-dynamic";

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
    const campaign = await db.campaign.findUnique({
      where: { id: params.id },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        isActive: true,
        tcVersion: true,
        tcContent: true,
        schemaJson: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            responses: true,
            consents: true,
          },
        },
      },
    });

    if (!campaign) {
      return NextResponse.json(
        { error: "Campaign not found.", code: "NOT_FOUND" },
        { status: 404 }
      );
    }

    let parsedSchema: SurveySchemaDefinition | null = null;
    try {
      parsedSchema = JSON.parse(campaign.schemaJson) as SurveySchemaDefinition;
    } catch {
      parsedSchema = null;
    }

    const tcChecksum = computeTermsChecksum(campaign.tcContent);

    const responses = await db.response.findMany({
      where: { campaignId: campaign.id },
      select: {
        completionSec: true,
        attemptNumber: true,
        stepDurationsJson: true,
        integrityFlagsJson: true,
        answersJson: true,
      },
      orderBy: { createdAt: "desc" },
      take: 2000,
    });

    const totalResponses = responses.length;
    const avgCompletionSec =
      totalResponses > 0
        ? Math.round(
            (responses.reduce((acc, r) => acc + r.completionSec, 0) / totalResponses) * 10
          ) / 10
        : 0;
    const retakeCount = responses.filter((r) => r.attemptNumber > 1).length;

    let speedRunCount = 0;
    let straightLinedCount = 0;
    let flaggedCount = 0;

    const stepDurationSums = new Map<string, { total: number; count: number }>();
    const questionStatsMap = new Map<
      string,
      { answeredCount: number; distribution: Record<string, number> }
    >();

    for (const r of responses) {
      if (r.integrityFlagsJson) {
        try {
          const integrity = JSON.parse(r.integrityFlagsJson) as SubmissionIntegrityReport;
          if (integrity.isSpeedRun) speedRunCount += 1;
          if (integrity.isStraightLined) straightLinedCount += 1;
          if (integrity.status === "FLAGGED" || integrity.status === "CAUTION") {
            flaggedCount += 1;
          }
        } catch {
          // Ignore malformed JSON
        }
      }

      if (r.stepDurationsJson) {
        try {
          const durations = JSON.parse(r.stepDurationsJson) as Record<string, number>;
          for (const [stepId, sec] of Object.entries(durations)) {
            if (typeof sec === "number" && Number.isFinite(sec)) {
              const prev = stepDurationSums.get(stepId) ?? { total: 0, count: 0 };
              stepDurationSums.set(stepId, {
                total: prev.total + sec,
                count: prev.count + 1,
              });
            }
          }
        } catch {
          // Ignore malformed JSON
        }
      }

      try {
        const answers = JSON.parse(r.answersJson) as Record<string, unknown>;
        for (const [qId, val] of Object.entries(answers)) {
          if (qId.startsWith("_")) continue;
          if (val === undefined || val === null || val === "") continue;

          const stat = questionStatsMap.get(qId) ?? {
            answeredCount: 0,
            distribution: {},
          };
          stat.answeredCount += 1;

          if (Array.isArray(val)) {
            for (const item of val) {
              const key = String(item);
              stat.distribution[key] = (stat.distribution[key] ?? 0) + 1;
            }
          } else {
            const key = String(val);
            stat.distribution[key] = (stat.distribution[key] ?? 0) + 1;
          }
          questionStatsMap.set(qId, stat);
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const avgStepDurations: Record<string, number> = {};
    for (const [stepId, agg] of stepDurationSums.entries()) {
      avgStepDurations[stepId] =
        agg.count > 0 ? Math.round((agg.total / agg.count) * 10) / 10 : 0;
    }

    const questionAnalytics =
      parsedSchema?.steps?.flatMap((step) =>
        (step.questions || []).map((q) => {
          const stat = questionStatsMap.get(q.id);
          return {
            stepId: step.id,
            stepTitle: step.title,
            questionId: q.id,
            questionTitle: q.title,
            questionType: q.type,
            traitKey: q.traitKey ?? null,
            isReverse: Boolean(q.isReverse),
            answeredCount: stat?.answeredCount ?? 0,
            distribution: stat?.distribution ?? {},
          };
        })
      ) ?? [];

    return NextResponse.json(
      {
        campaign: {
          id: campaign.id,
          slug: campaign.slug,
          title: campaign.title,
          description: campaign.description,
          isActive: campaign.isActive,
          tcVersion: campaign.tcVersion,
          tcChecksum,
          tcContent: campaign.tcContent,
          schema: parsedSchema,
          createdAt: campaign.createdAt.toISOString(),
          updatedAt: campaign.updatedAt.toISOString(),
          responseCount: campaign._count.responses,
          consentCount: campaign._count.consents,
        },
        analytics: {
          totalResponses,
          avgCompletionSec,
          retakeCount,
          speedRunCount,
          straightLinedCount,
          flaggedCount,
          speedRunRatePct:
            totalResponses > 0
              ? Math.round((speedRunCount / totalResponses) * 1000) / 10
              : 0,
          avgStepDurations,
          questionAnalytics,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Admin campaign detail GET error:", error);
    return NextResponse.json(
      { error: "Failed to load campaign inspector data.", code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}
