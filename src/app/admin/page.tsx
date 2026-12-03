import React from "react";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { isAuthenticatedAdmin } from "@/lib/auth";
import {
  OverviewClient,
  type OverviewCampaignRow,
  type OverviewRecentResponseRow,
} from "@/components/admin/OverviewClient";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  if (!isAuthenticatedAdmin()) {
    redirect("/admin/login");
  }

  const [
    totalResponses,
    totalCampaigns,
    activeCampaigns,
    totalConsents,
    avgDurationResult,
    totalProfiles,
    flaggedProfiles,
    verifiedProfiles,
    campaigns,
    recentResponses,
  ] = await Promise.all([
    db.response.count(),
    db.campaign.count(),
    db.campaign.count({ where: { isActive: true } }),
    db.consentLog.count(),
    db.response.aggregate({ _avg: { completionSec: true } }),
    db.respondentProfile.count(),
    db.respondentProfile.count({ where: { status: "FLAGGED" } }),
    db.respondentProfile.count({ where: { isVerified: true } }),
    db.campaign.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        slug: true,
        title: true,
        isActive: true,
        tcVersion: true,
        _count: { select: { responses: true } },
      },
    }),
    db.response.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        respondentRef: true,
        completionSec: true,
        attemptNumber: true,
        createdAt: true,
        profileId: true,
        campaign: { select: { slug: true, title: true } },
        profile: { select: { fullName: true, status: true } },
        consent: { select: { tcVersion: true } },
      },
    }),
  ]);

  const avgSeconds = Math.round(avgDurationResult._avg.completionSec || 0);
  const avgDurationFormatted =
    avgSeconds >= 60
      ? `${Math.floor(avgSeconds / 60)}m ${avgSeconds % 60}s`
      : `${avgSeconds}s`;

  const privacyPct =
    totalResponses > 0
      ? Math.round((totalConsents / totalResponses) * 1000) / 10
      : 100;

  const serializedCampaigns: OverviewCampaignRow[] = campaigns.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    isActive: c.isActive,
    tcVersion: c.tcVersion,
    responseCount: c._count.responses,
  }));

  const serializedRecent: OverviewRecentResponseRow[] = recentResponses.map((r) => ({
    id: r.id,
    respondentRef: r.respondentRef,
    campaignSlug: r.campaign.slug,
    campaignTitle: r.campaign.title,
    completionSec: r.completionSec,
    attemptNumber: r.attemptNumber,
    createdAt: r.createdAt.toISOString(),
    profileId: r.profileId,
    profileName: r.profile?.fullName || null,
    profileStatus: r.profile?.status || null,
    tcVersion: r.consent?.tcVersion || null,
  }));

  return (
    <OverviewClient
      stats={{
        totalResponses,
        totalCampaigns,
        activeCampaigns,
        totalConsents,
        privacyPct,
        avgDurationFormatted,
        totalProfiles,
        flaggedProfiles,
        verifiedProfiles,
      }}
      campaigns={serializedCampaigns}
      recentResponses={serializedRecent}
    />
  );
}
