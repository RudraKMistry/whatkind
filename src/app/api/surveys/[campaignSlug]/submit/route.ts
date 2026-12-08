import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildDetailedAnswerLogs } from "@/lib/answer-logs";
import { invalidateCampaignCache } from "@/lib/campaigns-cache";
import { evaluateSubmissionIntegrity } from "@/lib/integrity";
import { DEMO_SURVEY_SCHEMA } from "@/lib/mock-survey";
import { checkRateLimit } from "@/lib/rate-limit";
import { extractGeoHeaders } from "@/lib/request-forensics";
import {
  getAuthenticatedRespondent,
  getClientIp,
  hashIpAddress,
  RESPONDENT_COOKIE_NAME,
  verifyRespondentSessionToken,
} from "@/lib/respondent-auth";
import { SurveySubmissionSchema } from "@/lib/schema";
import { calculatePsychometrics } from "@/lib/scoring";
import { createShareToken } from "@/lib/share-token";
import { DEFAULT_TC_VERSION, DEFAULT_TERMS_AND_CONDITIONS } from "@/lib/terms";
import { computeTermsChecksum } from "@/lib/terms-server";
import type { PsychometricResult, SurveySchemaDefinition } from "@/types/survey";

export async function POST(
  request: NextRequest,
  { params }: { params: { campaignSlug: string } }
) {
  try {
    const rawSlug = params.campaignSlug;
    const campaignSlug = rawSlug === "demo-demographics" ? "demographics-2026" : rawSlug;

    // 1. Rate Limiting Protection (Max 10 submissions/min per IP)
    const clientIp = getClientIp(request);
    const rateLimit = checkRateLimit(clientIp, 10, 60_000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Rate limit exceeded. Please wait a moment before submitting again.",
          code: "RATE_LIMITED",
          resetMs: rateLimit.resetMs,
        },
        { status: 429 }
      );
    }

    // 2. Require Authenticated Respondent Session (and block SUSPENDED accounts)
    const authUser = await getAuthenticatedRespondent(request);
    if (!authUser) {
      const rawToken = request.cookies.get(RESPONDENT_COOKIE_NAME)?.value;
      const tokenPayload = verifyRespondentSessionToken(rawToken);
      if (tokenPayload) {
        const suspendedCheck = await db.respondentProfile.findUnique({
          where: { id: tokenPayload.pid },
          select: { profileToken: true, status: true },
        });
        if (
          suspendedCheck &&
          suspendedCheck.profileToken === tokenPayload.pt &&
          suspendedCheck.status === "SUSPENDED"
        ) {
          return NextResponse.json(
            {
              error: "This account has been suspended by an administrator.",
              code: "ACCOUNT_SUSPENDED",
            },
            { status: 403 }
          );
        }
      }

      return NextResponse.json(
        {
          error: "Please sign in to your respondent account before submitting an assessment.",
          code: "AUTH_REQUIRED",
        },
        { status: 401 }
      );
    }

    // 3. Enforce Upfront Terms & Conditions Acceptance for Current Version
    if (!authUser.tosAccepted || authUser.tosVersion !== DEFAULT_TC_VERSION) {
      return NextResponse.json(
        {
          error: "Please accept the latest Terms & Conditions before submitting your assessment.",
          code: "CONSENT_REQUIRED",
        },
        { status: 400 }
      );
    }

    // 4. Parse and Validate Request Body via Zod
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request payload.", code: "INVALID_JSON" },
        { status: 400 }
      );
    }

    const parseResult = SurveySubmissionSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Payload validation failed.",
          code: "VALIDATION_FAILED",
          details: parseResult.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { answers, completionSec, psychometrics, telemetry } = parseResult.data;

    // 5. Find or Upsert Campaign in Database
    let campaign = await db.campaign.findUnique({
      where: { slug: campaignSlug },
    });

    if (!campaign) {
      campaign = await db.campaign.create({
        data: {
          slug: campaignSlug,
          title: DEMO_SURVEY_SCHEMA.title,
          description: DEMO_SURVEY_SCHEMA.description,
          isActive: true,
          tcVersion: DEFAULT_TC_VERSION,
          tcContent: DEFAULT_TERMS_AND_CONDITIONS,
          schemaJson: JSON.stringify(DEMO_SURVEY_SCHEMA),
        },
      });
      invalidateCampaignCache();
    }

    if (!campaign.isActive) {
      return NextResponse.json(
        {
          error: "This survey campaign is currently closed or inactive.",
          code: "CAMPAIGN_INACTIVE",
        },
        { status: 403 }
      );
    }

    // 6. Verify & Canonicalize Terms Checksum + Server Psychometrics + Integrity + Forensics
    const campaignChecksum =
      computeTermsChecksum(campaign.tcContent) || authUser.tosChecksum;
    const userAgent =
      request.headers.get("user-agent") || authUser.tosUserAgent || "unknown";
    const ipHash = hashIpAddress(clientIp);
    const geo = extractGeoHeaders(request);
    const pseudonymousRef =
      "RESP-" + crypto.randomBytes(4).toString("hex").toUpperCase();

    let parsedSchema: SurveySchemaDefinition | null = null;
    try {
      parsedSchema = JSON.parse(campaign.schemaJson) as SurveySchemaDefinition;
    } catch {
      parsedSchema = null;
    }

    const serverPsychometrics = parsedSchema
      ? calculatePsychometrics(parsedSchema, answers)
      : null;

    const authoritativePsychometrics = parsedSchema
      ? serverPsychometrics
      : (psychometrics as PsychometricResult | null | undefined) ?? null;

    const answersPayload = authoritativePsychometrics
      ? { ...answers, _psychometrics: authoritativePsychometrics }
      : answers;

    const integrityReport = evaluateSubmissionIntegrity({
      schema: parsedSchema,
      answers,
      completionSec,
      stepDurations: telemetry?.stepDurations ?? null,
      clientPsychometrics: (psychometrics as Partial<PsychometricResult> | null) ?? null,
      serverPsychometrics,
    });

    let startedAt: Date | null = null;
    if (telemetry?.startedAt) {
      const parsedDate = new Date(telemetry.startedAt);
      if (!Number.isNaN(parsedDate.getTime())) {
        startedAt = parsedDate;
      }
    }

    const stepDurationsJson = telemetry?.stepDurations
      ? JSON.stringify(telemetry.stepDurations)
      : null;
    const integrityFlagsJson = JSON.stringify(integrityReport);
    const detailedLogs = buildDetailedAnswerLogs(parsedSchema, answers);

    // 7. Atomic Transaction: Persist Response & Full Logs + Immutable Consent Log
    const result = await db.$transaction(async (tx) => {
      const priorAttempts = await tx.response.count({
        where: {
          campaignId: campaign.id,
          profileId: authUser.id,
        },
      });
      const attemptNumber = priorAttempts + 1;

      const responseRecord = await tx.response.create({
        data: {
          campaignId: campaign.id,
          profileId: authUser.id,
          answersJson: JSON.stringify(answersPayload),
          answerLogsJson: JSON.stringify(detailedLogs),
          respondentRef: pseudonymousRef,
          completionSec,
          startedAt,
          stepDurationsJson,
          attemptNumber,
          integrityFlagsJson,
          ipHash,
          country: geo.country,
          region: geo.region,
          userAgent,
        },
      });

      const consentRecord = await tx.consentLog.create({
        data: {
          campaignId: campaign.id,
          responseId: responseRecord.id,
          tcVersion: authUser.tosVersion,
          tcChecksum: campaignChecksum,
          ipHash,
          userAgent,
          agreedAt: new Date(),
        },
      });

      return {
        responseId: responseRecord.id,
        consentId: consentRecord.id,
        referenceId: responseRecord.respondentRef,
        agreedAt: consentRecord.agreedAt,
        tcChecksum: consentRecord.tcChecksum,
      };
    });

    // 8. Return Verified Submission Receipt
    return NextResponse.json(
      {
        success: true,
        message: "Survey response and verifiable consent logged successfully.",
        submissionId: result.responseId,
        shareToken: createShareToken(result.responseId),
        referenceId: result.referenceId,
        consentedAt: result.agreedAt.toISOString(),
        tcChecksum: result.tcChecksum,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Survey submission processing error:", error);
    return NextResponse.json(
      {
        error: "An internal server error occurred while processing your submission.",
        code: "SERVER_ERROR",
      },
      { status: 500 }
    );
  }
}
