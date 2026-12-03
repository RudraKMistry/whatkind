"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  LogOut,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  UserProfile,
  GENDER_OPTIONS,
  isProfileComplete,
  isStayingSignedIn,
  loadStoredProfile,
  saveStoredProfile,
  clearStoredProfile,
} from "@/lib/profile";

interface ProfileFormProps {
  initialProfile?: UserProfile | null;
  onSaved: (profile: UserProfile) => void;
  onCancel?: () => void;
  onLoggedOut?: () => void;
  submitLabel?: string;
}

export function ProfileForm({
  initialProfile,
  onSaved,
  onCancel,
  onLoggedOut,
  submitLabel = "Save Profile",
}: ProfileFormProps) {
  const router = useRouter();
  const todayIso = new Date().toISOString().split("T")[0];

  const [firstName, setFirstName] = useState(initialProfile?.firstName || "");
  const [middleName, setMiddleName] = useState(initialProfile?.middleName || "");
  const [lastName, setLastName] = useState(initialProfile?.lastName || "");
  const [email, setEmail] = useState(initialProfile?.email || "");
  const [birthDate, setBirthDate] = useState(initialProfile?.birthDate || "");
  const [gender, setGender] = useState(initialProfile?.gender || "");
  const [notes, setNotes] = useState(initialProfile?.notes || "");
  const [staySignedIn, setStaySignedIn] = useState<boolean>(() => isStayingSignedIn());

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (initialProfile) {
      setFirstName(initialProfile.firstName || "");
      setMiddleName(initialProfile.middleName || "");
      setLastName(initialProfile.lastName || "");
      setEmail(initialProfile.email || "");
      setBirthDate(initialProfile.birthDate || "");
      setGender(initialProfile.gender || "");
      setNotes(initialProfile.notes || "");
      setStaySignedIn(isStayingSignedIn());
    }
  }, [initialProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanFirst = firstName.trim();
    const cleanMiddle = middleName.trim();
    const cleanLast = lastName.trim();
    const cleanEmail = email.trim();
    const cleanBirthDate = birthDate.trim();
    const cleanGender = gender.trim();
    const cleanNotes = notes.trim();

    if (!cleanFirst || !cleanMiddle || !cleanLast) {
      setError("Please enter your first, middle, and last name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanBirthDate) || cleanBirthDate > todayIso) {
      setError("Please pick a valid birth date (not in the future).");
      return;
    }
    if (!cleanGender) {
      setError("Please select your gender.");
      return;
    }
    if (newPassword.length > 0) {
      if (newPassword.length < 6) {
        setError("New password must be at least 6 characters.");
        return;
      }
      if (!currentPassword) {
        setError("Please enter your current password to set a new password.");
        return;
      }
    }

    setIsSaving(true);
    try {
      const payload: {
        firstName: string;
        middleName: string;
        lastName: string;
        email: string;
        birthDate: string;
        gender: string;
        notes: string;
        currentPassword?: string;
        newPassword?: string;
      } = {
        firstName: cleanFirst,
        middleName: cleanMiddle,
        lastName: cleanLast,
        email: cleanEmail,
        birthDate: cleanBirthDate,
        gender: cleanGender,
        notes: cleanNotes,
      };

      if (newPassword.length > 0) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        success?: boolean;
        profile?: UserProfile;
        error?: string;
      };

      if (!res.ok || !data.profile) {
        throw new Error(data.error || "Could not save your profile.");
      }

      saveStoredProfile(data.profile, staySignedIn);
      setCurrentPassword("");
      setNewPassword("");
      onSaved(data.profile);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not save your profile.";
      setError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    setError(null);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Proceed with local cleanup even if network fails
    } finally {
      clearStoredProfile();
      onLoggedOut?.();
      setIsLoggingOut(false);
      router.push("/");
      router.refresh();
    }
  };

  const canLogout = Boolean(initialProfile?.email || isProfileComplete(initialProfile));

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="profile-first-name" className="block text-xs font-semibold text-charcoal-900">
            First Name <span className="text-terracotta">*</span>
          </label>
          <input
            id="profile-first-name"
            type="text"
            required
            maxLength={60}
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="Alex"
            className="w-full px-3 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-middle-name" className="block text-xs font-semibold text-charcoal-900">
            Middle Name <span className="text-terracotta">*</span>
          </label>
          <input
            id="profile-middle-name"
            type="text"
            required
            maxLength={60}
            value={middleName}
            onChange={(e) => setMiddleName(e.target.value)}
            placeholder="Jordan"
            className="w-full px-3 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-last-name" className="block text-xs font-semibold text-charcoal-900">
            Last Name <span className="text-terracotta">*</span>
          </label>
          <input
            id="profile-last-name"
            type="text"
            required
            maxLength={60}
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Morgan"
            className="w-full px-3 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="profile-email" className="block text-xs font-semibold text-charcoal-900">
            Email Address <span className="text-terracotta">*</span>
          </label>
          <input
            id="profile-email"
            type="email"
            required
            maxLength={180}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="e.g. alex@example.com"
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-birth-date" className="block text-xs font-semibold text-charcoal-900">
            Birth Date <span className="text-terracotta">*</span>
          </label>
          <input
            id="profile-birth-date"
            type="date"
            required
            max={todayIso}
            value={birthDate}
            onChange={(e) => setBirthDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-gender" className="block text-xs font-semibold text-charcoal-900">
            Gender <span className="text-terracotta">*</span>
          </label>
          <select
            id="profile-gender"
            required
            value={gender}
            onChange={(e) => setGender(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value="">-- Choose one --</option>
            {GENDER_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="profile-notes" className="block text-xs font-semibold text-charcoal-900">
          Extra Details <span className="text-charcoal-500 font-normal">(Optional)</span>
        </label>
        <textarea
          id="profile-notes"
          rows={2}
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Add any extra details about yourself you want to share with the quiz admin (job, background, hobbies, etc.)..."
          className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary resize-y"
        />
      </div>

      {/* Optional Change Password */}
      <div className="rounded-lg bg-canvas-subtle border border-border p-3.5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-charcoal-900">
          <Lock className="h-3.5 w-3.5 text-primary shrink-0" />
          <span>Change Password</span>
          <span className="text-charcoal-500 font-normal">(Optional — leave blank to keep current password)</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor="profile-current-password" className="block text-xs font-semibold text-charcoal-900">
              Current Password
            </label>
            <div className="relative">
              <input
                id="profile-current-password"
                type={showCurrentPassword ? "text" : "password"}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Required if changing password"
                className="w-full px-3 py-2 pr-9 rounded-lg border border-border bg-surface text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPassword((prev) => !prev)}
                aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
                className="absolute inset-y-0 right-0 flex items-center px-2.5 text-charcoal-500 hover:text-charcoal-900"
              >
                {showCurrentPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="profile-new-password" className="block text-xs font-semibold text-charcoal-900">
              New Password
            </label>
            <div className="relative">
              <input
                id="profile-new-password"
                type={showNewPassword ? "text" : "password"}
                minLength={6}
                maxLength={128}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-3 py-2 pr-9 rounded-lg border border-border bg-surface text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                className="absolute inset-y-0 right-0 flex items-center px-2.5 text-charcoal-500 hover:text-charcoal-900"
              >
                {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-terracotta-soft border border-terracotta/30 flex items-center gap-2 text-xs text-terracotta font-medium"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs text-charcoal-800 pt-1">
        <input
          type="checkbox"
          checked={staySignedIn}
          onChange={(e) => setStaySignedIn(e.target.checked)}
          className="h-4 w-4 rounded border-border text-primary focus:ring-primary accent-primary cursor-pointer"
        />
        <span className="font-medium">
          Stay signed in on this device (keep my profile cached between visits)
        </span>
      </label>

      <div className="rounded-lg bg-canvas-subtle border border-border p-3 flex items-start gap-2 text-[11px] text-charcoal-600">
        <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <span>
          Your account details and quiz responses are stored privately for the site admin only. Other visitors cannot see your profile.
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div>
          {canLogout && (
            <button
              type="button"
              onClick={handleLogout}
              disabled={isSaving || isLoggingOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-terracotta/30 bg-terracotta-soft hover:bg-terracotta/15 text-terracotta text-xs sm:text-sm font-medium transition-colors disabled:opacity-60"
            >
              {isLoggingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
              <span>{isLoggingOut ? "Logging Out..." : "Log Out"}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 ml-auto">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              disabled={isSaving || isLoggingOut}
              className="px-4 py-2 rounded-lg border border-border bg-surface hover:bg-canvas-subtle text-xs sm:text-sm font-medium text-charcoal-700"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={isSaving || isLoggingOut}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-xs sm:text-sm font-semibold shadow-warm-md transition-all disabled:opacity-60"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Saving Profile...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                <span>{submitLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (profile: UserProfile) => void;
  initialProfile?: UserProfile | null;
}

export function ProfileModal({
  isOpen,
  onClose,
  onSaved,
  initialProfile,
}: ProfileModalProps) {
  const [stored, setStored] = useState<UserProfile | null>(initialProfile ?? null);

  useEffect(() => {
    if (isOpen) {
      setStored(loadStoredProfile() || initialProfile || null);
    }
  }, [isOpen, initialProfile]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 backdrop-blur-sm p-4 overflow-y-auto animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-xl rounded-tactile border border-border bg-surface p-5 sm:p-8 shadow-warm-xl space-y-5 text-charcoal-900 my-8">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary-soft border border-primary/30 flex items-center justify-center text-primary shrink-0">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 id="profile-modal-title" className="text-lg font-bold text-charcoal-900 font-sans">
                Your Account Profile
              </h2>
              <p className="text-xs text-charcoal-600">
                Update your personal details or change your password anytime.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-charcoal-500 hover:text-charcoal-900 hover:bg-canvas-subtle"
            aria-label="Close profile dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <ProfileForm
          initialProfile={stored}
          onCancel={onClose}
          onLoggedOut={onClose}
          onSaved={(saved) => {
            onSaved?.(saved);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
