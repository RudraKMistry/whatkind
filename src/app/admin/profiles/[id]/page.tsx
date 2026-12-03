import React from "react";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isAuthenticatedAdmin } from "@/lib/auth";
import { parseUserAgent } from "@/lib/request-forensics";
import { synthesizePersonDossier } from "@/lib/dossier-synthesizer";
import type {
  DossierResponseRecord,
  DossierSiblingAccount,
  PersonDossierPayload,
  SubmissionIntegrityReport,
} from "@/types/dossier";
import type { DetailedAnswerLogItem } from "@/lib/answer-logs";
import type { PsychometricResult } from "@/types/survey";
import { ProfileDossierClient } from "@/components/admin/ProfileDossierClient";
import type { DossierSectionKey } from "@/components/admin/DossierViewContent";

export const dynamic = "force-dynamic";

function computeAgeYears(birthDate: string): number | null {
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const mDiff = now.getUTCMonth() - d.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < d.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface AdminProfileDetailPageProps {
  params: { id: string };
  searchParams?: {
    section?: string | string[];
    view?: string | string[];
  };
}

export default async function AdminProfileDetailPage({
  params,
  searchParams,
}: AdminProfileDetailPageProps) {
  if (!isAuthenticatedAdmin()) {
    redirect("/admin/login");
  }

  const profile = await db.respondentProfile.findUnique({
    where: { id: params.id },
    include: {
      responses: {
        orderBy: { createdAt: "desc" },
        include: {
          campaign: { select: { id: true, slug: true, title: true, schemaJson: true } },
          consent: true,
        },
      },
    },
  });

  if (!profile) {
    notFound();
  }

  // Duplicate-IP Sibling Lookup
  const ipCandidates = Array.from(
    new Set([profile.lastLoginIpHash, profile.tosIpHash].filter(Boolean) as string[])
  );

  const siblingsRaw =
    ipCandidates.length > 0
      ? await db.respondentProfile.findMany({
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
        })
      : [];

  const siblingAccounts: DossierSiblingAccount[] = siblingsRaw.map((s) => {
    const matchLogin =
      Boolean(profile.lastLoginIpHash && s.lastLoginIpHash === profile.lastLoginIpHash) ||
      Boolean(profile.tosIpHash && s.lastLoginIpHash === profile.tosIpHash);
    const matchTos =
      Boolean(profile.lastLoginIpHash && s.tosIpHash === profile.lastLoginIpHash) ||
      Boolean(profile.tosIpHash && s.tosIpHash === profile.tosIpHash);

    return {
      id: s.id,
      fullName: s.fullName,
      email: s.email,
      status: s.status,
      matchReason: matchLogin && matchTos ? "both" : matchLogin ? "lastLoginIpHash" : "tosIpHash",
      lastLoginAt: s.lastLoginAt ? s.lastLoginAt.toISOString() : null,
      createdAt: s.createdAt.toISOString(),
    };
  });

  const auditLogsRaw = await db.adminAuditLog.findMany({
    where: { targetType: "RespondentProfile", targetId: profile.id },
    orderBy: { createdAt: "desc" },
    take: 25,
  });

  const responses: DossierResponseRecord[] = profile.responses.map((r) => {
    const parsedAnswers = safeParseJson<Record<string, unknown>>(r.answersJson, {});
    const psychometrics = (parsedAnswers._psychometrics as PsychometricResult) || null;
    const schemaMeta = safeParseJson<{ testType?: string }>(r.campaign.schemaJson, {});
    const testType = psychometrics?.testType || schemaMeta.testType || "standard_survey";
    const answerLogs = safeParseJson<DetailedAnswerLogItem[]>(r.answerLogsJson, []);
    const stepDurations = safeParseJson<Record<string, number> | null>(
      r.stepDurationsJson,
      null
    );
    const integrity = safeParseJson<SubmissionIntegrityReport | null>(
      r.integrityFlagsJson,
      null
    );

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
      ipHash: r.ipHash,
      country: r.country,
      region: r.region,
      userAgent: r.userAgent,
      parsedDevice: parseUserAgent(r.userAgent),
      psychometrics,
      answers: parsedAnswers,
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

  const dossier: PersonDossierPayload = {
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
      status: profile.status,
      isVerified: profile.isVerified,
      adminTags: safeParseJson<string[]>(profile.adminTags, []),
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
      parsedDevice: parseUserAgent(profile.lastUserAgent),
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
    auditLogs: auditLogsRaw.map((a) => ({
      id: a.id,
      adminActor: a.adminActor,
      action: a.action,
      targetType: a.targetType,
      targetId: a.targetId,
      detailsJson: a.detailsJson,
      ipHash: a.ipHash,
      createdAt: a.createdAt.toISOString(),
    })),
  };

  const rawView = Array.isArray(searchParams?.view)
    ? searchParams?.view[0]
    : searchParams?.view;
  const rawSection = Array.isArray(searchParams?.section)
    ? searchParams?.section[0]
    : searchParams?.section;

  let initialSection: DossierSectionKey = "summary";
  if (rawView === "all") {
    initialSection = "all";
  } else if (
    rawSection === "summary" ||
    rawSection === "psyche" ||
    rawSection === "signals" ||
    rawSection === "forensics" ||
    rawSection === "pacing" ||
    rawSection === "all"
  ) {
    initialSection = rawSection;
  }

  return (
    <ProfileDossierClient initialDossier={dossier} initialSection={initialSection} />
  );
}
