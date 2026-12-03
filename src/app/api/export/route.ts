import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { parseAdminTags } from "@/lib/admin-dossier";
import { isAuthenticatedAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseUserAgent } from "@/lib/request-forensics";
import type { SubmissionIntegrityReport } from "@/types/dossier";
import type { PsychometricResult } from "@/types/survey";

export const dynamic = "force-dynamic";

const EXPORT_BATCH_SIZE = 500;
const VALID_STATUSES = new Set(["ACTIVE", "FLAGGED", "SUSPENDED"]);

function escapeCsvField(field: unknown): string {
  if (field === null || field === undefined) return '""';
  let str = Array.isArray(field) ? field.join("; ") : String(field);
  if (str.includes('"') || str.includes(",") || str.includes("\n") || str.includes("\r")) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET(request: NextRequest) {
  // 1. Verify Admin Authentication
  if (!isAuthenticatedAdmin(request)) {
    return NextResponse.json(
      { error: "Unauthorized access to export facility.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  try {
    const searchParams = request.nextUrl.searchParams;
    const format = searchParams.get("format")?.toLowerCase() || "csv";
    const campaignSlug = searchParams.get("campaignSlug")?.trim() || undefined;
    const profileId = searchParams.get("profileId")?.trim() || undefined;
    const rawStatus = searchParams.get("status")?.trim().toUpperCase();
    const statusFilter =
      rawStatus && VALID_STATUSES.has(rawStatus)
        ? (rawStatus as "ACTIVE" | "FLAGGED" | "SUSPENDED")
        : undefined;
    const query = searchParams.get("q")?.trim() || undefined;

    const conditions: Prisma.ResponseWhereInput[] = [];
    if (campaignSlug) {
      conditions.push({ campaign: { slug: campaignSlug } });
    }
    if (profileId) {
      conditions.push({ profileId });
    }
    if (statusFilter) {
      conditions.push({ profile: { status: statusFilter } });
    }
    if (query) {
      conditions.push({
        OR: [
          { respondentRef: { contains: query, mode: "insensitive" } },
          { answersJson: { contains: query, mode: "insensitive" } },
          { answerLogsJson: { contains: query, mode: "insensitive" } },
          { profile: { fullName: { contains: query, mode: "insensitive" } } },
          { profile: { email: { contains: query, mode: "insensitive" } } },
          { profile: { adminTags: { contains: query, mode: "insensitive" } } },
        ],
      });
    }

    const whereClause: Prisma.ResponseWhereInput | undefined =
      conditions.length > 0 ? { AND: conditions } : undefined;

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const fileBaseName = campaignSlug
      ? `survey-${campaignSlug}-${timestamp}`
      : `survey-all-${timestamp}`;
    const encoder = new TextEncoder();

    const querySelect = {
      id: true,
      respondentRef: true,
      answersJson: true,
      answerLogsJson: true,
      completionSec: true,
      startedAt: true,
      stepDurationsJson: true,
      attemptNumber: true,
      integrityFlagsJson: true,
      ipHash: true,
      country: true,
      region: true,
      userAgent: true,
      createdAt: true,
      campaign: { select: { slug: true, title: true } },
      profile: {
        select: {
          id: true,
          firstName: true,
          middleName: true,
          lastName: true,
          fullName: true,
          email: true,
          birthDate: true,
          gender: true,
          notes: true,
          status: true,
          adminTags: true,
          tosVersion: true,
          tosAgreedAt: true,
        },
      },
      consent: {
        select: {
          tcVersion: true,
          tcChecksum: true,
          ipHash: true,
          userAgent: true,
          agreedAt: true,
        },
      },
    } as const;

    // 2. Streamed JSON Export in batches of EXPORT_BATCH_SIZE
    if (format === "json") {
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          try {
            controller.enqueue(encoder.encode("[\n"));
            let cursorId: string | undefined;
            let isFirst = true;

            while (true) {
              const batch = await db.response.findMany({
                where: whereClause,
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                take: EXPORT_BATCH_SIZE,
                ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
                select: querySelect,
              });

              if (batch.length === 0) break;

              for (const r of batch) {
                const parsedAnswers = safeJsonParse<unknown>(r.answersJson, r.answersJson);
                const parsedLogs = r.answerLogsJson
                  ? safeJsonParse<unknown>(r.answerLogsJson, r.answerLogsJson)
                  : null;
                const stepDurations = safeJsonParse<Record<string, number> | null>(
                  r.stepDurationsJson,
                  null
                );
                const integrityFlags = safeJsonParse<SubmissionIntegrityReport | null>(
                  r.integrityFlagsJson,
                  null
                );
                const effectiveUa = r.userAgent ?? r.consent?.userAgent ?? null;

                const entry = {
                  id: r.id,
                  referenceId: r.respondentRef,
                  campaignSlug: r.campaign.slug,
                  campaignTitle: r.campaign.title,
                  attemptNumber: r.attemptNumber,
                  completionSeconds: r.completionSec,
                  startedAt: r.startedAt ? r.startedAt.toISOString() : null,
                  stepDurations,
                  integrityFlags,
                  geo: {
                    country: r.country ?? null,
                    region: r.region ?? null,
                  },
                  device: parseUserAgent(effectiveUa),
                  createdAt: r.createdAt.toISOString(),
                  profile: r.profile
                    ? {
                        id: r.profile.id,
                        firstName: r.profile.firstName,
                        middleName: r.profile.middleName,
                        lastName: r.profile.lastName,
                        fullName: r.profile.fullName,
                        email: r.profile.email,
                        birthDate: r.profile.birthDate,
                        gender: r.profile.gender,
                        notes: r.profile.notes || "",
                        status: r.profile.status,
                        adminTags: parseAdminTags(r.profile.adminTags),
                        tosVersion: r.profile.tosVersion,
                        tosAgreedAt: r.profile.tosAgreedAt.toISOString(),
                      }
                    : null,
                  answers: parsedAnswers,
                  answerLogs: parsedLogs,
                  consent: r.consent
                    ? {
                        tcVersion: r.consent.tcVersion,
                        tcChecksum: r.consent.tcChecksum,
                        ipHash: r.consent.ipHash,
                        userAgent: r.consent.userAgent,
                        agreedAt: r.consent.agreedAt.toISOString(),
                      }
                    : null,
                };

                const chunk = `${isFirst ? "" : ",\n"}${JSON.stringify(entry, null, 2)}`;
                controller.enqueue(encoder.encode(chunk));
                isFirst = false;
              }

              cursorId = batch[batch.length - 1].id;
              if (batch.length < EXPORT_BATCH_SIZE) break;
            }

            controller.enqueue(encoder.encode("\n]"));
            controller.close();
          } catch (err) {
            controller.error(err);
          }
        },
      });

      return new NextResponse(stream, {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${fileBaseName}.json"`,
        },
      });
    }

    // 3. Streamed CSV Export: First gather distinct answer keys lightly in batches (excluding _psychometrics & _telemetry)
    const allAnswerKeys = new Set<string>();
    let keyCursorId: string | undefined;
    while (true) {
      const keyBatch = await db.response.findMany({
        where: whereClause,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: EXPORT_BATCH_SIZE,
        ...(keyCursorId ? { skip: 1, cursor: { id: keyCursorId } } : {}),
        select: { id: true, answersJson: true },
      });

      if (keyBatch.length === 0) break;

      for (const r of keyBatch) {
        try {
          const parsed = JSON.parse(r.answersJson) as Record<string, unknown>;
          for (const k of Object.keys(parsed)) {
            if (k === "_psychometrics" || k === "_telemetry") continue;
            allAnswerKeys.add(k);
          }
        } catch {
          // Ignore malformed row JSON
        }
      }

      keyCursorId = keyBatch[keyBatch.length - 1].id;
      if (keyBatch.length < EXPORT_BATCH_SIZE) break;
    }

    const sortedAnswerKeys = Array.from(allAnswerKeys).sort();
    const staticHeaders = [
      "Response ID",
      "Reference ID",
      "Attempt Number",
      "Profile First Name",
      "Profile Middle Name",
      "Profile Last Name",
      "Profile Full Name",
      "Profile Email",
      "Profile Birth Date",
      "Profile Gender",
      "Profile Notes",
      "Profile Status",
      "Profile Tags",
      "Profile TOS Version",
      "Profile TOS Agreed At (UTC)",
      "Campaign Slug",
      "Campaign Title",
      "Archetype Title",
      "Primary Metric",
      "IQ Score",
      "Percentile",
      "Integrity Flags",
      "Submission Country",
      "Device Type",
      "Completion Seconds",
      "Submitted At (UTC)",
      "T&C Version",
      "T&C Checksum (SHA-256)",
      "Anonymized IP Hash",
      "User Agent",
      "Full Answer Log",
    ];
    const csvHeaderLine = [...staticHeaders, ...sortedAnswerKeys].map(escapeCsvField).join(",");

    const csvStream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          controller.enqueue(encoder.encode(csvHeaderLine));
          let cursorId: string | undefined;

          while (true) {
            const batch = await db.response.findMany({
              where: whereClause,
              orderBy: [{ createdAt: "desc" }, { id: "desc" }],
              take: EXPORT_BATCH_SIZE,
              ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
              select: querySelect,
            });

            if (batch.length === 0) break;

            const lines = batch.map((record) => {
              const answers = safeJsonParse<Record<string, unknown>>(record.answersJson, {});
              const psychometrics =
                answers._psychometrics && typeof answers._psychometrics === "object"
                  ? (answers._psychometrics as Partial<PsychometricResult>)
                  : null;
              const integrity = safeJsonParse<SubmissionIntegrityReport | null>(
                record.integrityFlagsJson,
                null
              );
              const effectiveUa = record.userAgent ?? record.consent?.userAgent ?? null;
              const parsedDevice = parseUserAgent(effectiveUa);
              const profileTags = record.profile
                ? parseAdminTags(record.profile.adminTags).join("; ")
                : "";

              const integrityLabel = integrity
                ? integrity.reasons.length > 0
                  ? `${integrity.status}: ${integrity.reasons.join("; ")}`
                  : integrity.status
                : "";

              const primaryMetric =
                psychometrics?.primaryMetricValue !== undefined &&
                psychometrics?.primaryMetricValue !== null
                  ? psychometrics.primaryMetricLabel
                    ? `${psychometrics.primaryMetricLabel}: ${psychometrics.primaryMetricValue}`
                    : String(psychometrics.primaryMetricValue)
                  : "";

              const staticValues = [
                record.id,
                record.respondentRef || "",
                record.attemptNumber,
                record.profile?.firstName || "",
                record.profile?.middleName || "",
                record.profile?.lastName || "",
                record.profile?.fullName || "",
                record.profile?.email || "",
                record.profile?.birthDate || "",
                record.profile?.gender || "",
                record.profile?.notes || "",
                record.profile?.status || "",
                profileTags,
                record.profile?.tosVersion || "",
                record.profile?.tosAgreedAt ? record.profile.tosAgreedAt.toISOString() : "",
                record.campaign.slug,
                record.campaign.title,
                psychometrics?.archetypeTitle || "",
                primaryMetric,
                psychometrics?.iqScore ?? "",
                psychometrics?.percentile ?? "",
                integrityLabel,
                record.country || "",
                parsedDevice.deviceType,
                record.completionSec,
                record.createdAt.toISOString(),
                record.consent?.tcVersion || "1.0",
                record.consent?.tcChecksum || "",
                record.ipHash || record.consent?.ipHash || "",
                effectiveUa || "",
                record.answerLogsJson || "",
              ];

              const dynamicValues = sortedAnswerKeys.map((key) => {
                const val = answers[key];
                if (val === undefined || val === null) return "";
                if (typeof val === "object" && !Array.isArray(val)) {
                  return JSON.stringify(val);
                }
                return val;
              });

              return [...staticValues, ...dynamicValues].map(escapeCsvField).join(",");
            });

            controller.enqueue(encoder.encode("\r\n" + lines.join("\r\n")));
            cursorId = batch[batch.length - 1].id;
            if (batch.length < EXPORT_BATCH_SIZE) break;
          }

          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new NextResponse(csvStream, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileBaseName}.csv"`,
      },
    });
  } catch (error) {
    console.error("Export pipeline failure:", error);
    return NextResponse.json(
      { error: "Internal server error generating export.", code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}
