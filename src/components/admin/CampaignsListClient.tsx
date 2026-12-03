"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ApertureReveal } from "@/components/admin/ApertureReveal";
import { CampaignInspectorDrawer } from "@/components/admin/CampaignInspectorDrawer";
import {
  ExternalLink,
  Download,
  Power,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Eye,
} from "lucide-react";

export interface CampaignCardItem {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  isActive: boolean;
  tcVersion: string;
  createdAt: string;
  responseCount: number;
  avgCompletionSec: number;
  retakeCount: number;
  speedRunRatePct: number;
}

export function CampaignsListClient({
  initialCampaigns,
}: {
  initialCampaigns: CampaignCardItem[];
}) {
  const [campaigns, setCampaigns] = useState<CampaignCardItem[]>(initialCampaigns);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const [inspectId, setInspectId] = useState<string | null>(null);

  const handleToggle = async (id: string) => {
    setTogglingId(id);
    setToggleError(null);
    try {
      const res = await fetch(`/api/admin/campaigns/${id}/toggle`, {
        method: "POST",
      });
      const data = await res.json();

      if (res.ok) {
        setCampaigns((prev) =>
          prev.map((c) => (c.id === id ? { ...c, isActive: data.isActive } : c))
        );
      } else {
        setToggleError(data.error || "Could not change quiz status.");
      }
    } catch {
      setToggleError("Network error while updating quiz status.");
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {toggleError && (
        <div className="atelier-card border-[#B33F32]/40 bg-[#B33F32]/5 px-4 py-3 text-xs text-[#B33F32] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{toggleError}</span>
          </div>
          <button
            type="button"
            onClick={() => setToggleError(null)}
            className="underline hover:no-underline font-semibold"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5">
        {campaigns.map((camp, idx) => (
          <ApertureReveal
            key={camp.id}
            delayMs={idx * 40}
            className={`atelier-card p-6 transition-opacity ${
              camp.isActive ? "" : "opacity-80"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="atelier-mono text-xs text-[#201E1B] bg-[#EBE4D6] border border-[#D8D0C1] px-2.5 py-0.5 rounded">
                    /s/{camp.slug}
                  </span>

                  {camp.isActive ? (
                    <span className="atelier-badge-ok inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-medium">
                      <CheckCircle2 className="h-3 w-3" />
                      Open &amp; Taking Answers
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#EBE4D6] text-[#595247] text-[11px] font-medium border border-[#D8D0C1]">
                      Paused / Closed
                    </span>
                  )}

                  <span className="text-xs atelier-mono text-[#595247]">
                    Rules v{camp.tcVersion}
                  </span>
                </div>

                <h3 className="atelier-display text-lg font-semibold text-[#201E1B]">
                  {camp.title}
                </h3>

                {camp.description && (
                  <p className="text-xs text-[#595247] leading-relaxed max-w-2xl">
                    {camp.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-4 pt-1 atelier-mono text-[11px] text-[#595247]">
                  <span>Avg time: {camp.avgCompletionSec}s</span>
                  <span>Retakes: {camp.retakeCount}</span>
                  <span
                    className={
                      camp.speedRunRatePct > 10 ? "text-[#945814] font-semibold" : ""
                    }
                  >
                    Speed-run rate: {camp.speedRunRatePct}%
                  </span>
                </div>
              </div>

              {/* Status Toggle & Metrics Action */}
              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
                <div className="text-right">
                  <span className="block text-[10px] atelier-mono uppercase text-[#595247] font-semibold">
                    Saved Answers
                  </span>
                  <span className="atelier-display text-2xl font-semibold text-[#201E1B]">
                    {camp.responseCount}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggle(camp.id)}
                  disabled={togglingId === camp.id}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border transition-colors ${
                    camp.isActive
                      ? "border-[#B33F32]/35 text-[#B33F32] hover:bg-[#B33F32]/10"
                      : "border-[#3D5A45]/35 text-[#3D5A45] hover:bg-[#3D5A45]/10"
                  }`}
                >
                  {togglingId === camp.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Power className="h-3.5 w-3.5" />
                  )}
                  {camp.isActive ? "Pause Quiz" : "Open Quiz"}
                </button>
              </div>
            </div>

            {/* Sub-footer Links */}
            <div className="mt-5 pt-4 border-t border-[#D8D0C1] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => setInspectId(camp.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#201E1B] hover:bg-[#3A3631] text-[#FAF7F2] font-medium transition-colors"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Inspect Schema &amp; Terms
                </button>

                <Link
                  href={`/admin/responses?slug=${camp.slug}`}
                  className="text-[#8C4A32] font-medium hover:underline"
                >
                  View Answers &rarr;
                </Link>

                <Link
                  href={`/s/${camp.slug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-[#595247] hover:text-[#201E1B]"
                >
                  <ExternalLink className="h-3 w-3" />
                  Open Public Quiz
                </Link>
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`/api/export?format=csv&campaignSlug=${camp.slug}`}
                  download
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D8D0C1] bg-[#F5F1E8] hover:bg-[#EBE4D6] text-[#201E1B] font-medium"
                >
                  <Download className="h-3 w-3 text-[#8C4A32]" />
                  CSV
                </a>
                <a
                  href={`/api/export?format=json&campaignSlug=${camp.slug}`}
                  download
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D8D0C1] bg-[#F5F1E8] hover:bg-[#EBE4D6] text-[#201E1B] font-medium"
                >
                  JSON
                </a>
              </div>
            </div>
          </ApertureReveal>
        ))}
      </div>

      <CampaignInspectorDrawer
        campaignId={inspectId}
        onClose={() => setInspectId(null)}
      />
    </div>
  );
}
