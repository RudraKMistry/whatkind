"use client";

import React, { useState } from "react";
import Link from "next/link";
import { LatestResultButton } from "@/components/survey/LatestResultButton";
import { DashboardTour } from "@/components/survey/DashboardTour";
import {
  ArrowRight,
  Brain,
  Sparkles,
  Clock,
  BarChart3,
  Award,
  Scale,
  Zap,
  Compass,
} from "lucide-react";

export interface CampaignSummaryItem {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category?: string;
  testType?: string;
  estimatedMinutes: number;
  questionCount: number;
  responseCount: number;
}

export type QuizTabKey = "self-discovery" | "fun" | "all";

interface CampaignTabsGridProps {
  campaigns: CampaignSummaryItem[];
  initialTab?: QuizTabKey;
  profileToken?: string | null;
  tourAutoStart?: boolean;
}

export function isFunCampaign(camp: Pick<CampaignSummaryItem, "category" | "testType">): boolean {
  return camp.category === "character" || camp.testType === "harry_potter";
}

function getCategoryBadge(category?: string) {
  switch (category) {
    case "personality":
      return {
        label: "Personality (MBTI 16)",
        color: "bg-amber-100 text-amber-800 border-amber-300",
        icon: Sparkles,
      };
    case "cognitive":
      return {
        label: "Thinking & Logic (IQ)",
        color: "bg-blue-100 text-blue-800 border-blue-300",
        icon: Brain,
      };
    case "ethics":
      return {
        label: "Right & Wrong (Values)",
        color: "bg-emerald-100 text-emerald-800 border-emerald-300",
        icon: Scale,
      };
    case "behavioral":
      return {
        label: "Behavior & Mindset",
        color: "bg-purple-100 text-purple-800 border-purple-300",
        icon: Zap,
      };
    case "character":
      return {
        label: "Character Match",
        color: "bg-rose-100 text-rose-800 border-rose-300",
        icon: Sparkles,
      };
    default:
      return {
        label: "Personality & Thinking Quiz",
        color: "bg-stone-100 text-stone-800 border-stone-300",
        icon: Award,
      };
  }
}

function getEngineChip(slug: string, testType?: string) {
  if (slug.includes("cognitive") || testType === "cognitive_iq") {
    return {
      label: "8-Skill Thinking Chart & Score Curve",
      color: "bg-blue-500/10 text-blue-900 border-blue-300",
    };
  }
  if (
    slug.includes("mbti") ||
    slug.includes("personality") ||
    slug.includes("big-five") ||
    testType === "mbti_16" ||
    testType === "big_five"
  ) {
    return {
      label: "16-Type Bipolar Spectrum & 4-Letter Matrix",
      color: "bg-amber-500/10 text-amber-900 border-amber-300",
    };
  }
  if (slug.includes("moral") || testType === "moral_alignment") {
    return {
      label: "2-Axis Values Map",
      color: "bg-emerald-500/10 text-emerald-900 border-emerald-300",
    };
  }
  if (slug.includes("dark") || testType === "dark_triad") {
    return {
      label: "3-Trait Behavior Triangle & Average Ring",
      color: "bg-rose-500/10 text-rose-900 border-rose-300",
    };
  }
  if (slug.includes("harry-potter") || testType === "harry_potter") {
    return {
      label: "6-Trait Character Match Chart",
      color: "bg-rose-500/10 text-rose-900 border-rose-300",
    };
  }
  return {
    label: "Clear Score Breakdown Chart",
    color: "bg-stone-100 text-stone-800 border-stone-300",
  };
}

