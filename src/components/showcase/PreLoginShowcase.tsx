"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  Check,
  KeyRound,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AuthPortalGate } from "@/components/auth/AuthPortalGate";
import { UpdateLogButton } from "@/components/ui/UpdateLogButton";
import { DEFAULT_TC_VERSION } from "@/lib/terms";

type CssVarStyle = React.CSSProperties & Record<`--${string}`, string | number>;

interface QuizShowcaseCard {
  id: string;
  badge: string;
  accent: string;
  softBg: string;
  title: string;
  meta: string;
  engine: string;
  desc: string;
  dx: string;
  dy: string;
  rot: string;
  z: number;
}

const SHOWCASE_QUIZZES: readonly QuizShowcaseCard[] = [
  {
    id: "mbti",
    badge: "Personality · MBTI 16",
    accent: "#D97706",
    softBg: "rgba(217, 119, 6, 0.12)",
    title: "MBTI 16 Personalities Assessment",
    meta: "32q · 7m",
    engine: "4-Axis Bipolar Spectrum",
    desc: "Extraverted vs Introverted, Observant vs Intuitive, Thinking vs Feeling, and Judging vs Perceiving.",
    dx: "186%",
    dy: "12px",
    rot: "-9deg",
    z: 1,
  },
  {
    id: "iq",
    badge: "Thinking & Logic · IQ",
    accent: "#2563EB",
    softBg: "rgba(37, 99, 235, 0.12)",
    title: "Pattern & Logic Thinking Test (IQ)",
    meta: "36q · 8m",
    engine: "Bell Curve (±4) + 8-Skill Radar",
    desc: "36 progressively calibrated pattern, spatial rotation, and deductive reasoning puzzles.",
    dx: "93%",
    dy: "4px",
    rot: "-4.5deg",
    z: 2,
  },
  {
    id: "moral",
    badge: "Right & Wrong · Values",
    accent: "#059669",
    softBg: "rgba(5, 150, 105, 0.12)",
    title: "Moral Choices & Values Test",
    meta: "24q · 4m",
    engine: "2-Axis Values Map",
    desc: "Everyday ethical dilemmas mapped across Rule-Following vs Free-Spirited and Helping vs Self-First.",
    dx: "0%",
    dy: "-4px",
    rot: "0deg",
    z: 5,
  },
  {
    id: "dark-triad",
    badge: "Behavior & Mindset",
    accent: "#7C3AED",
    softBg: "rgba(124, 58, 237, 0.12)",
    title: "Dark Triad Personality Profile",
    meta: "27q · 4m",
    engine: "Triangle vs 35% Avg Ring",
    desc: "Strategic persuasion, need for praise & status, and cold risk-taking vs the 35% population baseline.",
    dx: "-93%",
    dy: "4px",
    rot: "4.5deg",
    z: 2,
  },
  {
    id: "harry-potter",
    badge: "Character Match",
    accent: "#C2410C",
    softBg: "rgba(194, 65, 12, 0.12)",
    title: "Which Harry Potter Character Are You?",
    meta: "36q · 6m",
    engine: "6-Trait Canon Match",
    desc: "Blends agree/disagree prompts and Hogwarts dilemmas across 14 book-canon character blueprints.",
    dx: "-186%",
    dy: "12px",
    rot: "9deg",
    z: 1,
  },
];

const MBTI_SAMPLE_POLES = [
  { left: "E · Extraverted", right: "I · Introverted", pct: 68, tag: "68% I", color: "#D97706" },
  { left: "S · Observant", right: "N · Intuitive", pct: 74, tag: "74% N", color: "#059669" },
  { left: "T · Thinking", right: "F · Feeling", pct: 61, tag: "61% T", color: "#2563EB" },
  { left: "J · Judging", right: "P · Perceiving", pct: 58, tag: "58% J", color: "#7C3AED" },
] as const;

