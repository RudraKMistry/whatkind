import { db } from "@/lib/db";
import { synthesizePersonDossier } from "@/lib/dossier-synthesizer";
import { parseUserAgent } from "@/lib/request-forensics";
import type { DetailedAnswerLogItem } from "@/lib/answer-logs";
import type {
  DossierAuditLogEntry,
  DossierResponseRecord,
  DossierSiblingAccount,
  PersonDossierPayload,
  ProfileStatusType,
  SubmissionIntegrityReport,
} from "@/types/dossier";
import type { PsychometricResult, SurveySchemaDefinition } from "@/types/survey";

function computeAgeYears(birthDate: string): number | null {
  const match = birthDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const now = new Date();
  let age = now.getUTCFullYear() - year;
  const mDiff = now.getUTCMonth() + 1 - month;
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < day)) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export function parseAdminTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item): item is string => typeof item === "string");
    }
  } catch {
    // Ignore malformed JSON
  }
  return [];
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Assembles the full-spectrum PersonDossierPayload for an admin dossier view or export.
 */
export async function buildPersonDossierPayload(
  profileId: string
): Promise<PersonDossierPayload | null> {
  const profile = await db.respondentProfile.findUnique({
    where: { id: profileId },
    include: {
      responses: {
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          campaign: {
            select: {
              id: true,
              slug: true,
              title: true,
              schemaJson: true,
            },
          },
          consent: true,
        },
      },
    },
  });

  if (!profile) {
    return null;
  }

  // Sibling accounts sharing lastLoginIpHash or tosIpHash
  const ipCandidates = Array.from(
    new Set(
      [profile.lastLoginIpHash, profile.tosIpHash].filter(
        (v): v is string => typeof v === "string" && v.length > 0
      )
    )
  );

  const siblingAccounts: DossierSiblingAccount[] = [];
  if (ipCandidates.length > 0) {
    const siblings = await db.respondentProfile.findMany({
      where: {
        id: { not: profile.id },
        OR: [
          { lastLoginIpHash: { in: ipCandidates } },
          { tosIpHash: { in: ipCandidates } },
        ],
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        status: true,
        lastLoginIpHash: true,
        tosIpHash: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 25,
    });

    for (const s of siblings) {
      const loginMatch = Boolean(
        s.lastLoginIpHash && ipCandidates.includes(s.lastLoginIpHash)
      );
      const tosMatch = Boolean(s.tosIpHash && ipCandidates.includes(s.tosIpHash));
      const matchReason: DossierSiblingAccount["matchReason"] =
        loginMatch && tosMatch ? "both" : loginMatch ? "lastLoginIpHash" : "tosIpHash";

      siblingAccounts.push({
        id: s.id,
        fullName: s.fullName,
        email: s.email,
        status: s.status as ProfileStatusType,
        matchReason,
        lastLoginAt: s.lastLoginAt ? s.lastLoginAt.toISOString() : null,
        createdAt: s.createdAt.toISOString(),
      });
    }
  }

  // Cache parsed testType per campaignId
  const testTypeByCampaign = new Map<string, string>();
  const responses: DossierResponseRecord[] = profile.responses.map((r) => {
    let testType = testTypeByCampaign.get(r.campaignId);
    if (!testType) {
      const schema = safeJsonParse<Partial<SurveySchemaDefinition> | null>(
        r.campaign.schemaJson,
        null
      );
      testType = schema?.testType || "standard_survey";
      testTypeByCampaign.set(r.campaignId, testType);
    }

    const rawAnswers = safeJsonParse<Record<string, unknown>>(r.answersJson, {});
    const { _psychometrics, ...cleanAnswers } = rawAnswers;
    const psychometrics =
      _psychometrics && typeof _psychometrics === "object"
        ? (_psychometrics as PsychometricResult)
        : null;

    const answerLogs = safeJsonParse<DetailedAnswerLogItem[]>(r.answerLogsJson, []);
    const stepDurations = safeJsonParse<Record<string, number> | null>(
      r.stepDurationsJson,
      null
    );
    const integrity = safeJsonParse<SubmissionIntegrityReport | null>(
      r.integrityFlagsJson,
      null
    );

    const effectiveUa = r.userAgent ?? r.consent?.userAgent ?? null;

    return {
      id: r.id,
      campaignId: r.campaignId,
      campaignSlug: r.campaign.slug,
      campaignTitle: r.campaign.title,
      testType,
      attemptNumber: r.attemptNumber,
      completionSec: r.completionSec,
      startedAt: r.startedAt ? r.startedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      stepDurations,
      integrity,
      ipHash: r.ipHash ?? r.consent?.ipHash ?? null,
      country: r.country ?? null,
      region: r.region ?? null,
      userAgent: effectiveUa,
      parsedDevice: parseUserAgent(effectiveUa),
      psychometrics,
      answers: cleanAnswers,
      answerLogs,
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
  });

  const ageYears = computeAgeYears(profile.birthDate);
  const recoveryCodeConfigured = Boolean(profile.recoveryCodeHash);

  const synthesis = synthesizePersonDossier(
    {
      fullName: profile.fullName,
      ageYears,
      gender: profile.gender,
      loginCount: profile.loginCount,
      recoveryCodeConfigured,
      country: profile.lastCountry,
      siblingAccountCount: siblingAccounts.length,
    },
    responses
  );

  const rawAuditLogs = await db.adminAuditLog.findMany({
    where: {
      targetType: "RespondentProfile",
      targetId: profile.id,
    },
    orderBy: { createdAt: "desc" },
    take: 25,
  });

  const auditLogs: DossierAuditLogEntry[] = rawAuditLogs.map((log) => ({
    id: log.id,
    adminActor: log.adminActor,
    action: log.action,
    targetType: log.targetType,
    targetId: log.targetId,
    detailsJson: log.detailsJson,
    ipHash: log.ipHash,
    createdAt: log.createdAt.toISOString(),
  }));

  return {
    profile: {
      id: profile.id,
      profileToken: profile.profileToken,
      firstName: profile.firstName,
      middleName: profile.middleName,
      lastName: profile.lastName,
      fullName: profile.fullName,
      email: profile.email,
      birthDate: profile.birthDate,
      ageYears,
      gender: profile.gender,
      notes: profile.notes,
      status: profile.status as ProfileStatusType,
      isVerified: profile.isVerified,
      adminTags: parseAdminTags(profile.adminTags),
      adminNotes: profile.adminNotes,
      createdAt: profile.createdAt.toISOString(),
      updatedAt: profile.updatedAt.toISOString(),
    },
    forensics: {
      lastLoginAt: profile.lastLoginAt ? profile.lastLoginAt.toISOString() : null,
      loginCount: profile.loginCount,
      lastRecoveredAt: profile.lastRecoveredAt
        ? profile.lastRecoveredAt.toISOString()
        : null,
      recoveryCodeConfigured,
      lastLoginIpHash: profile.lastLoginIpHash,
      lastCountry: profile.lastCountry,
      lastRegion: profile.lastRegion,
      lastUserAgent: profile.lastUserAgent,
      lastAcceptLanguage: profile.lastAcceptLanguage,
      parsedDevice: parseUserAgent(profile.lastUserAgent ?? profile.tosUserAgent),
      tosAccepted: profile.tosAccepted,
      tosVersion: profile.tosVersion,
      tosChecksum: profile.tosChecksum,
      tosIpHash: profile.tosIpHash,
      tosUserAgent: profile.tosUserAgent,
      tosAgreedAt: profile.tosAgreedAt.toISOString(),
      siblingAccounts,
    },
    responses,
    synthesis,
    auditLogs,
  };
}
