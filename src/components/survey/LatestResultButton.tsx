"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { loadStoredProfile } from "@/lib/profile";
import { loadLatestResult, saveLatestResult, SavedLatestResult } from "@/lib/latest-result";

let pendingFetch: Promise<Record<string, SavedLatestResult>> | null = null;
let cachedKey: string | null = null;

async function fetchLatestFromServer(
  profileToken?: string | null
): Promise<Record<string, SavedLatestResult>> {
  const key = profileToken || "__session__";
  if (pendingFetch && cachedKey === key) {
    return pendingFetch;
  }
  cachedKey = key;
  pendingFetch = fetch("/api/profile/latest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profileToken ? { profileToken } : {}),
  })
    .then((res) => (res.ok ? res.json() : { results: {} }))
    .then((data: { results?: Record<string, SavedLatestResult> }) => {
      const map: Record<string, SavedLatestResult> = data?.results || {};
      const activeProfileToken = profileToken ?? loadStoredProfile()?.profileToken;
      for (const [slug, entry] of Object.entries(map)) {
        if (entry && entry.referenceId) {
          saveLatestResult(slug, {
            result: entry.result,
            referenceId: entry.referenceId,
            shareToken: entry.shareToken,
            consentedAt: entry.consentedAt,
            tcChecksum: entry.tcChecksum,
            profileToken: activeProfileToken,
          });
        }
      }
      return map;
    })
    .catch(() => ({}));
  return pendingFetch;
}

export function LatestResultButton({ slug }: { slug: string }) {
  const [saved, setSaved] = useState<SavedLatestResult | null>(null);

  useEffect(() => {
    let cancelled = false;

    const syncLatest = () => {
      const profile = loadStoredProfile();
      const local = loadLatestResult(slug, profile?.profileToken);
      if (local && (!local.profileToken || local.profileToken === profile?.profileToken)) {
        if (!cancelled) setSaved(local);
        return;
      }

      fetchLatestFromServer(profile?.profileToken).then((map) => {
        if (!cancelled) {
          setSaved(map[slug] || null);
        }
      });
    };

    syncLatest();

    const handleProfileChange = (e: Event) => {
      const custom = e as CustomEvent<unknown>;
      pendingFetch = null;
      cachedKey = null;
      if (custom.detail === null) {
        if (!cancelled) setSaved(null);
      } else {
        syncLatest();
      }
    };

    window.addEventListener("survey-profile-updated", handleProfileChange);
    return () => {
      cancelled = true;
      window.removeEventListener("survey-profile-updated", handleProfileChange);
    };
  }, [slug]);

  if (!saved) return null;

  return (
    <Link
      href={`/s/${slug}?view=latest`}
      data-tour-target="latest-result-btn"
      aria-label={`View your latest result for ${slug}`}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-border bg-canvas-subtle hover:bg-surface text-charcoal-900 text-xs sm:text-sm font-semibold shadow-warm-xs transition-all hover:-translate-y-0.5"
      title={
        saved.result?.archetypeTitle
          ? `View your latest result: ${saved.result.archetypeTitle}`
          : "View your latest result"
      }
    >
      <BarChart3 className="h-3.5 w-3.5 text-primary" />
      <span>Latest Result</span>
    </Link>
  );
}
