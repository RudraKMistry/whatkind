import React from "react";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { isAuthenticatedAdmin } from "@/lib/auth";
import type { SubmissionIntegrityReport } from "@/types/dossier";
import type { DetailedAnswerLogItem } from "@/lib/answer-logs";
import {
  ResponsesTableClient,
  type SerializedResponseRow,
} from "@/components/admin/ResponsesTableClient";
import { ApertureReveal } from "@/components/admin/ApertureReveal";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

interface AdminResponsesPageProps {
  searchParams?: {
    page?: string | string[];
    slug?: string | string[];
    q?: string | string[];
  };
}

export default async function AdminResponsesPage({
  searchParams,
}: AdminResponsesPageProps) {
  if (!isAuthenticatedAdmin()) {
    redirect("/admin/login");
  }

  const rawPage = Array.isArray(searchParams?.page)
    ? searchParams?.page[0]
    : searchParams?.page;
  const rawSlug = Array.isArray(searchParams?.slug)
    ? searchParams?.slug[0]
    : searchParams?.slug;
  const rawQuery = Array.isArray(searchParams?.q) ? searchParams?.q[0] : searchParams?.q;

  const parsedPage = Number.parseInt(rawPage || "1", 10);
  const currentPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const selectedSlug = (rawSlug || "all").trim() || "all";
  const query = (rawQuery || "").trim();

  const where: Prisma.ResponseWhereInput = {
    ...(selectedSlug !== "all" ? { campaign: { slug: selectedSlug } } : {}),
    ...(query
      ? {
          OR: [
            { id: { contains: query, mode: "insensitive" } },
            { respondentRef: { contains: query, mode: "insensitive" } },
            { answersJson: { contains: query, mode: "insensitive" } },
            { answerLogsJson: { contains: query, mode: "insensitive" } },
            { campaign: { slug: { contains: query, mode: "insensitive" } } },
            { campaign: { title: { contains: query, mode: "insensitive" } } },
            {
              profile: {
                OR: [
                  { id: { contains: query, mode: "insensitive" } },
                  { firstName: { contains: query, mode: "insensitive" } },
                  { middleName: { contains: query, mode: "insensitive" } },
                  { lastName: { contains: query, mode: "insensitive" } },
                  { fullName: { contains: query, mode: "insensitive" } },
                  { email: { contains: query, mode: "insensitive" } },
                  { birthDate: { contains: query, mode: "insensitive" } },
                  { gender: { contains: query, mode: "insensitive" } },
                  { notes: { contains: query, mode: "insensitive" } },
                  { adminTags: { contains: query, mode: "insensitive" } },
                ],
              },
            },
          ],
        }
      : {}),
  };

  const [totalCount, allResponsesCount, campaigns] = await Promise.all([
    db.response.count({ where }),
    db.response.count(),
    db.campaign.findMany({
      select: { slug: true },
      orderBy: { slug: "asc" },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const responses = await db.response.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      respondentRef: true,
      answersJson: true,
      answerLogsJson: true,
      attemptNumber: true,
      integrityFlagsJson: true,
      completionSec: true,
      country: true,
      region: true,
      userAgent: true,
      createdAt: true,
      campaign: { select: { slug: true, title: true } },
      profile: {
        select: {
          id: true,
          fullName: true,
          email: true,
          status: true,
          tosVersion: true,
          tosAgreedAt: true,
        },
      },
      consent: {
        select: {
          tcVersion: true,
          tcChecksum: true,
          ipHash: true,
          agreedAt: true,
          userAgent: true,
        },
      },
    },
  });

  const serialized: SerializedResponseRow[] = responses.map((r) => {
    const parsedAnswers = safeParseJson<{
      _psychometrics?: { archetypeTitle?: string; primaryMetricValue?: string | number };
    }>(r.answersJson, {});
    return {
      id: r.id,
      respondentRef: r.respondentRef,
      campaignSlug: r.campaign.slug,
      campaignTitle: r.campaign.title,
      attemptNumber: r.attemptNumber,
      completionSec: r.completionSec,
      createdAt: r.createdAt.toISOString(),
      country: r.country,
      region: r.region,
      userAgent: r.userAgent,
      integrity: safeParseJson<SubmissionIntegrityReport | null>(r.integrityFlagsJson, null),
      archetypeTitle: parsedAnswers._psychometrics?.archetypeTitle || null,
      primaryMetricValue: parsedAnswers._psychometrics?.primaryMetricValue ?? null,
      answerLogs: safeParseJson<DetailedAnswerLogItem[]>(r.answerLogsJson, []),
      profile: r.profile
        ? {
            id: r.profile.id,
            fullName: r.profile.fullName,
            email: r.profile.email,
            status: r.profile.status,
            tosVersion: r.profile.tosVersion,
            tosAgreedAt: r.profile.tosAgreedAt.toISOString(),
          }
        : null,
      consent: r.consent
        ? {
            tcVersion: r.consent.tcVersion,
            tcChecksum: r.consent.tcChecksum,
            ipHash: r.consent.ipHash,
            agreedAt: r.consent.agreedAt.toISOString(),
            userAgent: r.consent.userAgent,
          }
        : null,
    };
  });

  const campaignSlugs = campaigns.map((c) => c.slug);

  return (
    <div className="space-y-6">
      <ApertureReveal className="border-b border-[#D8D0C1] pb-5">
        <span className="atelier-mono text-[10px] uppercase tracking-[0.14em] text-[#8C4A32] font-semibold block mb-1">
          Submission Ledger
        </span>
        <h1 className="atelier-display text-2xl sm:text-3xl font-semibold text-[#201E1B]">
          All Saved Answers
        </h1>
        <p className="text-xs sm:text-sm text-[#595247] mt-1">
          Deep-search across all submissions, inspect integrity flags and consent timestamps, or export the exact filtered cohort.
        </p>
      </ApertureReveal>

      <ResponsesTableClient
        responses={serialized}
        campaignSlugs={campaignSlugs}
        page={safePage}
        totalPages={totalPages}
        totalCount={totalCount}
        allResponsesCount={allResponsesCount}
        initialSlug={selectedSlug}
        initialQuery={query}
      />
    </div>
  );
}
