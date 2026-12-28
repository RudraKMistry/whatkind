"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Code2,
  Cpu,
  Quote,
  RotateCcw,
  Terminal,
} from "lucide-react";

const CRAFT_STACK = [
  "Next.js App Router",
  "TypeScript",
  "Prisma + Neon",
  "Custom SVG Engines",
  "Tactile Washi-Sand UI",
] as const;

const QUOTES = [
  {
    id: "kafka",
    text: "I usually solve problems by letting them devour me.",
    author: "Franz Kafka",
    accent: "border-primary",
  },
  {
    id: "meyer",
    text: "The most oblivious people are often the happiest.",
    author: "George Meyer",
    accent: "border-terracotta",
  },
] as const;

/** Normal CDF approximation (Abramowitz & Stegun) for live bell-curve caliper readout. */
function iqToPercentile(iq: number): number {
  const z = (iq - 100) / 15;
  const absZ = Math.abs(z);
  const t = 1 / (1 + 0.2316419 * absZ);
  const d = 0.39894228 * Math.exp((-z * z) / 2);
  const p =
    d *
    t *
    (0.31938153 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const cdf = z >= 0 ? 1 - p : p;
  return Math.min(99.9, Math.max(0.1, Number((cdf * 100).toFixed(1))));
}

function iqToSvgX(iq: number): number {
  // Symmetric [-3σ, +3σ] -> IQ [55..145] mapped onto SVG X [16..304] (mean 100 -> 160.0 center)
  const clamped = Math.min(145, Math.max(55, iq));
  return 16 + ((clamped - 55) / 90) * 288;
}

function iqToSvgY(iq: number): number {
  const z = (iq - 100) / 15;
  const density = Math.exp(-0.5 * z * z); // 0..1
  return 96 - density * 76;
}

const BELL_CURVE_POINTS = Array.from({ length: 91 }, (_, i) => {
  const iq = 55 + i;
  return `${iqToSvgX(iq).toFixed(2)} ${iqToSvgY(iq).toFixed(2)}`;
});

const BELL_CURVE_PATH = `M ${BELL_CURVE_POINTS.join(" L ")}`;
const BELL_AREA_PATH = `M 16 96 L ${BELL_CURVE_POINTS.join(" L ")} L 304 96 Z`;

export function CreatorDossier() {
  const [decoded, setDecoded] = useState(false);
  const [shockKey, setShockKey] = useState(0);
  const [scrubIq, setScrubIq] = useState<number>(135);
  const [isScrubbingIq, setIsScrubbingIq] = useState<boolean>(false);

  const heroCardRef = useRef<HTMLElement | null>(null);

  // Damped 3D perspective tilt + specular sheen on Hero Masthead
  useEffect(() => {
    const el = heroCardRef.current;
    if (!el) return;

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) return;

    let targetRx = 0;
    let targetRy = 0;
    let currentRx = 0;
    let currentRy = 0;
    let targetMx = 50;
    let targetMy = 50;
    let currentMx = 50;
    let currentMy = 50;
    let rafId = 0;

    const tick = () => {
      currentRx += (targetRx - currentRx) * 0.12;
      currentRy += (targetRy - currentRy) * 0.12;
      currentMx += (targetMx - currentMx) * 0.14;
      currentMy += (targetMy - currentMy) * 0.14;

      el.style.setProperty("--tilt-rx", `${currentRx.toFixed(2)}deg`);
      el.style.setProperty("--tilt-ry", `${currentRy.toFixed(2)}deg`);
      el.style.setProperty("--sheen-x", `${currentMx.toFixed(1)}%`);
      el.style.setProperty("--sheen-y", `${currentMy.toFixed(1)}%`);

      if (
        Math.abs(targetRx - currentRx) > 0.01 ||
        Math.abs(targetRy - currentRy) > 0.01 ||
        Math.abs(targetMx - currentMx) > 0.05 ||
        Math.abs(targetMy - currentMy) > 0.05
      ) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };

    const ensureLoop = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      targetRx = (0.5 - ny) * 4.5;
      targetRy = (nx - 0.5) * 5.5;
      targetMx = Math.min(100, Math.max(0, nx * 100));
      targetMy = Math.min(100, Math.max(0, ny * 100));
      ensureLoop();
    };

    const onPointerLeave = () => {
      targetRx = 0;
      targetRy = 0;
      targetMx = 50;
      targetMy = 50;
      ensureLoop();
    };

    el.addEventListener("pointermove", onPointerMove);
    el.addEventListener("pointerleave", onPointerLeave);
    return () => {
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerleave", onPointerLeave);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleSealClick = () => {
    setDecoded((prev) => !prev);
    setShockKey((k) => k + 1);
  };

  const handleBellPointer = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const relX = (e.clientX - rect.left) / rect.width;
    const svgX = relX * 320;
    const rawIq = 55 + ((svgX - 16) / 288) * 90;
    const clampedIq = Math.round(Math.min(145, Math.max(55, rawIq)));
    setScrubIq(clampedIq);
    setIsScrubbingIq(true);
  };

  const handleBellLeave = () => {
    setIsScrubbingIq(false);
    setScrubIq(135);
  };

  const displayIq = isScrubbingIq ? scrubIq : 135;
  const displayPercentile = iqToPercentile(displayIq);
  const displaySigma = ((displayIq - 100) / 15).toFixed(2);
  const needleX = iqToSvgX(displayIq);
  const needleY = iqToSvgY(displayIq);

  return (
    <div className="min-h-screen bg-canvas text-charcoal-900 flex flex-col">
      {/* Sticky Minimalist Studio Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-[#FBF9F5]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-charcoal-700 hover:text-charcoal-900 transition-colors"
          >
            <ArrowLeft className="h-4 w-4 text-primary" />
            <span>Back to Quizzes</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:px-6 lg:px-8 sm:py-12">
        <div className="max-w-5xl mx-auto space-y-7">
          {/* ==============================================================
              MASTHEAD: 3D TILT STAGE + ASTROLABE RKM SEAL
             ============================================================== */}
          <section
            ref={heroCardRef}
            className="wk-creator-enter wk-creator-tilt-stage rounded-2xl border border-border bg-surface p-6 sm:p-10 shadow-warm-xl relative overflow-hidden"
          >
            {/* Dynamic cursor-tracked warm paper sheen */}
            <div
              aria-hidden="true"
              className="wk-creator-sheen pointer-events-none absolute inset-0"
            />

            <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
              <div className="space-y-4 max-w-2xl">
                <div className="space-y-2.5">
                  <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-charcoal-900 leading-[1.06]">
                    Rudra K Mistry
                  </h1>

                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="wk-creator-chip px-2.5 py-1 rounded-md bg-primary-soft border border-primary/25 text-xs font-mono font-bold text-terracotta">
                      Creator
                    </span>
                    <span className="wk-creator-chip px-2.5 py-1 rounded-md bg-canvas-subtle border border-border text-xs font-mono font-semibold text-charcoal-800">
                      Student
                    </span>
                    <span className="wk-creator-chip px-2.5 py-1 rounded-md bg-canvas-subtle border border-border text-xs font-mono font-semibold text-charcoal-800">
                      Vibe Coder
                    </span>
                  </div>
                </div>

                <p className="text-sm sm:text-lg text-charcoal-800 font-medium leading-relaxed">
                  Math nerd by instinct, developer in the making, building{" "}
                  <span className="text-primary font-semibold">WhatKind</span> out of
                  pure curiosity.
                </p>
              </div>

              {/* Interactive Counter-Rotating Astrolabe RKM Seal */}
              <div className="self-center md:self-auto shrink-0">
                <button
                  type="button"
                  onClick={handleSealClick}
                  aria-pressed={decoded}
                  aria-label="Spin Rudra K Mistry astrolabe seal"
                  className="group relative flex items-center justify-center rounded-full p-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                >
                  {/* Radial shockwave ring on click */}
                  {shockKey > 0 && (
                    <span
                      key={shockKey}
                      aria-hidden="true"
                      className="wk-creator-shockwave pointer-events-none absolute inset-2 rounded-full border-2 border-primary/60"
                    />
                  )}

                  <svg
                    viewBox="0 0 156 156"
                    className="h-36 w-36 sm:h-40 sm:w-40 block"
                    role="img"
                    aria-label="RKM counter-rotating astrolabe seal"
                  >
                    {/* Outer Orbital Ring */}
                    <g
                      className={`wk-creator-seal-outer ${
                        decoded ? "wk-creator-seal-outer--active" : ""
                      }`}
                    >
                      <circle
                        cx="78"
                        cy="78"
                        r="70"
                        fill="#FBF9F5"
                        stroke="#E7E2D8"
                        strokeWidth="1.5"
                      />
                      <circle
                        cx="78"
                        cy="78"
                        r="64"
                        fill="none"
                        stroke="#D97706"
                        strokeWidth="1.3"
                        strokeDasharray="5 7"
                      />
                      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(
                        (deg) => (
                          <line
                            key={deg}
                            x1="78"
                            y1="9"
                            x2="78"
                            y2="16"
                            stroke={deg % 90 === 0 ? "#C2410C" : "#78716C"}
                            strokeWidth={deg % 90 === 0 ? "2" : "1.2"}
                            strokeLinecap="round"
                            transform={`rotate(${deg} 78 78)`}
                          />
                        )
                      )}
                    </g>

                    {/* Middle Counter-Rotating Ring */}
                    <g
                      className={`wk-creator-seal-inner ${
                        decoded ? "wk-creator-seal-inner--active" : ""
                      }`}
                    >
                      <circle
                        cx="78"
                        cy="78"
                        r="53"
                        fill="none"
                        stroke="#1C1917"
                        strokeOpacity="0.22"
                        strokeWidth="1.2"
                        strokeDasharray="2 5"
                      />
                      {[45, 135, 225, 315].map((deg) => (
                        <circle
                          key={deg}
                          cx="78"
                          cy="25"
                          r="2.4"
                          fill="#D97706"
                          transform={`rotate(${deg} 78 78)`}
                        />
                      ))}
                    </g>

                    {/* Inner Espresso Core */}
                    <circle
                      cx="78"
                      cy="78"
                      r="41"
                      fill="#1C1917"
                      stroke="#D97706"
                      strokeWidth="1.6"
                    />
                    <text
                      x="78"
                      y="84"
                      textAnchor="middle"
                      fontSize="21"
                      fontWeight="800"
                      fontFamily="monospace"
                      letterSpacing="2.2"
                      fill="#FBF9F5"
                    >
                      RKM
                    </text>
                  </svg>
                </button>
              </div>
            </div>
          </section>

          {/* ==============================================================
              CONTENT GRID
             ============================================================== */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN: STORY + QUOTES */}
            <div className="lg:col-span-7 space-y-6">
              {/* Origin Bio Card */}
              <article className="wk-creator-enter wk-creator-delay-1 wk-creator-lift rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-warm-md space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-3 text-charcoal-900 font-bold text-base">
                  <Terminal className="h-4 w-4 text-primary" />
                  <h2>Why I Built WhatKind</h2>
                </div>

                <p className="text-sm sm:text-[15px] text-charcoal-800 leading-relaxed">
                  I&apos;m a curious, logic-first math nerd currently pursuing a
                  developer degree. I originally built WhatKind as a personal
                  playground—part self-discovery, part coding practice, and part
                  pure fun. It was never meant to leave my laptop, until a few
                  friends tried it and convinced me to open the doors to everyone.
                </p>
              </article>

              {/* Static Editorial Pull-Quotes */}
              <article className="wk-creator-enter wk-creator-delay-2 wk-creator-lift rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-warm-md space-y-5">
                <div className="flex items-center gap-2 border-b border-border pb-3 text-charcoal-900 font-bold text-base">
                  <Quote className="h-4 w-4 text-terracotta" />
                  <h2>Lines That Stick</h2>
                </div>

                <div className="space-y-3.5">
                  {QUOTES.map((q) => (
                    <blockquote
                      key={q.id}
                      className={`rounded-r-xl border border-border border-l-[3px] ${q.accent} bg-canvas px-4 py-4 space-y-2`}
                    >
                      <p className="text-sm sm:text-base font-serif italic text-charcoal-900 leading-relaxed">
                        &ldquo;{q.text}&rdquo;
                      </p>
                      <footer className="font-mono text-[11px] font-bold uppercase tracking-wider text-charcoal-600">
                        — {q.author}
                      </footer>
                    </blockquote>
                  ))}
                </div>
              </article>
            </div>

            {/* RIGHT COLUMN: IQ 135 CURVE + COLOPHON */}
            <div className="lg:col-span-5 space-y-6">
              {/* Interactive Cognitive Calibration Card (IQ 135) */}
              <article className="wk-creator-enter wk-creator-delay-1 wk-creator-lift rounded-2xl border border-border bg-surface p-6 shadow-warm-md space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <h2 className="text-base font-bold text-charcoal-900">
                    Creator Pattern Score
                  </h2>

                  <div className="flex items-center gap-1.5">
                    {isScrubbingIq && (
                      <button
                        type="button"
                        onClick={handleBellLeave}
                        aria-label="Reset caliper to IQ 135"
                        className="p-1.5 rounded-full border border-border bg-canvas hover:bg-canvas-subtle text-charcoal-600 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    )}
                    <span className="px-3 py-1 rounded-full bg-primary-soft border border-primary/25 font-mono text-xs font-extrabold text-terracotta">
                      IQ {displayIq}
                    </span>
                  </div>
                </div>

                {/* Scrubbable Gaussian Bell Curve */}
                <div className="rounded-tactile border border-border bg-canvas p-3 space-y-2">
                  <svg
                    viewBox="0 0 320 118"
                    onPointerMove={handleBellPointer}
                    onPointerDown={handleBellPointer}
                    onPointerLeave={handleBellLeave}
                    className="w-full h-auto block cursor-ew-resize touch-pan-y"
                    role="img"
                    aria-label="Interactive Gaussian distribution curve pinned at IQ 135"
                  >
                    <defs>
                      <clipPath id="wkCreatorBellClip">
                        <rect x="16" y="14" width={Math.max(0, needleX - 16)} height="84" />
                      </clipPath>
                    </defs>

                    <path
                      clipPath="url(#wkCreatorBellClip)"
                      d={BELL_AREA_PATH}
                      fill="rgba(217, 119, 6, 0.16)"
                    />

                    <line
                      x1="16"
                      y1="96"
                      x2="304"
                      y2="96"
                      stroke="#E7E2D8"
                      strokeWidth="1.5"
                    />
                    <line
                      x1="160"
                      y1="18"
                      x2="160"
                      y2="96"
                      stroke="#78716C"
                      strokeDasharray="3 3"
                      strokeWidth="1.1"
                    />

                    <path
                      pathLength={1}
                      className="wk-creator-curve-draw"
                      d={BELL_CURVE_PATH}
                      fill="none"
                      stroke="#1C1917"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                    />

                    <line
                      x1={needleX}
                      y1="24"
                      x2={needleX}
                      y2="96"
                      stroke="#C2410C"
                      strokeWidth="1.8"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={needleX}
                      cy={needleY}
                      r="5"
                      fill="#D97706"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />

                    <text
                      x="160"
                      y="111"
                      textAnchor="middle"
                      fontSize="9"
                      fontFamily="monospace"
                      fill="#78716C"
                    >
                      100 Avg
                    </text>
                    <text
                      x="272"
                      y="111"
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="bold"
                      fontFamily="monospace"
                      fill="#C2410C"
                    >
                      135
                    </text>
                  </svg>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/70 font-mono text-[11px]">
                    <span className="text-charcoal-600">
                      Percentile:{" "}
                      <strong className="text-charcoal-900">{displayPercentile}%</strong>
                    </span>
                    <span className="text-charcoal-600">
                      Deviation:{" "}
                      <strong className="text-terracotta">
                        {Number(displaySigma) >= 0 ? `+${displaySigma}` : displaySigma}σ
                      </strong>
                    </span>
                  </div>
                </div>
              </article>

              {/* Craft & Pair-Coded Colophon (Rudra + Antigravity) */}
              <article className="wk-creator-enter wk-creator-delay-3 wk-creator-lift rounded-2xl border border-border bg-surface p-6 shadow-warm-md space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div className="flex items-center gap-2 text-charcoal-900 font-bold text-sm">
                    <Code2 className="h-4 w-4 text-terracotta" />
                    <h2>Craft &amp; Colophon</h2>
                  </div>
                  <Cpu className="h-4 w-4 text-charcoal-500" />
                </div>

                <div className="space-y-3 text-xs text-charcoal-700 leading-relaxed">
                  <div className="rounded-tactile bg-canvas-subtle border border-border p-3.5 space-y-1 transition-colors hover:border-primary/40">
                    <div className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-terracotta">
                      Creator · Concept · Direction
                    </div>
                    <div className="text-sm font-bold text-charcoal-900">
                      Rudra K Mistry
                    </div>
                  </div>

                  <div className="rounded-tactile bg-canvas border border-border p-3.5 space-y-1 transition-colors hover:border-primary/40">
                    <div className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-primary">
                      AI Coding Partner
                    </div>
                    <div className="text-sm font-bold text-charcoal-900">
                      Antigravity
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {CRAFT_STACK.map((item) => (
                    <span
                      key={item}
                      className="wk-creator-chip px-2.5 py-1 rounded-md bg-canvas-subtle border border-border font-mono text-[10.5px] font-semibold text-charcoal-700"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </article>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
