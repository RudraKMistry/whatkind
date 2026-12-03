"use client";

import React, { useEffect, useState, useCallback } from "react";
import type { SurveySchemaDefinition } from "@/types/survey";
import { ApertureReveal, ApertureIrisMark } from "@/components/admin/ApertureReveal";
import { StepPacingBars } from "@/components/admin/DossierCharts";
import {
  X,
  AlertTriangle,
  FileText,
  Layers,
  ShieldCheck,
  BarChart3,
} from "lucide-react";

interface QuestionAnalyticItem {
  stepId: string;
  stepTitle: string;
  questionId: string;
  questionTitle: string;
  questionType: string;
  traitKey: string | null;
  isReverse: boolean;
  answeredCount: number;
  distribution: Record<string, number>;
}

interface CampaignDetailResponse {
  campaign: {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    isActive: boolean;
    tcVersion: string;
    tcChecksum: string;
    tcContent: string;
    schema: SurveySchemaDefinition | null;
    createdAt: string;
    updatedAt: string;
    responseCount: number;
    consentCount: number;
  };
  analytics: {
    totalResponses: number;
    avgCompletionSec: number;
    retakeCount: number;
    speedRunCount: number;
    straightLinedCount: number;
    flaggedCount: number;
    speedRunRatePct: number;
    avgStepDurations: Record<string, number>;
    questionAnalytics: QuestionAnalyticItem[];
  };
}

interface CampaignInspectorDrawerProps {
  campaignId: string | null;
  onClose: () => void;
}

