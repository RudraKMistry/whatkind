"use client";

import React, { useCallback, useEffect, useId, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  Compass,
  HelpCircle,
  Sparkles,
  X,
} from "lucide-react";

const TOUR_STORAGE_PREFIX = "whatkind_dashboard_tour_v1_";
const OPEN_TOUR_EVENT = "whatkind-open-dashboard-tour";

export interface DashboardTourProps {
  profileToken?: string | null;
  autoStart?: boolean;
  onStepChange?: (stepIndex: number | null) => void;
}

interface TourStepConfig {
  id: string;
  badge: string;
  title: string;
  description: string;
  selectors: string[];
  icon: "collections" | "latest" | "start";
}

const TOUR_STEPS: readonly TourStepConfig[] = [
  {
    id: "collections",
    badge: "Step 1 of 3 · Collections",
    title: "Switch Between Quiz Collections",
    description:
      "Browse Self-Discovery (personality, IQ, ethics, mindset), switch to Fun & Fandom for character matching, or view All Quizzes together.",
    selectors: ['[data-tour-target="collections-tabs"]'],
    icon: "collections",
  },
  {
    id: "latest-result",
    badge: "Step 2 of 3 · Saved Reports",
    title: "Revisit & Share Any Latest Result",
    description:
      "Once you finish any quiz, a Latest Result button appears here—click it anytime to open your charts again or share your result link.",
    selectors: [
      '[data-tour-target="latest-result-btn"]',
      '[data-tour-target="latest-result-preview"]',
    ],
    icon: "latest",
  },
  {
    id: "start-quiz",
    badge: "Step 3 of 3 · Begin",
    title: "Click See WhatKind to Start",
    description:
      "Pick any card and press See WhatKind to jump straight in—no extra consent popups, and your full visual breakdown unlocks the second you finish.",
    selectors: ['[data-tour-target="start-quiz-first"]'],
    icon: "start",
  },
];

interface HighlightBox {
  top: number;
  left: number;
  width: number;
  height: number;
  viewportW: number;
  viewportH: number;
}

function getStorageKey(profileToken?: string | null): string {
  return `${TOUR_STORAGE_PREFIX}${profileToken || "default"}`;
}

function findVisibleTarget(selectors: string[]): HTMLElement | null {
  for (const selector of selectors) {
    const candidates = document.querySelectorAll<HTMLElement>(selector);
    for (let i = 0; i < candidates.length; i += 1) {
      const el = candidates[i];
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        return el;
      }
    }
  }
  return null;
}

export function DashboardTourTrigger() {
  const handleReplay = () => {
    window.dispatchEvent(new CustomEvent(OPEN_TOUR_EVENT));
  };

  return (
    <button
      type="button"
      onClick={handleReplay}
      aria-label="Replay quick dashboard tour"
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-surface hover:bg-canvas-subtle text-xs font-semibold text-charcoal-700 hover:text-charcoal-900 transition-all shadow-warm-xs"
    >
      <HelpCircle className="h-3.5 w-3.5 text-primary shrink-0" />
      <span>Quick Tour</span>
    </button>
  );
}

