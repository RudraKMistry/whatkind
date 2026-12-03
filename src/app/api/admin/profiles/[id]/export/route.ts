import { NextRequest, NextResponse } from "next/server";
import { buildPersonDossierPayload } from "@/lib/admin-dossier";
import { getAdminSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { getClientIp, hashIpAddress } from "@/lib/respondent-auth";

export const dynamic = "force-dynamic";

function escapeCsvField(field: unknown): string {
  if (field === null || field === undefined) return '""';
  let str = Array.isArray(field) ? field.join("; ") : String(field);
  if (str.includes('"') || str.includes(",") || str.includes("\n") || str.includes("\r")) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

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

    const format =
      request.nextUrl.searchParams.get("format")?.toLowerCase() === "csv"
        ? "csv"
        : "json";
    const safeName = dossier.profile.fullName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || dossier.profile.id;
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filenameBase = `dossier-${safeName}-${timestamp}`;

    await db.adminAuditLog.create({
      data: {
        adminActor: session.adminActor,
        action: "PROFILE_EXPORT",
        targetType: "RespondentProfile",
        targetId: params.id,
        detailsJson: JSON.stringify({ format }),
        ipHash: hashIpAddress(getClientIp(request)),
      },
    });

    if (format === "json") {
      return new NextResponse(JSON.stringify(dossier, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filenameBase}.json"`,
        },
      });
    }

    // CSV format: one row per response (or one profile summary row if 0 responses)
    const headers = [
      "Profile ID",
      "Full Name",
      "Email",
      "Age Years",
      "Birth Date",
      "Gender",
      "Profile Status",
      "Is Verified",
      "Profile Tags",
      "Login Count",
      "Last Login At (UTC)",
      "Last Country",
      "Last Region",
      "Last Device",
      "TOS Version",
      "TOS Agreed At (UTC)",
      "Executive Brief",
      "Response ID",
      "Campaign Slug",
      "Campaign Title",
      "Attempt Number",
      "Completion Seconds",
      "Started At (UTC)",
      "Submitted At (UTC)",
      "Archetype Title",
      "Primary Metric",
      "IQ Score",
      "Percentile",
      "Integrity Status",
      "Integrity Reasons",
      "Submission Country",
      "Device Type",
      "Hidden Signals",
      "Answer Logs JSON",
    ];

    const briefJoined = dossier.synthesis.executiveBrief.join(" | ");
    const deviceSummary = `${dossier.forensics.parsedDevice.browser} / ${dossier.forensics.parsedDevice.os} (${dossier.forensics.parsedDevice.deviceType})`;

    const rows =
      dossier.responses.length > 0
        ? dossier.responses.map((r) => {
            const hiddenSignals = r.answerLogs
              .filter((l) => Boolean(l.hiddenSignal))
              .map((l) => `${l.questionId}: ${l.hiddenSignal}`)
              .join("; ");

            return [
              dossier.profile.id,
              dossier.profile.fullName,
              dossier.profile.email,
              dossier.profile.ageYears ?? "",
              dossier.profile.birthDate,
              dossier.profile.gender,
              dossier.profile.status,
              dossier.profile.isVerified ? "true" : "false",
              dossier.profile.adminTags.join("; "),
              dossier.forensics.loginCount,
              dossier.forensics.lastLoginAt || "",
              dossier.forensics.lastCountry || "",
              dossier.forensics.lastRegion || "",
              deviceSummary,
              dossier.forensics.tosVersion,
              dossier.forensics.tosAgreedAt,
              briefJoined,
              r.id,
              r.campaignSlug,
              r.campaignTitle,
              r.attemptNumber,
              r.completionSec,
              r.startedAt || "",
              r.createdAt,
              r.psychometrics?.archetypeTitle || "",
              r.psychometrics?.primaryMetricValue ?? "",
              r.psychometrics?.iqScore ?? "",
              r.psychometrics?.percentile ?? "",
              r.integrity?.status || "",
              r.integrity?.reasons.join("; ") || "",
              r.country || "",
              r.parsedDevice.deviceType,
              hiddenSignals,
              JSON.stringify(r.answerLogs),
            ]
              .map(escapeCsvField)
              .join(",");
          })
        : [
            [
              dossier.profile.id,
              dossier.profile.fullName,
              dossier.profile.email,
              dossier.profile.ageYears ?? "",
              dossier.profile.birthDate,
              dossier.profile.gender,
              dossier.profile.status,
              dossier.profile.isVerified ? "true" : "false",
              dossier.profile.adminTags.join("; "),
              dossier.forensics.loginCount,
              dossier.forensics.lastLoginAt || "",
              dossier.forensics.lastCountry || "",
              dossier.forensics.lastRegion || "",
              deviceSummary,
              dossier.forensics.tosVersion,
              dossier.forensics.tosAgreedAt,
              briefJoined,
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
              "",
            ]
              .map(escapeCsvField)
              .join(","),
          ];

    const csvContent = [headers.map(escapeCsvField).join(","), ...rows].join("\r\n");

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filenameBase}.csv"`,
      },
    });
  } catch (error) {
    console.error("Admin profile export error:", error);
    return NextResponse.json(
      { error: "Failed to export respondent dossier.", code: "SERVER_ERROR" },
      { status: 500 }
    );
  }
}