export function CampaignInspectorDrawer({
  campaignId,
  onClose,
}: CampaignInspectorDrawerProps) {
  const [data, setData] = useState<CampaignDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"analytics" | "schema" | "terms">(
    "analytics"
  );

  const fetchDetail = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/campaigns/${id}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Could not load campaign inspector.");
        setData(null);
      } else {
        setData(json);
      }
    } catch {
      setError("Network error while loading campaign details.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!campaignId) {
      setData(null);
      setError(null);
      return;
    }
    setActiveTab("analytics");
    fetchDetail(campaignId);
  }, [campaignId, fetchDetail]);

  useEffect(() => {
    if (!campaignId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [campaignId, onClose]);

  if (!campaignId) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#201E1B]/45"
      role="dialog"
      aria-modal="true"
      aria-label="Campaign Schema and Terms Inspector"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-[#F5F1E8] border-l border-[#D8D0C1] h-full flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="atelier-shelf border-b px-5 sm:px-7 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="atelier-mono text-[10px] uppercase tracking-[0.14em] text-[#8C4A32] font-semibold block">
              Quiz Schema &amp; Terms Inspector
            </span>
            <h2 className="atelier-display text-lg sm:text-xl font-semibold text-[#201E1B] truncate">
              {data ? data.campaign.title : "Loading Quiz…"}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector drawer"
            className="p-1.5 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] text-[#595247] hover:text-[#201E1B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8 space-y-6">
          {loading && (
            <ApertureReveal className="py-20 flex flex-col items-center justify-center gap-4">
              <ApertureIrisMark size={44} label="Loading Campaign Inspector" />
              <p className="atelier-mono text-xs text-[#595247]">
                Loading declarative schema, pacing telemetry &amp; terms…
              </p>
            </ApertureReveal>
          )}

          {!loading && error && (
            <ApertureReveal className="atelier-card p-6 space-y-3 border-[#B33F32]/40">
              <div className="flex items-center gap-2 text-[#B33F32] font-semibold text-sm">
                <AlertTriangle className="h-4 w-4" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => fetchDetail(campaignId)}
                className="px-3 py-1.5 rounded bg-[#8C4A32] text-[#FAF7F2] text-xs font-medium"
              >
                Retry
              </button>
            </ApertureReveal>
          )}

          {!loading && !error && data && (
            <div className="space-y-6">
              {/* Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-[#D8D0C1] pb-4">
                <button
                  type="button"
                  onClick={() => setActiveTab("analytics")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border ${
                    activeTab === "analytics"
                      ? "bg-[#201E1B] text-[#FAF7F2] border-[#201E1B]"
                      : "bg-[#FAF7F2] text-[#595247] border-[#D8D0C1]"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Analytics &amp; Pacing
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("schema")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border ${
                    activeTab === "schema"
                      ? "bg-[#201E1B] text-[#FAF7F2] border-[#201E1B]"
                      : "bg-[#FAF7F2] text-[#595247] border-[#D8D0C1]"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Schema ({data.analytics.questionAnalytics.length} items)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("terms")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium border ${
                    activeTab === "terms"
                      ? "bg-[#201E1B] text-[#FAF7F2] border-[#201E1B]"
                      : "bg-[#FAF7F2] text-[#595247] border-[#D8D0C1]"
                  }`}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Terms &amp; SHA-256
                </button>
              </div>

              {activeTab === "analytics" && (
                <ApertureReveal className="space-y-6">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="atelier-card p-4 space-y-1">
                      <span className="atelier-mono text-[10px] uppercase text-[#595247] block">
                        Responses
                      </span>
                      <span className="atelier-display text-2xl font-semibold text-[#201E1B]">
                        {data.analytics.totalResponses}
                      </span>
                    </div>
                    <div className="atelier-card p-4 space-y-1">
                      <span className="atelier-mono text-[10px] uppercase text-[#595247] block">
                        Avg Duration
                      </span>
                      <span className="atelier-display text-2xl font-semibold text-[#201E1B]">
                        {data.analytics.avgCompletionSec}s
                      </span>
                    </div>
                    <div className="atelier-card p-4 space-y-1">
                      <span className="atelier-mono text-[10px] uppercase text-[#595247] block">
                        Retakes
                      </span>
                      <span className="atelier-display text-2xl font-semibold text-[#201E1B]">
                        {data.analytics.retakeCount}
                      </span>
                    </div>
                    <div className="atelier-card p-4 space-y-1">
                      <span className="atelier-mono text-[10px] uppercase text-[#595247] block">
                        Speed-Run Rate
                      </span>
                      <span className="atelier-display text-2xl font-semibold text-[#945814]">
                        {data.analytics.speedRunRatePct}%
                      </span>
                    </div>
                  </div>

                  <div className="atelier-card p-5 space-y-4">
                    <h3 className="atelier-display text-base font-semibold text-[#201E1B]">
                      Average Step Pacing
                    </h3>
                    <StepPacingBars
                      stepDurations={data.analytics.avgStepDurations}
                      totalSec={data.analytics.avgCompletionSec}
                    />
                  </div>
                </ApertureReveal>
              )}

              {activeTab === "schema" && (
                <ApertureReveal className="space-y-3">
                  {data.analytics.questionAnalytics.map((q, idx) => (
                    <div key={q.questionId} className="atelier-card p-4 space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="atelier-mono text-[10px] text-[#8C4A32] font-semibold">
                          {idx + 1}. {q.stepTitle} · {q.questionId}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span className="atelier-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EBE4D6] text-[#595247]">
                            {q.questionType}
                          </span>
                          {q.traitKey && (
                            <span className="atelier-mono text-[10px] px-1.5 py-0.5 rounded bg-[#3D5A45]/10 text-[#3D5A45]">
                              trait: {q.traitKey}
                            </span>
                          )}
                          {q.isReverse && (
                            <span className="atelier-badge-warn atelier-mono text-[10px] px-1.5 py-0.5 rounded">
                              reverse-keyed
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="font-medium text-[#201E1B]">{q.questionTitle}</p>
                      <div className="atelier-mono text-[11px] text-[#595247]">
                        Answered {q.answeredCount} times
                      </div>
                    </div>
                  ))}
                </ApertureReveal>
              )}

              {activeTab === "terms" && (
                <ApertureReveal className="space-y-4">
                  <div className="atelier-card p-5 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="atelier-mono text-[10px] uppercase text-[#595247]">
                        Active Rules Version
                      </span>
                      <span className="atelier-mono font-semibold text-[#201E1B]">
                        v{data.campaign.tcVersion}
                      </span>
                    </div>
                    <div>
                      <span className="atelier-mono text-[10px] uppercase text-[#595247] block mb-1">
                        SHA-256 Checksum
                      </span>
                      <div className="atelier-mono text-[11px] bg-[#F5F1E8] p-2.5 rounded border border-[#D8D0C1] break-all text-[#201E1B]">
                        {data.campaign.tcChecksum}
                      </div>
                    </div>
                  </div>

                  <div className="atelier-card p-5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#201E1B]">
                      <FileText className="h-4 w-4 text-[#8C4A32]" />
                      <span>Terms &amp; Conditions Text</span>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-xs text-[#201E1B] leading-relaxed bg-[#F5F1E8] p-4 rounded border border-[#D8D0C1] max-h-96 overflow-y-auto">
                      {data.campaign.tcContent}
                    </pre>
                  </div>
                </ApertureReveal>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
