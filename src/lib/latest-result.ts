import type { PsychometricResult } from "@/types/survey";

export const LATEST_RESULT_SCORING_VERSION = "2026-12-07-v2";

export interface SavedLatestResult {
  result: PsychometricResult | null;
  referenceId: string;
  shareToken?: string;
  consentedAt: string;
  tcChecksum: string;
  savedAt: string;
  profileToken?: string;
  scoringVersion?: string;
}

const STORAGE_PREFIX = "survey_latest_result_v2_";
const LEGACY_STORAGE_PREFIX = "survey_latest_result_v1_";

function removeLegacyLatestResult(campaignSlug: string): void {
  try {
    window.localStorage.removeItem(`${LEGACY_STORAGE_PREFIX}${campaignSlug}`);
  } catch {
    // Ignore storage errors
  }
}

export function saveLatestResult(
  campaignSlug: string,
  payload: Omit<SavedLatestResult, "savedAt">
): void {
  if (typeof window === "undefined") return;
  try {
    removeLegacyLatestResult(campaignSlug);
    const entry: SavedLatestResult = {
      ...payload,
      scoringVersion: LATEST_RESULT_SCORING_VERSION,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(`${STORAGE_PREFIX}${campaignSlug}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLatestResult(
  campaignSlug: string,
  expectedProfileToken?: string | null
): SavedLatestResult | null {
  if (typeof window === "undefined") return null;
  try {
    const key = `${STORAGE_PREFIX}${campaignSlug}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      removeLegacyLatestResult(campaignSlug);
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<SavedLatestResult> | null;
    if (!parsed || typeof parsed !== "object" || !parsed.referenceId) {
      removeLegacyLatestResult(campaignSlug);
      return null;
    }
    if (parsed.scoringVersion !== LATEST_RESULT_SCORING_VERSION) {
      window.localStorage.removeItem(key);
      removeLegacyLatestResult(campaignSlug);
      return null;
    }
    if (expectedProfileToken && parsed.profileToken !== expectedProfileToken) {
      removeLegacyLatestResult(campaignSlug);
      return null;
    }
    return parsed as SavedLatestResult;
  } catch {
    return null;
  }
}