export function DashboardTour({
  profileToken,
  autoStart = true,
  onStepChange,
}: DashboardTourProps) {
  const maskId = useId().replace(/:/g, "");
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [box, setBox] = useState<HighlightBox | null>(null);

  const markSeen = useCallback(() => {
    try {
      window.localStorage.setItem(getStorageKey(profileToken), "done");
    } catch {
      // Ignore storage failures
    }
  }, [profileToken]);

  const closeTour = useCallback(() => {
    markSeen();
    setActiveStep(null);
    setBox(null);
    onStepChange?.(null);
  }, [markSeen, onStepChange]);

  const startTour = useCallback(() => {
    setActiveStep(0);
    onStepChange?.(0);
  }, [onStepChange]);

  // Show once automatically on first login/visit for new accounts only
  useEffect(() => {
    if (!autoStart) return;

    let seen = false;
    try {
      seen = window.localStorage.getItem(getStorageKey(profileToken)) === "done";
    } catch {
      seen = false;
    }

    if (seen) return;

    const timer = window.setTimeout(() => {
      startTour();
    }, 350);

    return () => window.clearTimeout(timer);
  }, [autoStart, profileToken, startTour]);

  // Listen for manual replay from header Quick Tour trigger
  useEffect(() => {
    const handleOpen = () => {
      startTour();
    };
    window.addEventListener(OPEN_TOUR_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_TOUR_EVENT, handleOpen);
  }, [startTour]);

  // Sync step notifications cleanly
  useEffect(() => {
    onStepChange?.(activeStep);
  }, [activeStep, onStepChange]);

  // Keyboard navigation (Escape to skip, ArrowRight / ArrowLeft)
  useEffect(() => {
    if (activeStep === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeTour();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (activeStep >= TOUR_STEPS.length - 1) {
          closeTour();
        } else {
          setActiveStep(activeStep + 1);
        }
      } else if (e.key === "ArrowLeft" && activeStep > 0) {
        e.preventDefault();
        setActiveStep(activeStep - 1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeStep, closeTour]);

  // Track highlighted element geometry & scroll gently into view on step change
  useEffect(() => {
    if (activeStep === null) return;
    const stepConfig = TOUR_STEPS[activeStep];
    if (!stepConfig) return;

    const measure = () => {
      const target = findVisibleTarget(stepConfig.selectors);
      if (!target) {
        setBox(null);
        return;
      }
      const rect = target.getBoundingClientRect();
      setBox({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
      });
    };

    const scrollTimer = window.setTimeout(() => {
      const target = findVisibleTarget(stepConfig.selectors);
      if (target) {
        const rect = target.getBoundingClientRect();
        const needsScroll =
          rect.top < 72 || rect.bottom > window.innerHeight - 160;
        if (needsScroll) {
          const reduced =
            window.matchMedia &&
            window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          target.scrollIntoView({
            behavior: reduced ? "auto" : "smooth",
            block: "center",
          });
        }
      }
      measure();
    }, 40);

    const rafId = window.requestAnimationFrame(measure);
    const settleTimer = window.setTimeout(measure, 140);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure, { passive: true });

    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(settleTimer);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [activeStep]);

  if (activeStep === null) {
    return null;
  }

  const currentStep = TOUR_STEPS[activeStep];
  const isFirst = activeStep === 0;
  const isLast = activeStep === TOUR_STEPS.length - 1;

  const pad = 8;
  const cutoutX = box ? Math.max(4, box.left - pad) : 0;
  const cutoutY = box ? Math.max(4, box.top - pad) : 0;
  const cutoutW = box ? box.width + pad * 2 : 0;
  const cutoutH = box ? box.height + pad * 2 : 0;

  // Compute safe popover coordinates clamped inside mobile/desktop viewports
  const popoverWidth = box ? Math.min(340, box.viewportW - 24) : 340;
  let popoverLeft = 12;
  let popoverTop = 80;

  if (box) {
    const desiredCenter = box.left + box.width / 2 - popoverWidth / 2;
    popoverLeft = Math.max(
      12,
      Math.min(box.viewportW - popoverWidth - 12, desiredCenter)
    );
    const spaceBelow = box.viewportH - (cutoutY + cutoutH);
    if (spaceBelow >= 215 || cutoutY < 220) {
      popoverTop = Math.min(box.viewportH - 220, cutoutY + cutoutH + 14);
    } else {
      popoverTop = Math.max(12, cutoutY - 210);
    }
  } else if (typeof window !== "undefined") {
    popoverLeft = Math.max(12, (window.innerWidth - popoverWidth) / 2);
    popoverTop = Math.max(12, window.innerHeight / 2 - 110);
  }

  const StepIcon =
    currentStep.icon === "collections"
      ? Compass
      : currentStep.icon === "latest"
        ? BarChart3
        : Sparkles;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dashboard-tour-title"
      className="fixed inset-0 z-50"
    >
      {/* Dimmed backdrop with smooth cutout around highlighted target */}
      <svg
        aria-hidden="true"
        onClick={closeTour}
        className="fixed inset-0 w-full h-full cursor-pointer"
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {box && (
              <rect
                x={cutoutX}
                y={cutoutY}
                width={cutoutW}
                height={cutoutH}
                rx={12}
                ry={12}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(28, 25, 23, 0.52)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* Warm Amber Spotlight Ring */}
      {box && (
        <div
          aria-hidden="true"
          style={{
            top: cutoutY,
            left: cutoutX,
            width: cutoutW,
            height: cutoutH,
          }}
          className="fixed pointer-events-none rounded-xl border-2 border-primary ring-4 ring-primary/25 transition-all duration-200"
        />
      )}

      {/* Spotlight Popover Card */}
      <div
        style={{
          top: popoverTop,
          left: popoverLeft,
          width: popoverWidth,
        }}
        className="fixed rounded-tactile border border-border bg-surface p-5 shadow-warm-xl space-y-4 text-charcoal-900"
      >
        <div className="flex items-start justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-canvas-subtle border border-border text-[11px] font-mono font-bold text-primary">
            <StepIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{currentStep.badge}</span>
          </span>

          <button
            type="button"
            onClick={closeTour}
            aria-label="Skip quick tour"
            className="p-1 rounded-md text-charcoal-500 hover:text-charcoal-900 hover:bg-canvas-subtle transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3
            id="dashboard-tour-title"
            className="text-base font-bold text-charcoal-900 leading-snug"
          >
            {currentStep.title}
          </h3>
          <p className="text-xs sm:text-sm text-charcoal-700 leading-relaxed">
            {currentStep.description}
          </p>
        </div>

        {/* Step dots + navigation actions */}
        <div className="pt-2 border-t border-border/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {TOUR_STEPS.map((s, idx) => (
              <span
                key={s.id}
                className={`h-2 rounded-full transition-all ${
                  idx === activeStep
                    ? "w-5 bg-primary"
                    : "w-2 bg-border-dark"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={closeTour}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-charcoal-500 hover:text-charcoal-900 transition-colors"
            >
              Skip
            </button>

            {!isFirst && (
              <button
                type="button"
                onClick={() => setActiveStep((prev) => (prev !== null ? prev - 1 : 0))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-canvas-subtle hover:bg-surface text-xs font-semibold text-charcoal-900 transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  closeTour();
                } else {
                  setActiveStep((prev) => (prev !== null ? prev + 1 : 0));
                }
              }}
              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-warm-sm transition-colors"
            >
              <span>{isLast ? "Got It" : "Next"}</span>
              {isLast ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <ArrowRight className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