export function CampaignTabsGrid({
  campaigns,
  initialTab = "self-discovery",
  profileToken,
  tourAutoStart = true,
}: CampaignTabsGridProps) {
  const [activeTab, setActiveTab] = useState<QuizTabKey>(initialTab);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [hasSavedLatestInDom, setHasSavedLatestInDom] = useState(false);

  React.useEffect(() => {
    if (tourStep !== 1) return;
    setHasSavedLatestInDom(
      document.querySelector('[data-tour-target="latest-result-btn"]') !== null
    );
  }, [tourStep, activeTab]);

  const selfDiscoveryCampaigns = campaigns.filter((c) => !isFunCampaign(c));
  const funCampaigns = campaigns.filter((c) => isFunCampaign(c));

  const visibleCampaigns =
    activeTab === "self-discovery"
      ? selfDiscoveryCampaigns
      : activeTab === "fun"
        ? funCampaigns
        : campaigns;

  const handleSelectTab = (tab: QuizTabKey) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (tab === "self-discovery") {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", tab);
      }
      window.history.replaceState({}, "", url.toString());
    }
  };

  const tabs: Array<{ key: QuizTabKey; label: string; count: number; icon: React.ComponentType<{ className?: string }> }> = [
    {
      key: "self-discovery",
      label: "Self-Discovery",
      count: selfDiscoveryCampaigns.length,
      icon: Compass,
    },
    {
      key: "fun",
      label: "Fun & Fandom",
      count: funCampaigns.length,
      icon: Sparkles,
    },
    {
      key: "all",
      label: "All Quizzes",
      count: campaigns.length,
      icon: Award,
    },
  ];

  const tabSubtitle =
    activeTab === "fun"
      ? "Playful character & fandom matches—still built to reveal WhatKind of legend you are."
      : activeTab === "all"
        ? "Both deep self-exploring assessments and lighthearted character matches in one view."
        : "Core personality, thinking, ethics, and mindset quizzes to uncover WhatKind of person drives your choices.";

  return (
    <div className="space-y-6">
      {/* Header + Segmented Collection Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-primary" />
            <h2 className="text-xl font-bold text-charcoal-900 font-sans">
              Pick WhatKind of Quiz Calls to You
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-charcoal-600">{tabSubtitle}</p>
        </div>

        <div
          role="tablist"
          data-tour-target="collections-tabs"
          aria-label="Quiz collections"
          className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-canvas-subtle border border-border self-start sm:self-auto"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleSelectTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-surface text-charcoal-900 border border-border shadow-warm-sm"
                    : "text-charcoal-600 hover:text-charcoal-900 border border-transparent"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 ${isActive ? "text-primary" : ""}`} />
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.5 rounded-full ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "bg-charcoal-200/50 text-charcoal-600"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiz Grid */}
      {visibleCampaigns.length === 0 ? (
        <div className="rounded-tactile border border-border bg-surface p-8 text-center text-sm text-charcoal-600">
          No active quizzes are currently in this collection.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {visibleCampaigns.map((camp, idx) => {
            const badge = getCategoryBadge(camp.category);
            const engineChip = getEngineChip(camp.slug, camp.testType);
            const BadgeIcon = badge.icon;
            const isFirstCard = idx === 0;

            return (
              <div
                key={camp.id}
                className="rounded-tactile border border-border bg-surface p-6 shadow-warm-md hover:shadow-warm-lg hover:border-primary/50 transition-all duration-200 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold tracking-wide uppercase font-mono ${badge.color}`}
                    >
                      <BadgeIcon className="h-3 w-3" />
                      {badge.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-mono text-charcoal-500">
                      <BarChart3 className="h-3 w-3 text-primary" />
                      {camp.responseCount} finished
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-charcoal-900 leading-snug">
                    {camp.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-charcoal-700 leading-relaxed line-clamp-3">
                    {camp.description}
                  </p>

                  <div className="pt-1">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-mono font-medium ${engineChip.color}`}
                    >
                      <Zap className="h-3 w-3 text-primary shrink-0" />
                      <span>{engineChip.label}</span>
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-border/60 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 text-xs text-charcoal-500 font-mono">
                    <span>{camp.questionCount} questions</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      ~{camp.estimatedMinutes} min
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <LatestResultButton slug={camp.slug} />
                    {isFirstCard && tourStep === 1 && !hasSavedLatestInDom && (
                      <span
                        data-tour-target="latest-result-preview"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-border bg-canvas-subtle text-charcoal-900 text-xs sm:text-sm font-semibold shadow-warm-xs"
                      >
                        <BarChart3 className="h-3.5 w-3.5 text-primary" />
                        <span>Latest Result</span>
                      </span>
                    )}
                    <Link
                      href={`/s/${camp.slug}`}
                      data-tour-target={isFirstCard ? "start-quiz-first" : undefined}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-xs sm:text-sm font-semibold shadow-warm-sm transition-all hover:-translate-y-0.5"
                    >
                      <span>See WhatKind</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <DashboardTour
        profileToken={profileToken}
        autoStart={tourAutoStart}
        onStepChange={setTourStep}
      />
    </div>
  );
}
