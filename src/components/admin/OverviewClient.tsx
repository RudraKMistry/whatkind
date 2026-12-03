"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ApertureReveal } from "@/components/admin/ApertureReveal";
import { DossierDrawer } from "@/components/admin/DossierDrawer";
import {
  Users,
  Layers,
  Clock,
  ShieldCheck,
  ArrowRight,
  Download,
  FileJson,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Eye,
} from "lucide-react";

export interface OverviewCampaignRow {
  id: string;
  slug: string;
  title: string;
  isActive: boolean;
  tcVersion: string;
  responseCount: number;
}

export interface OverviewRecentResponseRow {
  id: string;
  respondentRef: string | null;
  campaignSlug: string;
  campaignTitle: string;
  completionSec: number;
  attemptNumber: number;
  createdAt: string;
  profileId: string | null;
  profileName: string | null;
  profileStatus: string | null;
  tcVersion: string | null;
}

interface OverviewClientProps {
  stats: {
    totalResponses: number;
    totalCampaigns: number;
    activeCampaigns: number;
    totalConsents: number;
    privacyPct: number;
    avgDurationFormatted: string;
    totalProfiles: number;
    flaggedProfiles: number;
    verifiedProfiles: number;
  };
  campaigns: OverviewCampaignRow[];
  recentResponses: OverviewRecentResponseRow[];
}

