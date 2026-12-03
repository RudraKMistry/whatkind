"use client";

import React from "react";
import type { PsychometricResult } from "@/types/survey";
import { IqBellCurve } from "@/components/survey/IqBellCurve";
import { CognitiveRadarChart } from "@/components/survey/CognitiveRadarChart";
import { OceanPentagramChart } from "@/components/survey/OceanPentagramChart";
import { MbtiSpectrumChart } from "@/components/survey/MbtiSpectrumChart";
import { MoralCartesianGrid } from "@/components/survey/MoralCartesianGrid";
import { DarkTriadDeltaChart } from "@/components/survey/DarkTriadDeltaChart";
import { HarryPotterMatchChart } from "@/components/survey/HarryPotterMatchChart";

interface DossierPsychometricChartProps {
  testType: string;
  psychometrics: PsychometricResult | null;
}

function findTraitScore(
  traits: PsychometricResult["traits"],
  key: string,
  fallback = 50
): number {
  const found = traits.find((t) => t.key.toLowerCase() === key.toLowerCase());
  return typeof found?.score === "number" ? found.score : fallback;
}

/**
 * Theme-safe Warm Linen Atelier wrapper around the 6 existing SVG psychometric
 * engines in src/components/survey/.
 */
export function DossierPsychometricChart({
  testType,
  psychometrics,
}: DossierPsychometricChartProps) {
  if (!psychometrics) {
    return (
      <div className="atelier-card p-6 text-xs text-[#595247] italic">
        No psychometric summary was computed for this submission.
      </div>
    );
  }

  const traits = Array.isArray(psychometrics.traits) ? psychometrics.traits : [];
  const effectiveType = psychometrics.testType || testType;

  return (
    <div className="space-y-6">
      {/* Archetype & Primary Metric Banner */}
      <div className="atelier-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="atelier-mono text-[10px] uppercase tracking-[0.14em] text-[#8C4A32] font-semibold">
            {effectiveType.replace(/_/g, " ")}
          </span>
          <h4 className="atelier-display text-xl font-semibold text-[#201E1B]">
            {psychometrics.archetypeTitle}
          </h4>
          {psychometrics.archetypeSubtitle && (
            <p className="text-xs text-[#595247]">{psychometrics.archetypeSubtitle}</p>
          )}
        </div>
        {psychometrics.primaryMetricValue !== undefined && (
          <div className="sm:text-right shrink-0 border-t sm:border-t-0 sm:border-l border-[#D8D0C1] pt-3 sm:pt-0 sm:pl-6">
            <span className="atelier-mono text-[10px] uppercase tracking-[0.12em] text-[#595247] block">
              {psychometrics.primaryMetricLabel || "Primary Index"}
            </span>
            <span className="atelier-display text-2xl font-semibold text-[#8C4A32] atelier-mono">
              {psychometrics.primaryMetricValue}
            </span>
          </div>
        )}
      </div>

      {/* Specialized SVG Chart per Test Type */}
      {effectiveType === "cognitive_iq" && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="atelier-card p-4 sm:p-5 bg-[#FFFFFF]/80 overflow-x-auto">
            <IqBellCurve
              iqScore={psychometrics.iqScore ?? 100}
              sem={psychometrics.sem ?? 4}
              percentile={psychometrics.percentile ?? 50}
              classification={psychometrics.classification || "Average"}
            />
          </div>
          <div className="atelier-card p-4 sm:p-5 bg-[#FFFFFF]/80 overflow-x-auto">
            <CognitiveRadarChart
              gf={findTraitScore(traits, "gf")}
              gv={findTraitScore(traits, "gv")}
              gq={findTraitScore(traits, "gq")}
              gc={findTraitScore(traits, "gc")}
            />
          </div>
        </div>
      )}

      {effectiveType === "mbti_16" && (
        <div className="atelier-card p-4 sm:p-6 bg-[#FFFFFF]/80 overflow-x-auto">
          <MbtiSpectrumChart
            traits={traits}
            mbtiCode={
              typeof psychometrics.primaryMetricValue === "string"
                ? psychometrics.primaryMetricValue
                : undefined
            }
          />
        </div>
      )}

      {effectiveType === "big_five" && (
        <div className="atelier-card p-4 sm:p-6 bg-[#FFFFFF]/80 overflow-x-auto">
          <OceanPentagramChart traits={traits} />
        </div>
      )}

      {effectiveType === "moral_alignment" && (
        <div className="atelier-card p-4 sm:p-6 bg-[#FFFFFF]/80 overflow-x-auto">
          <MoralCartesianGrid
            moralScore={findTraitScore(traits, "moral")}
            orderScore={findTraitScore(traits, "order")}
            alignmentTitle={psychometrics.archetypeTitle}
          />
        </div>
      )}

      {effectiveType === "dark_triad" && (
        <div className="atelier-card p-4 sm:p-6 bg-[#FFFFFF]/80 overflow-x-auto">
          <DarkTriadDeltaChart
            traits={traits}
            compositeIndex={psychometrics.primaryMetricValue}
          />
        </div>
      )}

      {effectiveType === "harry_potter" && psychometrics.characterMatch && (
        <div className="atelier-card p-4 sm:p-6 bg-[#FFFFFF]/80 overflow-x-auto">
          <HarryPotterMatchChart
            traits={traits}
            characterMatch={{
              ...psychometrics.characterMatch,
              topMatches: psychometrics.characterMatch.topMatches.filter(
                (m) => m.isCanon !== false
              ),
            }}
          />
        </div>
      )}

      {/* Trait Breakdown */}
      {traits.length > 0 && (
        <div className="atelier-card p-5 sm:p-6 space-y-4">
          <h5 className="atelier-mono text-[11px] uppercase tracking-[0.12em] text-[#595247] font-semibold">
            Trait Dimensions ({traits.length})
          </h5>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {traits.map((t) => (
              <div
                key={t.key}
                className="p-3.5 rounded border border-[#D8D0C1] bg-[#F5F1E8]/60 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#201E1B]">{t.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="atelier-mono text-[10px] px-1.5 py-0.5 rounded bg-[#EBE4D6] text-[#595247]">
                      {t.level}
                    </span>
                    <span className="atelier-mono text-xs font-bold text-[#8C4A32]">
                      {Math.round(t.score)}
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#EBE4D6] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, Math.max(0, t.score))}%`,
                      backgroundColor: t.color || "#8C4A32",
                    }}
                  />
                </div>
                {t.summary && (
                  <p className="text-[11px] text-[#595247] leading-relaxed">{t.summary}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Detailed Narrative Analysis */}
      {psychometrics.detailedAnalysis && (
        <div className="atelier-card p-5 sm:p-6 space-y-2">
          <h5 className="atelier-mono text-[11px] uppercase tracking-[0.12em] text-[#595247] font-semibold">
            Psychometric Interpretation
          </h5>
          <p className="atelier-prose text-xs sm:text-[13px] text-[#201E1B] whitespace-pre-line">
            {psychometrics.detailedAnalysis}
          </p>
        </div>
      )}
    </div>
  );
}

interface StepPacingBarsProps {
  stepDurations: Record<string, number> | null;
  totalSec: number;
}

/**
 * Clean Warm Linen Atelier horizontal pacing bar chart for per-step quiz durations.
 */
export function StepPacingBars({ stepDurations, totalSec }: StepPacingBarsProps) {
  if (!stepDurations || Object.keys(stepDurations).length === 0) {
    return (
      <div className="text-xs text-[#595247] italic">
        No per-step timing telemetry recorded for this attempt (total: {totalSec}s).
      </div>
    );
  }

  const entries = Object.entries(stepDurations);
  const maxSec = Math.max(1, ...entries.map(([, sec]) => sec));

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-[11px] text-[#595247]">
        <span className="atelier-mono uppercase tracking-wider">Step Pacing Trace</span>
        <span className="atelier-mono">Total: {totalSec}s</span>
      </div>
      <div className="space-y-2">
        {entries.map(([stepId, sec]) => {
          const pct = Math.min(100, Math.max(3, Math.round((sec / maxSec) * 100)));
          const isVeryFast = sec > 0 && sec < 4;
          return (
            <div key={stepId} className="grid grid-cols-12 items-center gap-2 text-xs">
              <span
                className="col-span-4 sm:col-span-3 atelier-mono text-[11px] text-[#595247] truncate"
                title={stepId}
              >
                {stepId}
              </span>
              <div className="col-span-6 sm:col-span-7 h-2 rounded-full bg-[#EBE4D6] overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: isVeryFast ? "#945814" : "#8C4A32",
                  }}
                />
              </div>
              <span
                className={`col-span-2 text-right atelier-mono text-[11px] font-medium ${
                  isVeryFast ? "text-[#945814]" : "text-[#201E1B]"
                }`}
              >
                {sec.toFixed(1)}s
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
