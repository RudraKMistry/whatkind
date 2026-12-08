"use client";

import React, { useEffect, useState } from "react";
import { History, Sparkles, X } from "lucide-react";
import {
  CURRENT_APP_VERSION,
  UPDATE_LOG_RELEASES,
} from "@/lib/changelog";

interface UpdateLogButtonProps {
  compact?: boolean;
}

export function UpdateLogButton({ compact = false }: UpdateLogButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`View WhatKind v${CURRENT_APP_VERSION} update log`}
        className={`inline-flex items-center gap-1.5 rounded-full border border-border bg-surface hover:bg-canvas-subtle text-xs font-semibold text-charcoal-700 hover:text-charcoal-900 transition-all shadow-warm-xs ${
          compact ? "px-3 py-1.5" : "px-3.5 py-1.5"
        }`}
      >
        <History className="h-3.5 w-3.5 text-primary shrink-0" />
        <span className="font-mono text-primary font-bold">
          v{CURRENT_APP_VERSION}
        </span>
        <span>Updates</span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="update-log-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            aria-hidden="true"
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-charcoal-900/45 backdrop-blur-[2px]"
          />

          <div className="relative z-10 w-full max-w-lg rounded-tactile border border-border bg-surface shadow-warm-xl overflow-hidden text-charcoal-900">
            <div className="px-5 py-4 bg-canvas-subtle border-b border-border flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-primary-soft border border-primary/25 text-primary">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <h2
                    id="update-log-title"
                    className="text-base font-bold text-charcoal-900 leading-tight"
                  >
                    What&apos;s New in WhatKind
                  </h2>
                  <p className="text-[11px] font-mono text-charcoal-500">
                    Current release · v{CURRENT_APP_VERSION}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close update log"
                className="p-1.5 rounded-lg text-charcoal-500 hover:text-charcoal-900 hover:bg-surface transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
              {UPDATE_LOG_RELEASES.map((release, idx) => (
                <section
                  key={release.version}
                  className={`rounded-tactile border p-4 space-y-2.5 ${
                    idx === 0
                      ? "border-primary/35 bg-canvas"
                      : "border-border bg-surface"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-primary-soft text-terracotta border border-primary/25">
                        v{release.version}
                      </span>
                      <h3 className="text-sm font-bold text-charcoal-900">
                        {release.title}
                      </h3>
                    </div>
                    <span className="font-mono text-[11px] text-charcoal-500">
                      {release.date}
                    </span>
                  </div>

                  <ul className="space-y-1.5 text-xs sm:text-sm text-charcoal-700 leading-relaxed">
                    {release.items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>

            <div className="px-5 py-3 bg-canvas-subtle border-t border-border flex justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-warm-sm transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
