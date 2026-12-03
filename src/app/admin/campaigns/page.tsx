import React from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isAuthenticatedAdmin } from "@/lib/auth";
import type { SubmissionIntegrityReport } from "@/types/dossier";
import {
  CampaignsListClient,
  type CampaignCardItem,
} from "@/components/admin/CampaignsListClient";
import { ApertureReveal } from "@/components/admin/ApertureReveal";

export const dynamic = "force-dynamic";

export default async function AdminCampaignsPage() {
  if (!isAuthenticatedAdmin()) {
    redirect("/admin/login");
  }

  // Lightweight query: explicitly omit multi-KB tcContent and schemaJson
  const campaigns = await db.campaign.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      isActive: true,
      tcVersion: true,
      createdAt: true,
      _count: { select: { responses: true } },
      responses: {
        select: {
          completionSec: true,
          attemptNumber: true,
          integrityFlagsJson: true,
        },
        take: 500,
      },
    },
  });

  const serialized: CampaignCardItem[] = campaigns.map((c) => {
    const count = c.responses.length;
    const avgCompletionSec =
      count > 0
        ? Math.round(
            (c.responses.reduce((acc, r) => acc + r.completionSec, 0) / count) * 10
          ) / 10
        : 0;
    const retakeCount = c.responses.filter((r) => r.attemptNumber > 1).length;
    let speedRunCount = 0;
    for (const r of c.responses) {
      if (r.integrityFlagsJson) {
        try {
          const parsed = JSON.parse(r.integrityFlagsJson) as SubmissionIntegrityReport;
          if (parsed.isSpeedRun) speedRunCount += 1;
        } catch {
          // Ignore malformed JSON
        }
      }
    }
    const speedRunRatePct =
      count > 0 ? Math.round((speedRunCount / count) * 1000) / 10 : 0;

    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      description: c.description,
      isActive: c.isActive,
      tcVersion: c.tcVersion,
      createdAt: c.createdAt.toISOString(),
      responseCount: c._count.responses,
      avgCompletionSec,
      retakeCount,
      speedRunRatePct,
    };
  });

  return (
    <div className="space-y-6">
      <ApertureReveal className="border-b border-[#D8D0C1] pb-5">
        <span className="atelier-mono text-[10px] uppercase tracking-[0.14em] text-[#8C4A32] font-semibold block mb-1">
          Assessment Instruments
        </span>
        <h1 className="atelier-display text-2xl sm:text-3xl font-semibold text-[#201E1B]">
          Manage Quizzes
        </h1>
        <p className="text-xs sm:text-sm text-[#595247] mt-1">
          Open or pause quizzes, monitor pacing &amp; speed-run rates, and inspect declarative schemas and SHA-256 privacy terms.
        </p>
      </ApertureReveal>

      <CampaignsListClient initialCampaigns={serialized} />
    </div>
  );
}
