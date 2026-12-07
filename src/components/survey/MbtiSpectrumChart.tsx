"use client";

import type { TraitScoreDefinition } from "@/types/survey";

interface MbtiSpectrumChartProps {
  traits: TraitScoreDefinition[];
  mbtiCode?: string;
}

interface AxisMeta {
  key: string;
  leftCode: string;
  leftLabel: string;
  rightCode: string;
  rightLabel: string;
  accent: string;
}

const AXES: AxisMeta[] = [
  {
    key: "ei",
    leftCode: "E",
    leftLabel: "Extraverted",
    rightCode: "I",
    rightLabel: "Introverted",
    accent: "#D97706",
  },
  {
    key: "sn",
    leftCode: "S",
    leftLabel: "Observant (S)",
    rightCode: "N",
    rightLabel: "Intuitive (N)",
    accent: "#059669",
  },
  {
    key: "tf",
    leftCode: "T",
    leftLabel: "Thinking",
    rightCode: "F",
    rightLabel: "Feeling",
    accent: "#2563EB",
  },
  {
    key: "jp",
    leftCode: "J",
    leftLabel: "Judging",
    rightCode: "P",
    rightLabel: "Perceiving",
    accent: "#7C3AED",
  },
];

const MATRIX_GROUPS: Array<{ group: string; types: string[] }> = [
  { group: "Analysts (NT)", types: ["INTJ", "INTP", "ENTJ", "ENTP"] },
  { group: "Diplomats (NF)", types: ["INFJ", "INFP", "ENFJ", "ENFP"] },
  { group: "Sentinels (SJ)", types: ["ISTJ", "ISFJ", "ESTJ", "ESFJ"] },
  { group: "Explorers (SP)", types: ["ISTP", "ISFP", "ESTP", "ESFP"] },
];

export function MbtiSpectrumChart({ traits, mbtiCode }: MbtiSpectrumChartProps) {
  const computedLetters = AXES.map((axis) => {
    const t = traits.find((tr) => tr.key === axis.key);
    const val = t?.score ?? 50;
    return val >= 50 ? axis.leftCode : axis.rightCode;
  });
  const activeType = (mbtiCode && /^[EI][SN][TF][JP]$/.test(mbtiCode))
    ? mbtiCode
    : computedLetters.join("");

  return (
    <div className="rounded-tactile border border-border bg-surface p-6 sm:p-8 shadow-warm-md space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-wider text-primary font-semibold block">
            MBTI 16 Personalities Spectrum
          </span>
          <h3 className="text-xl font-bold text-charcoal-900 mt-1">
            Your Four Cognitive Preferences
          </h3>
        </div>
        <div className="inline-flex items-center gap-3 px-4 py-2 rounded-xl border border-primary/30 bg-primary/5">
          <span className="text-xs font-mono text-charcoal-600 uppercase">Type Code</span>
          <span className="text-2xl font-mono font-extrabold tracking-widest text-primary">
            {activeType}
          </span>
        </div>
      </div>

      {/* 4 Bipolar Spectrum Tug-of-War Bars */}
      <div className="space-y-6">
        {AXES.map((axis, idx) => {
          const trait = traits.find((t) => t.key === axis.key);
          const firstScore = Math.max(0, Math.min(100, trait?.score ?? 50));
          const leansLeft =
            firstScore > 50
              ? true
              : firstScore < 50
                ? false
                : activeType[idx] === axis.leftCode;
          const winnerPct = leansLeft
            ? Math.max(50, firstScore)
            : Math.max(50, 100 - firstScore);
          const winnerLabel = leansLeft ? axis.leftLabel : axis.rightLabel;
          const markerPos = 100 - firstScore; // 0% = full Left (E/S/T/J), 100% = full Right (I/N/F/P)

          return (
            <div key={axis.key} className="space-y-2">
              <div className="flex items-center justify-between text-xs sm:text-sm font-medium">
                <span className={leansLeft ? "font-bold text-charcoal-900" : "text-charcoal-500"}>
                  {axis.leftLabel}
                </span>
                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-canvas-subtle border border-border text-charcoal-900">
                  {winnerPct}% {winnerLabel}
                </span>
                <span className={!leansLeft ? "font-bold text-charcoal-900" : "text-charcoal-500"}>
                  {axis.rightLabel}
                </span>
              </div>

              <div className="relative h-4 w-full rounded-full bg-canvas-subtle border border-border/80 overflow-hidden">
                {/* Center equilibrium line */}
                <div
                  className="absolute top-0 bottom-0 left-1/2 w-px bg-charcoal-400/50 z-10"
                  aria-hidden="true"
                />
                {/* Filled pull toward winning side */}
                <div
                  className="absolute top-0 bottom-0 rounded-full transition-all duration-700"
                  style={{
                    backgroundColor: axis.accent,
                    opacity: 0.85,
                    left: leansLeft ? `${firstScore === 50 ? 46 : markerPos}%` : "50%",
                    width: `${Math.max(4, Math.abs(50 - markerPos))}%`,
                  }}
                />
                {/* Indicator thumb */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3.5 w-3.5 rounded-full bg-surface border-2 shadow-sm z-20"
                  style={{
                    left: `${Math.max(3, Math.min(97, markerPos))}%`,
                    borderColor: axis.accent,
                  }}
                />
              </div>

              {trait?.summary && (
                <p className="text-xs text-charcoal-600 leading-relaxed">
                  {trait.summary}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* 4x4 16-Type Reference Matrix */}
      <div className="pt-4 border-t border-border space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-mono uppercase tracking-wider text-charcoal-600 font-semibold">
            16-Type Reference Matrix
          </span>
          <span className="text-[11px] font-mono text-charcoal-500">
            Highlighted: {activeType}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MATRIX_GROUPS.map((grp) => (
            <div
              key={grp.group}
              className="rounded-lg border border-border bg-canvas-subtle/60 p-3 space-y-2"
            >
              <span className="block text-[10px] font-mono uppercase tracking-wider text-charcoal-500 font-semibold">
                {grp.group}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {grp.types.map((code) => {
                  const isMatch = code === activeType;
                  return (
                    <div
                      key={code}
                      className={`px-2 py-1.5 rounded text-center font-mono text-xs font-bold border transition-colors ${
                        isMatch
                          ? "bg-primary text-white border-primary shadow-warm-sm"
                          : "bg-surface text-charcoal-700 border-border/70"
                      }`}
                    >
                      {code}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
