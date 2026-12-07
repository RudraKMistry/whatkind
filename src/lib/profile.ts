export interface UserProfile {
  id?: string;
  profileToken: string;
  firstName: string;
  middleName: string;
  lastName: string;
  fullName: string;
  email: string;
  birthDate: string;
  gender: string;
  notes: string;
  tosAccepted: boolean;
  tosVersion: string;
  tosAgreedAt?: string;
}

export const PROFILE_STORAGE_KEY = "survey_respondent_profile_v1";

export const GENDER_OPTIONS = [
  "Female",
  "Male",
  "Non-binary",
  "Prefer not to say",
  "Other",
] as const;

/** Generate a random client profile token for grouping tests under one person. */
export function generateProfileToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "prof_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Check whether all required identity fields and upfront Terms acceptance are satisfied. */
export function isProfileComplete(profile: Partial<UserProfile> | null | undefined): profile is UserProfile {
  if (!profile) return false;
  return (
    typeof profile.profileToken === "string" &&
    profile.profileToken.trim().length >= 8 &&
    typeof profile.firstName === "string" &&
    profile.firstName.trim().length >= 1 &&
    typeof profile.middleName === "string" &&
    profile.middleName.trim().length >= 1 &&
    typeof profile.lastName === "string" &&
    profile.lastName.trim().length >= 1 &&
    typeof profile.email === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim()) &&
    typeof profile.birthDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(profile.birthDate.trim()) &&
    typeof profile.gender === "string" &&
    profile.gender.trim().length >= 1 &&
    profile.tosAccepted === true
  );
}

/** Load saved profile from localStorage or sessionStorage (safe for SSR). */
export function loadStoredProfile(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw =
      window.localStorage.getItem(PROFILE_STORAGE_KEY) ||
      window.sessionStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const firstName = typeof parsed.firstName === "string" ? parsed.firstName : "";
      const middleName = typeof parsed.middleName === "string" ? parsed.middleName : "";
      const lastName = typeof parsed.lastName === "string" ? parsed.lastName : "";
      const computedFullName = [firstName, middleName, lastName].filter(Boolean).join(" ").trim();
      return {
        id: typeof parsed.id === "string" ? parsed.id : undefined,
        profileToken: typeof parsed.profileToken === "string" ? parsed.profileToken : generateProfileToken(),
        firstName,
        middleName,
        lastName,
        fullName:
          typeof parsed.fullName === "string" && parsed.fullName.trim().length > 0
            ? parsed.fullName
            : computedFullName,
        email: typeof parsed.email === "string" ? parsed.email : "",
        birthDate: typeof parsed.birthDate === "string" ? parsed.birthDate : "",
        gender: typeof parsed.gender === "string" ? parsed.gender : "",
        notes: typeof parsed.notes === "string" ? parsed.notes : "",
        tosAccepted: parsed.tosAccepted === true,
        tosVersion: typeof parsed.tosVersion === "string" ? parsed.tosVersion : "",
        tosAgreedAt: typeof parsed.tosAgreedAt === "string" ? parsed.tosAgreedAt : undefined,
      };
    }
  } catch {
    return null;
  }
  return null;
}

/** Check if the user chose "Stay signed in" (persisted in localStorage). */
export function isStayingSignedIn(): boolean {
  if (typeof window === "undefined") return true;
  try {
    if (window.sessionStorage.getItem(PROFILE_STORAGE_KEY)) return false;
    return true;
  } catch {
    return true;
  }
}

const CACHED_SURVEY_PREFIXES = [
  "survey_latest_result_v1_",
  "survey_latest_result_v2_",
  "survey_draft_",
] as const;

function clearStorageByPrefixes(storage: Storage): void {
  const keysToRemove: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (key && CACHED_SURVEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach((key) => storage.removeItem(key));
}

/** Clear cached survey results (v1/v2) and in-progress survey drafts from browser storage. */
export function clearCachedSurveyStorage(): void {
  if (typeof window === "undefined") return;
  try {
    clearStorageByPrefixes(window.localStorage);
    clearStorageByPrefixes(window.sessionStorage);
  } catch {
    // Ignore storage errors
  }
}

/** Persist profile (localStorage if staySignedIn, otherwise sessionStorage) and notify listeners. */
export function saveStoredProfile(profile: UserProfile, staySignedIn = true): void {
  if (typeof window === "undefined") return;
  try {
    const existing = loadStoredProfile();
    if (existing && existing.profileToken !== profile.profileToken) {
      clearCachedSurveyStorage();
    }

    const serialized = JSON.stringify(profile);
    if (staySignedIn) {
      window.localStorage.setItem(PROFILE_STORAGE_KEY, serialized);
      window.sessionStorage.removeItem(PROFILE_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(PROFILE_STORAGE_KEY, serialized);
      window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    }
    window.dispatchEvent(new CustomEvent("survey-profile-updated", { detail: profile }));
  } catch {
    // Ignore storage quota errors
  }
}

/** Log out the current respondent profile and clear cached quiz results/drafts on this device. */
export function clearStoredProfile(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PROFILE_STORAGE_KEY);
    window.sessionStorage.removeItem(PROFILE_STORAGE_KEY);
    clearCachedSurveyStorage();
    window.dispatchEvent(new CustomEvent("survey-profile-updated", { detail: null }));
  } catch {
    // Ignore storage errors
  }
}