export function OverviewClient({
  stats,
  campaigns,
  recentResponses,
}: OverviewClientProps) {
  const [drawerProfileId, setDrawerProfileId] = useState<string | null>(null);

  const privacyHealthy = stats.privacyPct >= 100;

  return (
    <div className="space-y-8">
      {/* Header */}
      <ApertureReveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#D8D0C1] pb-6">
        <div>
          <span className="atelier-mono text-[10px] uppercase tracking-[0.14em] text-[#8C4A32] font-semibold block mb-1">
            Atelier Intelligence Console
          </span>
          <h1 className="atelier-display text-2xl sm:text-3xl font-semibold text-[#201E1B]">
            Dashboard Overview
          </h1>
          <p className="text-xs sm:text-sm text-[#595247] mt-1">
            Monitor quiz completions, respondent profiles, consent integrity, and open dossiers directly.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <a
            href="/api/export?format=csv"
            download
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#8C4A32] hover:bg-[#753C27] text-[#FAF7F2] text-xs font-medium transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Download All (CSV)
          </a>
          <a
            href="/api/export?format=json"
            download
            className="inline-flex items-center gap-2 px-4 py-2 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] text-[#201E1B] text-xs font-medium transition-colors"
          >
            <FileJson className="h-3.5 w-3.5 text-[#8C4A32]" />
            Download All (JSON)
          </a>
        </div>
      </ApertureReveal>

      {/* KPI Metric Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <ApertureReveal delayMs={40} className="atelier-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[#595247]">
            <span className="atelier-mono text-[10px] uppercase tracking-wider font-semibold">
              People Profiles
            </span>
            <Users className="h-4 w-4 text-[#8C4A32]" />
          </div>
          <div className="atelier-display text-3xl font-semibold text-[#201E1B]">
            {stats.totalProfiles}
          </div>
          <span className="block text-[11px] text-[#595247] atelier-mono">
            {stats.verifiedProfiles} verified ·{" "}
            <span className={stats.flaggedProfiles > 0 ? "text-[#945814] font-semibold" : ""}>
              {stats.flaggedProfiles} flagged
            </span>
          </span>
        </ApertureReveal>

        <ApertureReveal delayMs={80} className="atelier-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[#595247]">
            <span className="atelier-mono text-[10px] uppercase tracking-wider font-semibold">
              Total Answers
            </span>
            <Layers className="h-4 w-4 text-[#8C4A32]" />
          </div>
          <div className="atelier-display text-3xl font-semibold text-[#201E1B]">
            {stats.totalResponses}
          </div>
          <span className="block text-[11px] text-[#595247] atelier-mono">
            Across {stats.totalCampaigns} quizzes
          </span>
        </ApertureReveal>

        <ApertureReveal delayMs={120} className="atelier-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[#595247]">
            <span className="atelier-mono text-[10px] uppercase tracking-wider font-semibold">
              Open Quizzes
            </span>
            <Layers className="h-4 w-4 text-[#3D5A45]" />
          </div>
          <div className="atelier-display text-3xl font-semibold text-[#201E1B]">
            {stats.activeCampaigns}{" "}
            <span className="text-lg text-[#595247] font-normal">/ {stats.totalCampaigns}</span>
          </div>
          <span className="block text-[11px] text-[#3D5A45] font-medium">
            Currently accepting answers
          </span>
        </ApertureReveal>

        <ApertureReveal delayMs={160} className="atelier-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[#595247]">
            <span className="atelier-mono text-[10px] uppercase tracking-wider font-semibold">
              Average Time
            </span>
            <Clock className="h-4 w-4 text-[#8C4A32]" />
          </div>
          <div className="atelier-display text-3xl font-semibold text-[#201E1B]">
            {stats.avgDurationFormatted}
          </div>
          <span className="block text-[11px] text-[#595247] atelier-mono">
            Across all finished quizzes
          </span>
        </ApertureReveal>

        <ApertureReveal delayMs={200} className="atelier-card p-5 space-y-2">
          <div className="flex items-center justify-between text-[#595247]">
            <span className="atelier-mono text-[10px] uppercase tracking-wider font-semibold">
              Privacy Records
            </span>
            <ShieldCheck
              className={`h-4 w-4 ${privacyHealthy ? "text-[#3D5A45]" : "text-[#945814]"}`}
            />
          </div>
          <div
            className={`atelier-display text-3xl font-semibold ${
              privacyHealthy ? "text-[#3D5A45]" : "text-[#945814]"
            }`}
          >
            {stats.privacyPct}%
          </div>
          <span className="block text-[11px] text-[#595247] atelier-mono">
            {stats.totalConsents} / {stats.totalResponses} consent logs
          </span>
        </ApertureReveal>
      </div>

      {/* Campaigns Breakdown Section */}
      <ApertureReveal delayMs={240} className="atelier-card overflow-hidden">
        <div className="p-5 border-b border-[#D8D0C1] flex items-center justify-between bg-[#EBE4D6]/50">
          <div>
            <h2 className="atelier-display text-base font-semibold text-[#201E1B]">
              Quizzes &amp; Status
            </h2>
            <p className="text-xs text-[#595247]">
              All quizzes on the site and total completions per instrument.
            </p>
          </div>
          <Link
            href="/admin/campaigns"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#8C4A32] hover:text-[#753C27] transition-colors"
          >
            Manage Quizzes
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#595247]">
            <thead className="bg-[#F5F1E8] border-b border-[#D8D0C1] atelier-mono uppercase text-[10px] text-[#595247]">
              <tr>
                <th className="px-5 py-3 font-semibold">Quiz Name</th>
                <th className="px-5 py-3 font-semibold">Web Link</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Answers</th>
                <th className="px-5 py-3 font-semibold">Rules Version</th>
                <th className="px-5 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D8D0C1]">
              {campaigns.map((camp) => (
                <tr key={camp.id} className="hover:bg-[#F5F1E8]/70 transition-colors">
                  <td className="px-5 py-3.5 font-medium text-[#201E1B]">
                    {camp.title}
                  </td>
                  <td className="px-5 py-3.5 atelier-mono text-[#595247]">
                    /s/{camp.slug}
                  </td>
                  <td className="px-5 py-3.5">
                    {camp.isActive ? (
                      <span className="atelier-badge-ok inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#3D5A45]" />
                        Open
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#EBE4D6] text-[#595247] text-[11px] font-medium border border-[#D8D0C1]">
                        Closed
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 atelier-mono font-medium text-[#201E1B]">
                    {camp.responseCount}
                  </td>
                  <td className="px-5 py-3.5 atelier-mono text-[#595247]">
                    v{camp.tcVersion}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      href={`/s/${camp.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-[11px] text-[#595247] hover:text-[#201E1B] transition-colors"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open Quiz
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ApertureReveal>

      {/* Recent Submissions Feed (Clickable to open DossierDrawer) */}
      <ApertureReveal delayMs={280} className="atelier-card overflow-hidden">
        <div className="p-5 border-b border-[#D8D0C1] flex items-center justify-between bg-[#EBE4D6]/50">
          <div>
            <h2 className="atelier-display text-base font-semibold text-[#201E1B]">
              Latest Answers
            </h2>
            <p className="text-xs text-[#595247]">
              Click any respondent row to open their split-view Intelligence Dossier.
            </p>
          </div>
          <Link
            href="/admin/responses"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#8C4A32] hover:text-[#753C27] transition-colors"
          >
            See All Answers
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentResponses.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#595247] atelier-mono">
            No answers saved yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#595247]">
              <thead className="bg-[#F5F1E8] border-b border-[#D8D0C1] atelier-mono uppercase text-[10px] text-[#595247]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Respondent</th>
                  <th className="px-5 py-3 font-semibold">Quiz</th>
                  <th className="px-5 py-3 font-semibold">Attempt</th>
                  <th className="px-5 py-3 font-semibold">Time Taken</th>
                  <th className="px-5 py-3 font-semibold">Privacy Check</th>
                  <th className="px-5 py-3 font-semibold text-right">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8D0C1]">
                {recentResponses.map((resp) => (
                  <tr
                    key={resp.id}
                    onClick={() => {
                      if (resp.profileId) setDrawerProfileId(resp.profileId);
                    }}
                    className={`transition-colors ${
                      resp.profileId
                        ? "hover:bg-[#EBE4D6]/45 cursor-pointer"
                        : "hover:bg-[#F5F1E8]/60"
                    }`}
                  >
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-[#201E1B]">
                        {resp.profileName || resp.respondentRef || resp.id.substring(0, 10)}
                      </div>
                      <div className="atelier-mono text-[10px] text-[#595247]">
                        {resp.respondentRef || resp.id.substring(0, 10)}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 atelier-mono text-[#201E1B]">
                      /{resp.campaignSlug}
                    </td>
                    <td className="px-5 py-3.5 atelier-mono">
                      #{resp.attemptNumber}
                    </td>
                    <td className="px-5 py-3.5 atelier-mono">{resp.completionSec}s</td>
                    <td className="px-5 py-3.5">
                      {resp.tcVersion ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#3D5A45] font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Agreed (v{resp.tcVersion})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[#945814] font-medium">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Missing Consent
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {resp.profileId ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDrawerProfileId(resp.profileId);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#8C4A32] hover:text-[#FAF7F2] text-[#201E1B] text-[11px] font-medium transition-colors"
                        >
                          <Eye className="h-3 w-3" />
                          Dossier
                        </button>
                      ) : (
                        <span className="atelier-mono text-[10px] text-[#595247]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ApertureReveal>

      <DossierDrawer
        profileId={drawerProfileId}
        onClose={() => setDrawerProfileId(null)}
      />
    </div>
  );
}