const HP_SAMPLE_TRAITS = [
  { label: "Logic & Book Smarts", pct: 88, color: "#2563EB" },
  { label: "Kindness & Growth", pct: 85, color: "#059669" },
  { label: "Bravery & Nerve", pct: 82, color: "#C2410C" },
  { label: "Loyalty & Friendship", pct: 79, color: "#D97706" },
  { label: "Independence", pct: 71, color: "#7C3AED" },
  { label: "Drive & Pride", pct: 64, color: "#44403C" },
] as const;

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function mapRange(value: number, inMin: number, inMax: number): number {
  return clamp01((value - inMin) / (inMax - inMin));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  const inv = 1 - x;
  return 1 - inv * inv * inv;
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

const MOBILE_START_RATIO = 0.6;
const MOBILE_FINISH_RATIO = 0.18;
const MOBILE_STACK_DOCK_OFFSET = 12;
const MOBILE_STACK_GAP_PX = 12;

function computeHighZoneProgress(
  el: HTMLElement,
  boundsTop: number,
  boundsHeight: number,
  startRatio: number,
  finishRatio: number
): number {
  const rect = el.getBoundingClientRect();
  const startY = boundsTop + boundsHeight * startRatio;
  const finishY = boundsTop + boundsHeight * finishRatio;
  return clamp01((startY - rect.top) / Math.max(24, startY - finishY));
}

function updateStickyDepthGroup(
  pins: NodeListOf<HTMLElement>,
  boundsTop: number,
  dockOffset: number,
  stepGap: number,
  rm: boolean
) {
  if (pins.length === 0) return;
  for (let i = 0; i < pins.length; i += 1) {
    const pin = pins[i];
    if (rm) {
      pin.style.setProperty("--stack-scale", "1");
      pin.style.setProperty("--stack-lift", "0");
      continue;
    }
    const rect = pin.getBoundingClientRect();
    const curTop = rect.top - boundsTop;
    const targetPinTop = dockOffset + i * stepGap;
    if (curTop > targetPinTop + 28) {
      pin.style.setProperty("--stack-scale", "1");
      pin.style.setProperty("--stack-lift", "0");
      continue;
    }
    let depthSum = 0;
    const cardHeight = rect.height || 170;
    for (let j = i + 1; j < pins.length; j += 1) {
      const laterTop = pins[j].getBoundingClientRect().top - boundsTop;
      const laterPinTop = dockOffset + j * stepGap;
      const overlap = clamp01(
        (laterPinTop + cardHeight - laterTop) / Math.max(80, cardHeight - stepGap)
      );
      depthSum += overlap;
    }
    const clampedDepth = Math.min(4, depthSum);
    const scale = Math.max(0.94, 1 - clampedDepth * 0.015);
    const lift = -Math.min(1, depthSum) * 2;
    pin.style.setProperty("--stack-scale", scale.toFixed(4));
    pin.style.setProperty("--stack-lift", lift.toFixed(2));
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function PreLoginShowcase() {
  const [phases, setPhases] = useState({ p1: true, p2: false, p3: false });

  const progressFillRef = useRef<HTMLDivElement | null>(null);
  const runwayRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const bentoSectionRef = useRef<HTMLElement | null>(null);

  const scrollToSection = useCallback((sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    el.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  }, []);

  // Scroll-scrubbed Motion 01 physics + document progress hairline
  useEffect(() => {
    let rafId = 0;

    const updateScrubFrame = () => {
      rafId = 0;
      const rm = prefersReducedMotion();
      const docMax = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const docP = rm ? 1 : clamp01(window.scrollY / docMax);

      if (progressFillRef.current) {
        progressFillRef.current.style.setProperty("--doc-p", docP.toFixed(4));
      }

      const runway = runwayRef.current;
      const stage = stageRef.current;
      if (!runway || !stage) return;

      const isDesktop = window.innerWidth >= 1024;
      const quizPins = stage.querySelectorAll<HTMLElement>("[data-quiz-pin]");
      const quizCards = stage.querySelectorAll<HTMLElement>("[data-quiz-card]");
      const chartPins = stage.querySelectorAll<HTMLElement>("[data-chart-pin]");
      const chartCards = stage.querySelectorAll<HTMLElement>("[data-chart-card]");

      if (!isDesktop) {
        stage.style.setProperty("--fold-p", "1");
        stage.style.setProperty("--deal-p", "1");
        stage.style.removeProperty("--vec-p");
        stage.style.removeProperty("--pin-o");

        const headerHeight = 58;
        const boundsTop = headerHeight;
        const boundsHeight = Math.max(240, window.innerHeight - headerHeight);

        quizPins.forEach((pin, idx) => {
          const card = quizCards[idx];
          if (!card) return;
          const p = rm
            ? 1
            : easeOutCubic(
                computeHighZoneProgress(
                  pin,
                  boundsTop,
                  boundsHeight,
                  MOBILE_START_RATIO,
                  MOBILE_FINISH_RATIO
                )
              );
          card.style.setProperty("--m-card-p", p.toFixed(4));
        });

        chartPins.forEach((pin, idx) => {
          const card = chartCards[idx];
          if (!card) return;
          const p = rm
            ? 1
            : easeOutCubic(
                computeHighZoneProgress(
                  pin,
                  boundsTop,
                  boundsHeight,
                  MOBILE_START_RATIO,
                  MOBILE_FINISH_RATIO
                )
              );
          const vp = rm
            ? 1
            : easeOutCubic(
                computeHighZoneProgress(
                  pin,
                  boundsTop,
                  boundsHeight,
                  Math.min(0.82, MOBILE_START_RATIO + 0.1),
                  MOBILE_FINISH_RATIO
                )
              );
          const po = rm ? 1 : mapRange(vp, 0.58, 0.86);
          card.style.setProperty("--m-card-p", p.toFixed(4));
          card.style.setProperty("--vec-p", vp.toFixed(4));
          card.style.setProperty("--pin-o", po.toFixed(4));
        });

        updateStickyDepthGroup(
          quizPins,
          boundsTop,
          MOBILE_STACK_DOCK_OFFSET,
          MOBILE_STACK_GAP_PX,
          rm
        );
        updateStickyDepthGroup(
          chartPins,
          boundsTop,
          MOBILE_STACK_DOCK_OFFSET,
          MOBILE_STACK_GAP_PX,
          rm
        );

        setPhases((prev) =>
          !prev.p1 && !prev.p2 && prev.p3
            ? prev
            : { p1: false, p2: false, p3: true }
        );
        return;
      }

      // Desktop (>= 1024px): clean any mobile per-card overrides so stage variables rule
      quizPins.forEach((pin) => {
        pin.style.removeProperty("--stack-scale");
        pin.style.removeProperty("--stack-lift");
      });
      quizCards.forEach((card) => {
        card.style.removeProperty("--m-card-p");
      });
      chartPins.forEach((pin) => {
        pin.style.removeProperty("--stack-scale");
        pin.style.removeProperty("--stack-lift");
      });
      chartCards.forEach((card) => {
        card.style.removeProperty("--m-card-p");
        card.style.removeProperty("--vec-p");
        card.style.removeProperty("--pin-o");
      });

      if (rm) {
        stage.style.setProperty("--fold-p", "1");
        stage.style.setProperty("--deal-p", "1");
        stage.style.setProperty("--vec-p", "1");
        stage.style.setProperty("--pin-o", "1");
        setPhases((prev) =>
          !prev.p1 && !prev.p2 && prev.p3
            ? prev
            : { p1: false, p2: false, p3: true }
        );
        return;
      }

      const rect = runway.getBoundingClientRect();
      const travel = runway.offsetHeight - window.innerHeight;
      const p = travel <= 1 ? 1 : clamp01(-rect.top / travel);

      const foldP = easeInOutQuad(mapRange(p, 0.0, 0.34));
      const dealP = easeInOutQuad(mapRange(p, 0.08, 0.58));
      const vecP = mapRange(p, 0.34, 0.96);
      const pinO = mapRange(vecP, 0.62, 0.88);

      stage.style.setProperty("--fold-p", foldP.toFixed(4));
      stage.style.setProperty("--deal-p", dealP.toFixed(4));
      stage.style.setProperty("--vec-p", vecP.toFixed(4));
      stage.style.setProperty("--pin-o", pinO.toFixed(4));

      const nextP1 = p < 0.32;
      const nextP2 = p >= 0.08 && p < 0.60;
      const nextP3 = p >= 0.34;

      setPhases((prev) =>
        prev.p1 === nextP1 && prev.p2 === nextP2 && prev.p3 === nextP3
          ? prev
          : { p1: nextP1, p2: nextP2, p3: nextP3 }
      );
    };

    const scheduleFrame = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateScrubFrame);
    };

    updateScrubFrame();
    window.addEventListener("scroll", scheduleFrame, { passive: true });
    window.addEventListener("resize", scheduleFrame, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleFrame);
      window.removeEventListener("resize", scheduleFrame);
    };
  }, []);

  // Band 3 horizontal bar reveal via IntersectionObserver
  useEffect(() => {
    const bentoEl = bentoSectionRef.current;
    if (!bentoEl) return;

    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      bentoEl.style.setProperty("--band-p", "1");
      return;
    }

    bentoEl.style.setProperty("--band-p", "0");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            bentoEl.style.setProperty("--band-p", "1");
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.16 }
    );
    observer.observe(bentoEl);

    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex-1 flex flex-col bg-canvas text-charcoal-900 overflow-x-clip">
      {/* ================================================================
          STICKY COMPACT HEADER BAR + 2PX AMBER PROGRESS HAIRLINE
         ================================================================ */}
      <header className="sticky top-0 z-40 bg-[#FBF9F5]/95 backdrop-blur-md border-b border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a
            href="#showcase-hero"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection("showcase-hero");
            }}
            className="inline-flex items-center gap-2 shrink-0 group"
          >
            <span className="h-7 w-7 rounded-lg bg-charcoal-900 text-canvas flex items-center justify-center font-mono text-xs font-extrabold tracking-tight shadow-warm-sm">
              WK
            </span>
            <span className="text-sm font-bold tracking-tight text-charcoal-900 group-hover:text-primary transition-colors">
              WhatKind
            </span>
          </a>

          <nav
            aria-label="Showcase sections"
            className="hidden md:flex items-center gap-1.5 text-[13px] font-medium text-charcoal-700"
          >
            <a
              href="#showcase-hero"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("showcase-hero");
              }}
              className="px-3 py-1.5 rounded-md hover:bg-canvas-subtle hover:text-charcoal-900 transition-colors"
            >
              Overview
            </a>
            <a
              href="#showcase-runway"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("showcase-runway");
              }}
              className="px-3 py-1.5 rounded-md hover:bg-canvas-subtle hover:text-charcoal-900 transition-colors"
            >
              Five Quizzes
            </a>
            <a
              href="#showcase-bento"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("showcase-bento");
              }}
              className="px-3 py-1.5 rounded-md hover:bg-canvas-subtle hover:text-charcoal-900 transition-colors"
            >
              Visual Reports
            </a>
            <a
              href="#showcase-craft"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("showcase-craft");
              }}
              className="px-3 py-1.5 rounded-md hover:bg-canvas-subtle hover:text-charcoal-900 transition-colors"
            >
              Question Formats
            </a>
            <a
              href="#portal-gate"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection("portal-gate");
              }}
              className="px-3 py-1.5 rounded-md bg-canvas-subtle border border-border text-charcoal-900 font-semibold hover:border-primary/50 transition-colors"
            >
              Enter Portal
            </a>
          </nav>

          <button
            type="button"
            onClick={() => scrollToSection("showcase-runway")}
            className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-semibold text-charcoal-900 shadow-warm-sm"
          >
            <span>Explore</span>
            <ArrowDown className="h-3.5 w-3.5 text-primary" />
          </button>
        </div>

        {/* 2px Amber Document Progress Hairline */}
        <div
          aria-hidden="true"
          className="h-[2px] w-full bg-border/60 overflow-hidden"
        >
          <div
            ref={progressFillRef}
            className="wk-bento-progress-fill h-full w-full bg-gradient-to-r from-primary via-terracotta to-amber-500"
          />
        </div>
      </header>

      <main className="flex-1">
        {/* ================================================================
            BAND 1 (WASHI): EDITORIAL HERO
           ================================================================ */}
        <section
          id="showcase-hero"
          className="bg-canvas border-b border-border py-10 sm:py-12 px-4 sm:px-6"
        >
          <div className="max-w-4xl mx-auto text-center space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-border bg-surface text-xs font-semibold text-charcoal-700 shadow-warm-sm">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>Five Focused Quizzes Inside · Personality, IQ &amp; Values</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-charcoal-900 leading-[1.1]">
              Discover Exactly{" "}
              <span className="text-primary">WhatKind</span> of Thinker,
              Strategist &amp; Character You Are
            </h1>

            <p className="text-sm sm:text-lg text-charcoal-700 max-w-2xl mx-auto leading-relaxed">
              Five research-calibrated quizzes covering MBTI 16 Personalities,
              Pattern &amp; Logic IQ, Moral Alignment, Dark Triad traits, and
              Harry Potter character matching—each paired with instant visual
              charts and zero repetitive legal popups.
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => scrollToSection("showcase-runway")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover active:bg-primary-active text-sm font-semibold text-white shadow-warm-md transition-colors"
              >
                <span>Explore WhatKind</span>
                <ArrowDown className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* ================================================================
            BAND 2 (SAND): FIVE QUIZZES & VISUAL REPORTS SCROLL SHOWCASE
           ================================================================ */}
        <section
          id="showcase-runway"
          aria-label="Five Active Quizzes and Live Visual Reports"
          className="bg-canvas-subtle border-b border-border"
        >
          <div ref={runwayRef} className="wk-bento-runway px-4 sm:px-6 py-8 lg:py-0">
            <div className="wk-bento-sticky max-w-7xl mx-auto">
              {/* Stage Phase HUD */}
              <div className="rounded-tactile border border-border bg-surface/95 backdrop-blur-sm px-4 py-2.5 shadow-warm-sm flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-mono text-xs font-bold leading-normal px-3 py-1 rounded-md border transition-colors ${
                      phases.p1
                        ? "bg-primary-soft/80 border-primary/40 text-terracotta"
                        : "bg-canvas border-border text-charcoal-700"
                    }`}
                  >
                    01 Five Quizzes
                  </span>
                  <span
                    className={`font-mono text-xs font-bold leading-normal px-3 py-1 rounded-md border transition-colors ${
                      phases.p2
                        ? "bg-primary-soft/80 border-primary/40 text-terracotta"
                        : "bg-canvas border-border text-charcoal-700"
                    }`}
                  >
                    02 Visual Reports
                  </span>
                  <span
                    className={`font-mono text-xs font-bold leading-normal px-3 py-1 rounded-md border transition-colors ${
                      phases.p3
                        ? "bg-primary-soft/80 border-primary/40 text-terracotta"
                        : "bg-canvas border-border text-charcoal-700"
                    }`}
                  >
                    03 Instant Results
                  </span>
                </div>

                <span className="font-mono text-xs font-semibold text-charcoal-700">
                  Five Active Quizzes · 155 Calibrated Items
                </span>
              </div>

              {/* Scroll-Scrubbed Stage */}
              <div
                ref={stageRef}
                className="wk-bento-stage w-full rounded-2xl border border-border bg-canvas p-4 sm:p-5 shadow-warm-lg flex flex-col gap-4"
              >
                {/* 5 Dealt Quiz Cards (Desktop Deck Deal / Mobile Hybrid 1+2 Wallet Stack) */}
                <div className="grid grid-cols-1 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 lg:gap-3">
                    {SHOWCASE_QUIZZES.map((quiz, idx) => {
                      const dir = idx % 2 === 0 ? -1 : 1;
                      const pinStyle: CssVarStyle = {
                        "--idx": idx,
                      };
                      const cardStyle: CssVarStyle = {
                        "--dx": quiz.dx,
                        "--dy": quiz.dy,
                        "--rot": quiz.rot,
                        "--z": quiz.z,
                        "--dir": dir,
                      };
                      return (
                        <div
                          key={quiz.id}
                          data-quiz-pin
                          style={pinStyle}
                          className="wk-bento-quiz-pin flex flex-col"
                        >
                          <article
                            data-quiz-card
                            style={cardStyle}
                            className="wk-bento-quiz-card h-full rounded-tactile border border-border bg-surface p-3 shadow-warm-sm flex flex-col justify-between gap-2"
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between gap-1.5">
                                <span
                                  className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold"
                                  style={{
                                    color: quiz.accent,
                                    backgroundColor: quiz.softBg,
                                  }}
                                >
                                  {quiz.badge}
                                </span>
                                <span className="font-mono text-[10px] font-bold text-charcoal-500 shrink-0">
                                  {quiz.meta}
                                </span>
                              </div>
                              <h2 className="text-[13px] font-bold leading-snug text-charcoal-900">
                                {quiz.title}
                              </h2>
                              <p className="text-[11.5px] leading-snug text-charcoal-700">
                                {quiz.desc}
                              </p>
                            </div>

                            <div className="pt-2 border-t border-border/80 flex items-center justify-between gap-2">
                              <span className="font-mono text-[9.5px] font-bold text-charcoal-700 truncate">
                                {quiz.engine}
                              </span>
                              <span
                                className="h-2 w-2 rounded-full shrink-0"
                                style={{ backgroundColor: quiz.accent }}
                                aria-hidden="true"
                              />
                            </div>
                          </article>
                        </div>
                      );
                    })}
                  </div>

                  {/* 3 Flagship 1:1 Scrubbed SVG Engines */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 lg:gap-3">
                    {/* Engine 1: IqBellCurve (±4 pt) */}
                    <div
                      data-chart-pin
                      style={{ "--ridx": 0 } as CssVarStyle}
                      className="wk-bento-chart-pin flex flex-col"
                    >
                    <div
                      data-chart-card
                      style={{ "--dir": -1 } as CssVarStyle}
                      className="wk-bento-chart-card h-full rounded-tactile border border-border bg-surface p-3.5 shadow-warm-sm flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                        <div>
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-blue-600">
                            Pattern &amp; Logic · ±4 pt Band
                          </span>
                          <h3 className="text-sm font-bold text-charcoal-900">
                            Gaussian IQ Distribution
                          </h3>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-primary-soft text-terracotta border border-primary/25">
                          114–122 (±4)
                        </span>
                      </div>

                      <svg
                        viewBox="0 0 420 155"
                        className="w-full h-auto block"
                        role="img"
                        aria-label="Gaussian IQ Bell Curve sample showing 118 IQ with plus or minus 4 point confidence band"
                      >
                        <defs>
                          <clipPath id="wkBentoBellShadeClip">
                            <rect
                              x="24"
                              y="14"
                              width="372"
                              height="120"
                              className="wk-bento-bell-clip"
                            />
                          </clipPath>
                        </defs>
                        <g clipPath="url(#wkBentoBellShadeClip)">
                          <path
                            d="M 24 128 L 24 127.7 L 40 127.1 L 56 125.9 L 72 123.5 L 88 119.2 L 104 112.1 L 120 101.3 L 136 86.7 L 152 69.3 L 168 51.6 L 184 36.7 L 200 28.0 L 216 28.0 L 232 36.7 L 248 51.6 L 264 69.3 L 280 86.7 L 284.5 91.2 L 284.5 128 Z"
                            fill="rgba(37, 99, 235, 0.14)"
                          />
                          <rect
                            x="268"
                            y="24"
                            width="33"
                            height="104"
                            fill="rgba(217, 119, 6, 0.14)"
                            rx="4"
                          />
                        </g>
                        <line
                          x1="24"
                          y1="128"
                          x2="396"
                          y2="128"
                          stroke="#E7E2D8"
                          strokeWidth="1.5"
                        />
                        <line
                          x1="210"
                          y1="22"
                          x2="210"
                          y2="128"
                          stroke="#78716C"
                          strokeDasharray="3 3"
                          strokeWidth="1.2"
                        />
                        <path
                          pathLength={1}
                          className="wk-bento-vec-stroke"
                          d="M 24 127.7 C 68 126.2, 108 116.8, 144 78.2 C 172 48.0, 192 26.0, 210 26.0 C 228 26.0, 248 48.0, 276 78.2 C 312 116.8, 352 126.2, 396 127.7"
                          fill="none"
                          stroke="#2563EB"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                        />
                        <g className="wk-bento-pin-badge">
                          <line
                            x1="284.5"
                            y1="86"
                            x2="284.5"
                            y2="128"
                            stroke="#D97706"
                            strokeWidth="2"
                            strokeDasharray="4 3"
                          />
                          <circle
                            cx="284.5"
                            cy="86"
                            r="5.5"
                            fill="#D97706"
                            stroke="#FFFFFF"
                            strokeWidth="2"
                          />
                          <text
                            x="284.5"
                            y="74"
                            textAnchor="middle"
                            fontSize="10"
                            fontWeight="bold"
                            fontFamily="monospace"
                            fill="#C2410C"
                          >
                            IQ 118 · 88th %ile
                          </text>
                        </g>
                        <text
                          x="86"
                          y="144"
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="monospace"
                          fill="#78716C"
                        >
                          70
                        </text>
                        <text
                          x="210"
                          y="144"
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="monospace"
                          fill="#44403C"
                        >
                          100 Avg
                        </text>
                        <text
                          x="334"
                          y="144"
                          textAnchor="middle"
                          fontSize="10"
                          fontFamily="monospace"
                          fill="#78716C"
                        >
                          130
                        </text>
                      </svg>
                    </div>
                    </div>

                    {/* Engine 2: CognitiveRadarChart (8-Skill Spline vs 50% Gray Sphere) */}
                    <div
                      data-chart-pin
                      style={{ "--ridx": 1 } as CssVarStyle}
                      className="wk-bento-chart-pin flex flex-col"
                    >
                    <div
                      data-chart-card
                      style={{ "--dir": 1 } as CssVarStyle}
                      className="wk-bento-chart-card h-full rounded-tactile border border-border bg-surface p-3.5 shadow-warm-sm flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                        <div>
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-primary">
                            Thinking Profile
                          </span>
                          <h3 className="text-sm font-bold text-charcoal-900">
                            8-Skill Thinking Radar
                          </h3>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-canvas-subtle text-charcoal-700 border border-border">
                          vs 50% Gray Sphere
                        </span>
                      </div>

                      <svg
                        viewBox="0 0 280 185"
                        className="w-full max-w-[270px] mx-auto h-auto block"
                        role="img"
                        aria-label="8-Skill Cognitive Radar Chart comparing personal profile against 50 percent gray population sphere"
                      >
                        <circle
                          cx="140"
                          cy="94"
                          r="68"
                          fill="none"
                          stroke="#E7E2D8"
                          strokeWidth="1"
                        />
                        <circle
                          cx="140"
                          cy="94"
                          r="51"
                          fill="none"
                          stroke="#E7E2D8"
                          strokeWidth="1"
                        />
                        <circle
                          cx="140"
                          cy="94"
                          r="34"
                          fill="rgba(148, 163, 184, 0.24)"
                          stroke="#64748B"
                          strokeWidth="1.3"
                        />
                        <circle
                          cx="140"
                          cy="94"
                          r="17"
                          fill="none"
                          stroke="#E7E2D8"
                          strokeWidth="1"
                        />
                        <g stroke="#E7E2D8" strokeWidth="1">
                          <line x1="140" y1="94" x2="140" y2="26" />
                          <line x1="140" y1="94" x2="188" y2="46" />
                          <line x1="140" y1="94" x2="208" y2="94" />
                          <line x1="140" y1="94" x2="188" y2="142" />
                          <line x1="140" y1="94" x2="140" y2="162" />
                          <line x1="140" y1="94" x2="92" y2="142" />
                          <line x1="140" y1="94" x2="72" y2="94" />
                          <line x1="140" y1="94" x2="92" y2="46" />
                        </g>
                        <g className="wk-bento-radar-group">
                          <path
                            pathLength={1}
                            className="wk-bento-vec-stroke"
                            d="M 140,34.2 L 180.4,53.6 L 193.0,94.0 L 175.6,129.6 L 140,152.5 L 101.5,132.5 L 84.2,94.0 L 96.7,50.7 Z"
                            fill="rgba(217, 119, 6, 0.20)"
                            stroke="#D97706"
                            strokeWidth="2.4"
                          />
                          <circle
                            cx="140"
                            cy="34.2"
                            r="3.4"
                            fill="#D97706"
                            stroke="#FFF"
                            strokeWidth="1.3"
                          />
                          <circle
                            cx="180.4"
                            cy="53.6"
                            r="3.4"
                            fill="#D97706"
                            stroke="#FFF"
                            strokeWidth="1.3"
                          />
                          <circle
                            cx="193.0"
                            cy="94.0"
                            r="3.4"
                            fill="#2563EB"
                            stroke="#FFF"
                            strokeWidth="1.3"
                          />
                          <circle
                            cx="175.6"
                            cy="129.6"
                            r="3.4"
                            fill="#2563EB"
                            stroke="#FFF"
                            strokeWidth="1.3"
                          />
                          <circle
                            cx="140"
                            cy="152.5"
                            r="3.4"
                            fill="#059669"
                            stroke="#FFF"
                            strokeWidth="1.3"
                          />
                          <circle
                            cx="101.5"
                            cy="132.5"
                            r="3.4"
                            fill="#059669"
                            stroke="#FFF"
                            strokeWidth="1.3"
                          />
                          <circle
                            cx="84.2"
                            cy="94.0"
                            r="3.4"
                            fill="#7C3AED"
                            stroke="#FFF"
                            strokeWidth="1.3"
                          />
                          <circle
                            cx="96.7"
                            cy="50.7"
                            r="3.4"
                            fill="#7C3AED"
                            stroke="#FFF"
                            strokeWidth="1.3"
                          />
                        </g>
                        <text
                          x="140"
                          y="16"
                          textAnchor="middle"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#44403C"
                        >
                          Patterns
                        </text>
                        <text
                          x="206"
                          y="42"
                          textAnchor="start"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#44403C"
                        >
                          Rules
                        </text>
                        <text
                          x="215"
                          y="97"
                          textAnchor="start"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#44403C"
                        >
                          3D
                        </text>
                        <text
                          x="204"
                          y="150"
                          textAnchor="start"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#44403C"
                        >
                          Memory
                        </text>
                        <text
                          x="140"
                          y="177"
                          textAnchor="middle"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#44403C"
                        >
                          Numbers
                        </text>
                        <text
                          x="76"
                          y="150"
                          textAnchor="end"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#44403C"
                        >
                          Steps
                        </text>
                        <text
                          x="64"
                          y="97"
                          textAnchor="end"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#44403C"
                        >
                          Words
                        </text>
                        <text
                          x="76"
                          y="42"
                          textAnchor="end"
                          fontSize="8.5"
                          fontFamily="monospace"
                          fill="#44403C"
                        >
                          If-Then
                        </text>
                      </svg>
                    </div>
                    </div>

                    {/* Engine 3: MoralCartesianGrid (Lawful Good Pin) */}
                    <div
                      data-chart-pin
                      style={{ "--ridx": 2 } as CssVarStyle}
                      className="wk-bento-chart-pin flex flex-col"
                    >
                    <div
                      data-chart-card
                      style={{ "--dir": -1 } as CssVarStyle}
                      className="wk-bento-chart-card h-full rounded-tactile border border-border bg-surface p-3.5 shadow-warm-sm flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
                        <div>
                          <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-success">
                            Moral Choices · 2-Axis
                          </span>
                          <h3 className="text-sm font-bold text-charcoal-900">
                            2-Axis Values Map
                          </h3>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-success-soft text-success border border-success/25">
                          Lawful Good
                        </span>
                      </div>

                      <svg
                        viewBox="0 0 250 185"
                        className="w-full max-w-[255px] mx-auto h-auto block"
                        role="img"
                        aria-label="Moral Cartesian Grid showing Lawful Good alignment coordinate"
                      >
                        <rect
                          x="47"
                          y="20"
                          width="156"
                          height="140"
                          rx="8"
                          fill="#FBF9F5"
                          stroke="#E7E2D8"
                          strokeWidth="1.5"
                        />
                        <rect
                          x="136"
                          y="20"
                          width="67"
                          height="60"
                          rx="4"
                          fill="rgba(5, 150, 105, 0.08)"
                        />
                        <line
                          x1="114"
                          y1="20"
                          x2="114"
                          y2="160"
                          stroke="#E7E2D8"
                          strokeDasharray="3 3"
                        />
                        <line
                          x1="136"
                          y1="20"
                          x2="136"
                          y2="160"
                          stroke="#E7E2D8"
                          strokeDasharray="3 3"
                        />
                        <line
                          x1="47"
                          y1="80"
                          x2="203"
                          y2="80"
                          stroke="#E7E2D8"
                          strokeDasharray="3 3"
                        />
                        <line
                          x1="47"
                          y1="100"
                          x2="203"
                          y2="100"
                          stroke="#E7E2D8"
                          strokeDasharray="3 3"
                        />
                        <line
                          x1="125"
                          y1="20"
                          x2="125"
                          y2="160"
                          stroke="#78716C"
                          strokeWidth="1.2"
                        />
                        <line
                          x1="47"
                          y1="90"
                          x2="203"
                          y2="90"
                          stroke="#78716C"
                          strokeWidth="1.2"
                        />
                        <path
                          pathLength={1}
                          className="wk-bento-vec-stroke"
                          d="M 125 90 L 160 48"
                          stroke="#D97706"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                        <circle cx="125" cy="90" r="4" fill="#78716C" />
                        <g className="wk-bento-moral-pin">
                          <circle
                            cx="125"
                            cy="90"
                            r="8"
                            fill="rgba(217, 119, 6, 0.22)"
                          />
                          <circle
                            cx="125"
                            cy="90"
                            r="5"
                            fill="#D97706"
                            stroke="#FFFFFF"
                            strokeWidth="1.8"
                          />
                        </g>
                        <text
                          x="125"
                          y="13"
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="bold"
                          fontFamily="monospace"
                          fill="#059669"
                        >
                          HELPING OTHERS
                        </text>
                        <text
                          x="125"
                          y="175"
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="bold"
                          fontFamily="monospace"
                          fill="#C2410C"
                        >
                          SELF-FIRST
                        </text>
                        <text
                          x="20"
                          y="93"
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="bold"
                          fontFamily="monospace"
                          fill="#7C3AED"
                          transform="rotate(-90 20 90)"
                        >
                          FREE-SPIRITED
                        </text>
                        <text
                          x="228"
                          y="93"
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight="bold"
                          fontFamily="monospace"
                          fill="#2563EB"
                          transform="rotate(90 228 90)"
                        >
                          RULE-FOLLOWING
                        </text>
                      </svg>
                    </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
        </section>

        {/* ================================================================
            BAND 3 (WASHI): STAGGERED BENTO OF REMAINING 3 VISUAL CHARTS
           ================================================================ */}
        <section
          id="showcase-bento"
          ref={bentoSectionRef}
          aria-label="Additional Assessment Visual Engines"
          className="bg-canvas border-b border-border py-14 sm:py-20 px-4 sm:px-6"
        >
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="max-w-2xl space-y-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-primary">
                Bespoke Result Reports · Sample Previews
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-charcoal-900">
                Every Quiz Unlocks Its Own Visual Blueprint
              </h2>
              <p className="text-sm text-charcoal-700 leading-relaxed">
                Alongside the IQ bell curve, 8-skill radar, and 2-axis values
                grid above, your results dashboard includes bipolar MBTI
                spectrums, Dark Triad norm comparisons, and character match
                profiles.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Card 1: MbtiSpectrumChart (Sample INTJ Poles) */}
              <article className="lg:col-span-7 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-warm-md space-y-4">
                <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-primary">
                      01 · MBTI 16 Personalities · 32q · 7m
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-charcoal-900">
                      Bipolar Type Spectrum &amp; 4-Letter Matrix
                    </h3>
                  </div>
                  <span className="font-mono text-sm font-extrabold px-3 py-1 rounded-lg bg-primary-soft text-terracotta border border-primary/25">
                    INTJ
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-charcoal-700 leading-relaxed">
                  Balanced 32-item preference inventory plotting all four mental
                  poles and matching you to one of 16 distinct archetypes.
                </p>

                <div className="space-y-3 pt-1">
                  {MBTI_SAMPLE_POLES.map((pole) => (
                    <div key={pole.left} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-charcoal-700">
                        <span>{pole.left}</span>
                        <span className="font-mono font-bold text-charcoal-900">
                          {pole.tag}
                        </span>
                        <span>{pole.right}</span>
                      </div>
                      <div className="h-2 rounded-full bg-canvas-subtle overflow-hidden">
                        <div
                          className="wk-bento-bar-fill h-full rounded-full"
                          style={{
                            width: `${pole.pct}%`,
                            backgroundColor: pole.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </article>

              {/* Card 2: DarkTriadDeltaChart (vs 35% Norm Benchmark Ring) */}
              <article className="lg:col-span-5 lg:mt-4 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-warm-md space-y-3">
                <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-violet-700">
                      04 · Dark Triad Profile · 27q · 4m
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-charcoal-900">
                      Triangle vs 35% Avg Ring
                    </h3>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-canvas-subtle text-charcoal-700 border border-border">
                    35% Norm
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-charcoal-700 leading-relaxed">
                  Maps your Short Dark Triad triangle directly over the
                  35% everyday population average benchmark ring.
                </p>

                <svg
                  viewBox="0 0 240 155"
                  className="w-full max-w-[250px] mx-auto h-auto block"
                  role="img"
                  aria-label="Sample Dark Triad Triangle compared against 35 percent population norm ring"
                >
                  <circle
                    cx="120"
                    cy="82"
                    r="56"
                    fill="none"
                    stroke="#E7E2D8"
                    strokeWidth="1.2"
                  />
                  <circle
                    cx="120"
                    cy="82"
                    r="19.6"
                    fill="rgba(120, 113, 108, 0.12)"
                    stroke="#78716C"
                    strokeDasharray="3 3"
                    strokeWidth="1.4"
                  />
                  <path
                    d="M 120,52 L 141,94 L 88,100 Z"
                    fill="rgba(124, 58, 237, 0.18)"
                    stroke="#7C3AED"
                    strokeWidth="2.2"
                  />
                  <circle
                    cx="120"
                    cy="52"
                    r="3.5"
                    fill="#D97706"
                    stroke="#FFF"
                    strokeWidth="1.4"
                  />
                  <circle
                    cx="141"
                    cy="94"
                    r="3.5"
                    fill="#C2410C"
                    stroke="#FFF"
                    strokeWidth="1.4"
                  />
                  <circle
                    cx="88"
                    cy="100"
                    r="3.5"
                    fill="#7C3AED"
                    stroke="#FFF"
                    strokeWidth="1.4"
                  />
                  <text
                    x="120"
                    y="16"
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="bold"
                    fontFamily="monospace"
                    fill="#44403C"
                  >
                    Praise 42%
                  </text>
                  <text
                    x="184"
                    y="124"
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="bold"
                    fontFamily="monospace"
                    fill="#44403C"
                  >
                    Risk 28%
                  </text>
                  <text
                    x="56"
                    y="124"
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="bold"
                    fontFamily="monospace"
                    fill="#44403C"
                  >
                    Strategy 54%
                  </text>
                </svg>
              </article>

              {/* Card 3: HarryPotterMatchChart (6-Trait Match Bars) */}
              <article className="lg:col-span-12 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-warm-md">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-terracotta">
                        05 · Harry Potter Match · 36q · 6m
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-terracotta-soft text-terracotta border border-terracotta/25">
                        91% · Hermione Granger
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-charcoal-900">
                      6-Trait Book-Canon Character Match
                    </h3>
                    <p className="text-xs sm:text-sm text-charcoal-700 leading-relaxed">
                      Scores your answers across 6 core traits—Bravery, Logic,
                      Drive, Loyalty, Independence, and Kindness—against 14
                      book-canon Wizarding World characters and shows your Top 3
                      matches.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <span className="px-2.5 py-1 rounded-md bg-canvas-subtle border border-border font-mono text-[11px] font-semibold text-charcoal-700">
                        14 Canon Characters
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-canvas-subtle border border-border font-mono text-[11px] font-semibold text-charcoal-700">
                        24 Scales + 12 Dilemmas
                      </span>
                    </div>
                  </div>

                  <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 rounded-tactile bg-canvas border border-border p-4">
                    {HP_SAMPLE_TRAITS.map((trait) => (
                      <div key={trait.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold text-charcoal-700">
                          <span>{trait.label}</span>
                          <span className="font-mono font-bold text-charcoal-900">
                            {trait.pct}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-canvas-subtle overflow-hidden">
                          <div
                            className="wk-bento-bar-fill h-full rounded-full"
                            style={{
                              width: `${trait.pct}%`,
                              backgroundColor: trait.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* ================================================================
            BAND 4 (SAND): READ-ONLY TACTILE QUESTION CRAFT TRIO
           ================================================================ */}
        <section
          id="showcase-craft"
          aria-label="Tactile Question Formats Preview"
          className="bg-canvas-subtle border-b border-border py-14 sm:py-20 px-4 sm:px-6"
        >
          <div className="max-w-6xl mx-auto space-y-8">
            <div className="max-w-2xl space-y-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-terracotta">
                Tactile Question Craft · Sample Formats
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-charcoal-900">
                Calm Stationery Cards. Zero Clutter.
              </h2>
              <p className="text-sm text-charcoal-700 leading-relaxed">
                Every quiz swaps dry textbook phrasing for three clean,
                easy-to-tap question formats designed for focused reflection.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Format 1: 5-Dot Likert Scale */}
              <article
                aria-label="Sample 5-Dot Likert Scale Question"
                className="rounded-2xl border border-border bg-surface p-5 shadow-warm-md flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-primary">
                      01 · 5-Dot Likert Scale
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-canvas-subtle border border-border text-charcoal-700">
                      MBTI / Moral / Mindset
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-charcoal-900 leading-relaxed">
                    &ldquo;I work through my best ideas by talking them out loud
                    with someone rather than sitting alone with them
                    first.&rdquo;
                  </p>
                </div>

                <div className="rounded-tactile border border-border bg-canvas px-3 py-3.5 flex items-center justify-between gap-2">
                  <div className="flex flex-col items-center gap-1">
                    <span className="h-10 w-10 rounded-full border-2 border-terracotta/55 bg-surface flex items-center justify-center font-mono text-xs font-bold text-terracotta">
                      1
                    </span>
                    <span className="text-[10px] font-bold text-terracotta">
                      Disagree
                    </span>
                  </div>
                  <span className="h-8 w-8 rounded-full border-2 border-primary/55 bg-surface flex items-center justify-center font-mono text-xs font-bold text-primary">
                    2
                  </span>
                  <span className="h-7 w-7 rounded-full border-2 border-border bg-surface flex items-center justify-center font-mono text-xs font-bold text-charcoal-500">
                    3
                  </span>
                  <span className="h-8 w-8 rounded-full border-2 border-success bg-success text-white flex items-center justify-center font-mono text-xs font-bold shadow-warm-sm">
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col items-center gap-1">
                    <span className="h-10 w-10 rounded-full border-2 border-success/55 bg-surface flex items-center justify-center font-mono text-xs font-bold text-success">
                      5
                    </span>
                    <span className="text-[10px] font-bold text-success">
                      Agree
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-border flex items-center justify-between font-mono text-[11px] text-charcoal-500">
                  <span>Proportional 5-Step Dots</span>
                  <span className="font-bold text-success">Sample: 4 ✓</span>
                </div>
              </article>

              {/* Format 2: Quarter-Filling Circle Matrix SVG Puzzle */}
              <article
                aria-label="Sample Quarter-Filling Circle Matrix SVG Puzzle"
                className="rounded-2xl border border-border bg-surface p-5 shadow-warm-md flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-blue-600">
                      02 · Circle Matrix Puzzle
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-canvas-subtle border border-border text-charcoal-700">
                      Pattern &amp; Logic IQ
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-charcoal-900 leading-relaxed">
                    &ldquo;Follow the pattern as the circle fills up quarter by
                    quarter at each step.&rdquo;
                  </p>
                </div>

                <div className="rounded-tactile border border-border bg-canvas px-2.5 py-3">
                  <svg
                    viewBox="0 0 420 84"
                    className="w-full h-auto block"
                    role="img"
                    aria-label="Circle sequence filling 0/4, 1/4, 2/4, 3/4, to 4/4"
                  >
                    <circle
                      cx="44"
                      cy="36"
                      r="20"
                      fill="#FFF"
                      stroke="#1C1917"
                      strokeWidth="2.2"
                    />
                    <text
                      x="44"
                      y="72"
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="monospace"
                      fill="#78716C"
                    >
                      0/4
                    </text>
                    <path
                      d="M 73 36 L 91 36 M 86 31 L 92 36 L 86 41"
                      stroke="#78716C"
                      strokeWidth="1.8"
                      fill="none"
                      strokeLinecap="round"
                    />

                    <circle
                      cx="122"
                      cy="36"
                      r="20"
                      fill="#FFF"
                      stroke="#1C1917"
                      strokeWidth="2.2"
                    />
                    <path
                      d="M 122 36 L 122 16 A 20 20 0 0 1 142 36 Z"
                      fill="#2563EB"
                    />
                    <text
                      x="122"
                      y="72"
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="monospace"
                      fill="#78716C"
                    >
                      1/4
                    </text>
                    <path
                      d="M 151 36 L 169 36 M 164 31 L 170 36 L 164 41"
                      stroke="#78716C"
                      strokeWidth="1.8"
                      fill="none"
                      strokeLinecap="round"
                    />

                    <circle
                      cx="200"
                      cy="36"
                      r="20"
                      fill="#FFF"
                      stroke="#1C1917"
                      strokeWidth="2.2"
                    />
                    <path
                      d="M 200 16 A 20 20 0 0 1 200 56 Z"
                      fill="#2563EB"
                    />
                    <text
                      x="200"
                      y="72"
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="monospace"
                      fill="#78716C"
                    >
                      2/4
                    </text>
                    <path
                      d="M 229 36 L 247 36 M 242 31 L 248 36 L 242 41"
                      stroke="#78716C"
                      strokeWidth="1.8"
                      fill="none"
                      strokeLinecap="round"
                    />

                    <circle
                      cx="278"
                      cy="36"
                      r="20"
                      fill="#FFF"
                      stroke="#1C1917"
                      strokeWidth="2.2"
                    />
                    <path
                      d="M 278 36 L 278 16 A 20 20 0 1 1 258 36 Z"
                      fill="#2563EB"
                    />
                    <text
                      x="278"
                      y="72"
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="monospace"
                      fill="#78716C"
                    >
                      3/4
                    </text>
                    <path
                      d="M 307 36 L 325 36 M 320 31 L 326 36 L 320 41"
                      stroke="#D97706"
                      strokeWidth="2"
                      fill="none"
                      strokeLinecap="round"
                    />

                    <rect
                      x="336"
                      y="10"
                      width="52"
                      height="52"
                      rx="13"
                      fill="#FFF"
                      stroke="#D97706"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                    />
                    <circle
                      cx="362"
                      cy="36"
                      r="20"
                      fill="#2563EB"
                      stroke="#1C1917"
                      strokeWidth="2"
                    />
                    <path
                      d="M 362 36 L 342 36 A 20 20 0 0 1 362 16 Z"
                      fill="#059669"
                    />
                    <text
                      x="362"
                      y="72"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="bold"
                      fontFamily="monospace"
                      fill="#059669"
                    >
                      4/4 ✓
                    </text>
                  </svg>
                </div>

                <div className="pt-2 border-t border-border flex items-center justify-between font-mono text-[11px] text-charcoal-500">
                  <span>Crisp Inline SVG Matrices</span>
                  <span className="font-bold text-blue-600">Rule: +1/4 CW</span>
                </div>
              </article>

              {/* Format 3: Everyday Scenario Dilemma */}
              <article
                aria-label="Sample Everyday Scenario Dilemma Question"
                className="rounded-2xl border border-border bg-surface p-5 shadow-warm-md flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-terracotta">
                      03 · Everyday Scenario Dilemma
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-canvas-subtle border border-border text-charcoal-700">
                      Moral &amp; Character
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-charcoal-900 leading-relaxed">
                    &ldquo;A close friend accidentally breaks a shared rule that
                    could cost your whole group points. What is your first
                    instinct?&rdquo;
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="rounded-tactile border border-primary bg-primary-soft/55 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-charcoal-900">
                    <span>
                      Step in and shoulder part of the blame together
                    </span>
                    <span className="font-mono text-[10px] font-bold text-terracotta shrink-0">
                      Sample ✓
                    </span>
                  </div>
                  <div className="rounded-tactile border border-border bg-canvas px-3.5 py-2.5 text-xs text-charcoal-700">
                    Report honestly and rebuild trust openly
                  </div>
                </div>

                <div className="pt-2 border-t border-border flex items-center justify-between font-mono text-[11px] text-charcoal-500">
                  <span>Traits: Loyalty + Bravery</span>
                  <span className="font-bold text-terracotta">
                    Balanced Trade-Offs
                  </span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* ================================================================
            BAND 5 (WASHI): UPFRONT T&C v2.1.0 + RECOVERY CODE PROMISE + PORTAL GATE
           ================================================================ */}
        <section
          id="portal-gate"
          aria-label="Sign In or Create Your WhatKind Account"
          className="bg-canvas py-14 sm:py-20 px-4 sm:px-6"
        >
          <div className="max-w-3xl mx-auto space-y-8">
            <div className="rounded-2xl border border-border bg-surface p-5 sm:p-7 shadow-warm-md space-y-4 text-center">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-success-soft border border-success/25 text-success text-xs font-mono font-bold">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>
                  One-Time Upfront T&amp;C v{DEFAULT_TC_VERSION} &amp; Personal
                  Recovery Code
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-charcoal-900">
                Agree Once Upfront. Unlock All Five Quizzes.
              </h2>

              <p className="text-xs sm:text-sm text-charcoal-700 max-w-xl mx-auto leading-relaxed">
                Creating your account records your consent to{" "}
                <strong>Terms &amp; Conditions v{DEFAULT_TC_VERSION}</strong>{" "}
                once upfront—so every quiz runs without repetitive consent
                popups—and issues a personal{" "}
                <strong>Backup Recovery Code</strong> for instant password
                resets.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-canvas-subtle border border-border text-[11px] font-semibold text-charcoal-700">
                  <ShieldCheck className="h-3.5 w-3.5 text-success" />
                  <span>T&amp;C v{DEFAULT_TC_VERSION} Recorded Once</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-canvas-subtle border border-border text-[11px] font-semibold text-charcoal-700">
                  <KeyRound className="h-3.5 w-3.5 text-primary" />
                  <span>Personal Backup Recovery Code</span>
                </span>
              </div>
            </div>

            <AuthPortalGate embedded />

            <div className="pt-2 flex justify-center">
              <UpdateLogButton />
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
