"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import {
  UserProfile,
  GENDER_OPTIONS,
  saveStoredProfile,
  clearStoredProfile,
  isStayingSignedIn,
} from "@/lib/profile";
import { CANONICAL_TC_CHECKSUM, DEFAULT_TC_VERSION } from "@/lib/terms";

export interface AuthPortalGateProps {
  initialMode?: "login" | "register";
  nextUrl?: string;
  needsTermsOnly?: boolean;
  existingProfile?: UserProfile | null;
  onAuthenticated?: (profile: UserProfile) => void;
  embedded?: boolean;
  requestedTab?: { mode: "login" | "register"; seq: number } | null;
}

type GateView = "login" | "register" | "forgot" | "terms_only" | "recovery_banner" | "reset_success";

interface ApiErrorPayload {
  error?: string;
  details?: {
    fieldErrors?: Record<string, string[] | undefined>;
  };
}

function getSafeNextUrl(nextUrl?: string): string {
  if (typeof nextUrl === "string" && nextUrl.startsWith("/") && !nextUrl.startsWith("//")) {
    return nextUrl;
  }
  return "/";
}

function extractErrorMessage(data: ApiErrorPayload | null, fallback: string): string {
  if (!data) return fallback;
  if (data.details?.fieldErrors) {
    for (const messages of Object.values(data.details.fieldErrors)) {
      if (messages && messages.length > 0 && messages[0]) {
        return messages[0];
      }
    }
  }
  return data.error || fallback;
}

export function AuthPortalGate({
  initialMode = "login",
  nextUrl,
  needsTermsOnly = false,
  existingProfile = null,
  onAuthenticated,
  embedded = false,
  requestedTab = null,
}: AuthPortalGateProps) {
  const router = useRouter();
  const safeNext = getSafeNextUrl(nextUrl);
  const todayIso = new Date().toISOString().split("T")[0];

  const [view, setView] = useState<GateView>(
    needsTermsOnly ? "terms_only" : initialMode
  );
  const [activeProfile, setActiveProfile] = useState<UserProfile | null>(existingProfile);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sign In state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [staySignedIn, setStaySignedIn] = useState<boolean>(true);

  // Create Account state
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [notes, setNotes] = useState("");
  const [regTosAccepted, setRegTosAccepted] = useState(false);

  // Registration backup recovery code banner
  const [issuedRecoveryCode, setIssuedRecoveryCode] = useState<string | null>(null);
  const [registeredProfile, setRegisteredProfile] = useState<UserProfile | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Updated Terms acceptance state
  const [updateTosAccepted, setUpdateTosAccepted] = useState(false);

  // Forgot Password state
  const [forgotEmail, setForgotEmail] = useState("");
  const [recoveryCodeInput, setRecoveryCodeInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [rotatedRecoveryCode, setRotatedRecoveryCode] = useState<string | null>(null);

  useEffect(() => {
    if (needsTermsOnly) {
      setView("terms_only");
    }
  }, [needsTermsOnly]);

  useEffect(() => {
    if (existingProfile) {
      setActiveProfile(existingProfile);
    }
  }, [existingProfile]);

  useEffect(() => {
    if (!requestedTab || needsTermsOnly) return;
    setError(null);
    setView(requestedTab.mode);
  }, [requestedTab, needsTermsOnly]);

  const finishNavigation = (profile: UserProfile) => {
    onAuthenticated?.(profile);
    router.push(safeNext);
    router.refresh();
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = loginEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!loginPassword) {
      setError("Please enter your password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          password: loginPassword,
          staySignedIn,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        profile?: UserProfile;
        needsTermsUpdate?: boolean;
      } & ApiErrorPayload;

      if (!res.ok || !data.success || !data.profile) {
        setError(extractErrorMessage(data, "Could not sign in. Please check your credentials."));
        return;
      }

      saveStoredProfile(data.profile, staySignedIn);
      setActiveProfile(data.profile);

      if (data.needsTermsUpdate) {
        setUpdateTosAccepted(false);
        setView("terms_only");
        return;
      }

      finishNavigation(data.profile);
    } catch {
      setError("Network error while signing in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanFirst = firstName.trim();
    const cleanMiddle = middleName.trim();
    const cleanLast = lastName.trim();
    const cleanEmail = regEmail.trim();

    if (!cleanFirst || !cleanMiddle || !cleanLast) {
      setError("Please enter your first, middle, and last name.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || birthDate > todayIso) {
      setError("Please enter a valid date of birth (not in the future).");
      return;
    }
    if (!gender) {
      setError("Please select your gender.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (regPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (!regTosAccepted) {
      setError("Please agree to the Terms of Service & Privacy Policy to create your account.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: cleanFirst,
          middleName: cleanMiddle,
          lastName: cleanLast,
          email: cleanEmail,
          birthDate,
          gender,
          password: regPassword,
          confirmPassword: regConfirmPassword,
          notes: notes.trim(),
          staySignedIn,
          tosAccepted: true,
          tcVersion: DEFAULT_TC_VERSION,
          tcChecksum: CANONICAL_TC_CHECKSUM,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        profile?: UserProfile;
        recoveryCode?: string;
      } & ApiErrorPayload;

      if (!res.ok || !data.success || !data.profile) {
        setError(extractErrorMessage(data, "Could not create your account. Please check your details."));
        return;
      }

      saveStoredProfile(data.profile, staySignedIn);
      setActiveProfile(data.profile);

      if (data.recoveryCode) {
        setRegisteredProfile(data.profile);
        setIssuedRecoveryCode(data.recoveryCode);
        setCopiedCode(false);
        setView("recovery_banner");
        return;
      }

      finishNavigation(data.profile);
    } catch {
      setError("Network error while creating your account. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAcceptUpdatedTerms = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!updateTosAccepted) {
      setError("Please check the box to accept the updated Terms of Service & Privacy Policy.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/accept-terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agreed: true,
          tcVersion: DEFAULT_TC_VERSION,
          tcChecksum: CANONICAL_TC_CHECKSUM,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        profile?: UserProfile;
      } & ApiErrorPayload;

      if (!res.ok || !data.success || !data.profile) {
        setError(extractErrorMessage(data, "Could not save your consent. Please try again."));
        return;
      }

      saveStoredProfile(data.profile, isStayingSignedIn());
      setActiveProfile(data.profile);
      finishNavigation(data.profile);
    } catch {
      setError("Network error while accepting terms. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogoutFromTerms = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Clear local profile regardless
    } finally {
      clearStoredProfile();
      setActiveProfile(null);
      setUpdateTosAccepted(false);
      setView("login");
      setIsSubmitting(false);
      router.refresh();
    }
  };

  const handleForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = forgotEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!recoveryCodeInput.trim()) {
      setError("Please enter your backup recovery code.");
      return;
    }
    if (newPassword.length < 6) {
      setError("New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError("New passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cleanEmail,
          recoveryCode: recoveryCodeInput.trim().toUpperCase(),
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = (await res.json()) as {
        success?: boolean;
        newRecoveryCode?: string;
      } & ApiErrorPayload;

      if (!res.ok || !data.success) {
        setError(extractErrorMessage(data, "Could not reset your password. Please try again."));
        return;
      }

      setRotatedRecoveryCode(data.newRecoveryCode || null);
      setCopiedCode(false);
      setLoginEmail(cleanEmail);
      setLoginPassword("");
      setView("reset_success");
    } catch {
      setError("Network error while resetting your password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const switchTab = (tab: "login" | "register") => {
    setError(null);
    setView(tab);
  };

  const openForgotView = () => {
    setError(null);
    setForgotEmail(loginEmail.trim());
    setRecoveryCodeInput("");
    setNewPassword("");
    setConfirmNewPassword("");
    setRotatedRecoveryCode(null);
    setView("forgot");
  };

  const wrapperContent = (
    <div className="w-full max-w-xl mx-auto space-y-6">
        {/* Brand Header (standalone pages only; embedded showcase provides its own section heading) */}
        {!embedded && (
          <div className="text-center space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-border bg-surface text-xs font-semibold text-charcoal-700 shadow-warm-sm">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>WhatKind | Personality, Thinking &amp; Values</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-charcoal-900 font-sans">
              {view === "terms_only"
                ? "Updated Terms of Service"
                : view === "recovery_banner"
                  ? "Account Created"
                  : view === "forgot" || view === "reset_success"
                    ? "Recover Your Account"
                    : view === "register"
                      ? "Create Your Account"
                      : "Sign In to Continue"}
            </h1>
            <p className="text-xs sm:text-sm text-charcoal-700 max-w-md mx-auto leading-relaxed">
              {view === "terms_only"
                ? "One quick nod to our latest terms—then back to discovering WhatKind you are."
                : view === "recovery_banner"
                  ? "Your WhatKind account is ready. Save your one-time backup recovery code below before jumping in."
                  : view === "forgot" || view === "reset_success"
                    ? "Lost your password? That's the WhatKind of hiccup your backup recovery code was built for."
                    : "Sign in or create a one-time account to uncover WhatKind of personality, mind, and values drive you."}
            </p>
          </div>
        )}

        {/* Main Tactile Surface Card */}
        <div className="rounded-tactile border border-border bg-surface p-5 sm:p-8 shadow-warm-xl space-y-6 text-charcoal-900">
          {/* Segmented Tabs for Login / Register */}
          {(view === "login" || view === "register") && (
            <div
              role="tablist"
              aria-label="Account authentication mode"
              className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-canvas-subtle border border-border"
            >
              <button
                type="button"
                role="tab"
                aria-selected={view === "login"}
                onClick={() => switchTab("login")}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs sm:text-sm font-semibold transition-all ${
                  view === "login"
                    ? "bg-surface text-charcoal-900 shadow-warm-sm border border-border/80"
                    : "text-charcoal-500 hover:text-charcoal-900"
                }`}
              >
                <LogIn className="h-4 w-4 text-primary shrink-0" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === "register"}
                onClick={() => switchTab("register")}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-md text-xs sm:text-sm font-semibold transition-all ${
                  view === "register"
                    ? "bg-surface text-charcoal-900 shadow-warm-sm border border-border/80"
                    : "text-charcoal-500 hover:text-charcoal-900"
                }`}
              >
                <UserPlus className="h-4 w-4 text-primary shrink-0" />
                <span>Create Account</span>
              </button>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-terracotta-soft border border-terracotta/30 flex items-start gap-2.5 text-xs sm:text-sm text-terracotta font-medium"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* VIEW: TERMS ONLY (Returning user with outdated TOS) */}
          {view === "terms_only" && (
            <form onSubmit={handleAcceptUpdatedTerms} className="space-y-5">
              <div className="rounded-lg bg-canvas-subtle border border-border p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Version {DEFAULT_TC_VERSION}</span>
                  </span>
                  {activeProfile?.email && (
                    <span className="text-xs font-mono text-charcoal-700 truncate max-w-full">
                      {activeProfile.fullName ? `${activeProfile.fullName} (${activeProfile.email})` : activeProfile.email}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-charcoal-700 leading-relaxed">
                  We updated our Terms of Service &amp; Privacy Policy. Please confirm your agreement once to continue taking quizzes under your existing account.
                </p>
              </div>

              <label className="flex items-start gap-3 cursor-pointer select-none rounded-lg border border-border bg-canvas p-3.5 hover:border-primary/50 transition-colors">
                <input
                  id="update-tos-accepted"
                  type="checkbox"
                  checked={updateTosAccepted}
                  onChange={(e) => setUpdateTosAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary accent-primary cursor-pointer shrink-0"
                />
                <span className="text-xs sm:text-sm text-charcoal-900 leading-relaxed">
                  I have read and agree to the{" "}
                  <Link
                    href="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline font-medium hover:text-primary-hover"
                  >
                    Terms of Service &amp; Privacy Policy
                  </Link>
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleLogoutFromTerms}
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-terracotta/30 bg-terracotta-soft hover:bg-terracotta/15 text-terracotta text-xs sm:text-sm font-medium transition-colors disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log Out</span>
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting || !updateTosAccepted}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-xs sm:text-sm font-semibold shadow-warm-md transition-all disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Saving Consent...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>Accept &amp; Continue</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* VIEW: SIGN IN */}
          {view === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-xs font-semibold text-charcoal-900">
                  Email Address <span className="text-terracotta">*</span>
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-charcoal-900">
                    Password <span className="text-terracotta">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={openForgotView}
                    className="text-xs font-semibold text-primary hover:text-primary-hover underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showLoginPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-charcoal-500 hover:text-charcoal-900"
                  >
                    {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs text-charcoal-800 pt-1">
                <input
                  type="checkbox"
                  checked={staySignedIn}
                  onChange={(e) => setStaySignedIn(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary accent-primary cursor-pointer"
                />
                <span className="font-medium">Stay signed in on this device</span>
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-sm font-semibold shadow-warm-md transition-all disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" />
                    <span>Sign In</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* VIEW: CREATE ACCOUNT */}
          {view === "register" && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              {/* Name row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="reg-first-name" className="block text-xs font-semibold text-charcoal-900">
                    First Name <span className="text-terracotta">*</span>
                  </label>
                  <input
                    id="reg-first-name"
                    type="text"
                    required
                    maxLength={60}
                    autoComplete="given-name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Alex"
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-middle-name" className="block text-xs font-semibold text-charcoal-900">
                    Middle Name <span className="text-terracotta">*</span>
                  </label>
                  <input
                    id="reg-middle-name"
                    type="text"
                    required
                    maxLength={60}
                    autoComplete="additional-name"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    placeholder="Jordan"
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-last-name" className="block text-xs font-semibold text-charcoal-900">
                    Last Name <span className="text-terracotta">*</span>
                  </label>
                  <input
                    id="reg-last-name"
                    type="text"
                    required
                    maxLength={60}
                    autoComplete="family-name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Morgan"
                    className="w-full px-3 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              </div>

              {/* Birth Date & Gender */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="reg-birth-date" className="block text-xs font-semibold text-charcoal-900">
                    Date of Birth <span className="text-terracotta">*</span>
                  </label>
                  <input
                    id="reg-birth-date"
                    type="date"
                    required
                    max={todayIso}
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-gender" className="block text-xs font-semibold text-charcoal-900">
                    Gender <span className="text-terracotta">*</span>
                  </label>
                  <select
                    id="reg-gender"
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

              {/* Email */}
              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="block text-xs font-semibold text-charcoal-900">
                  Email Address <span className="text-terracotta">*</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  maxLength={180}
                  autoComplete="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {/* Password & Confirm Password */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="reg-password" className="block text-xs font-semibold text-charcoal-900">
                    Password <span className="text-terracotta">*</span>{" "}
                    <span className="text-charcoal-500 font-normal">(min 6 chars)</span>
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showRegPassword ? "text" : "password"}
                      required
                      minLength={6}
                      maxLength={128}
                      autoComplete="new-password"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Create a password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((prev) => !prev)}
                      aria-label={showRegPassword ? "Hide password" : "Show password"}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-charcoal-500 hover:text-charcoal-900"
                    >
                      {showRegPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="reg-confirm-password" className="block text-xs font-semibold text-charcoal-900">
                    Confirm Password <span className="text-terracotta">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="reg-confirm-password"
                      type={showRegConfirmPassword ? "text" : "password"}
                      required
                      minLength={6}
                      maxLength={128}
                      autoComplete="new-password"
                      value={regConfirmPassword}
                      onChange={(e) => setRegConfirmPassword(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegConfirmPassword((prev) => !prev)}
                      aria-label={showRegConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-charcoal-500 hover:text-charcoal-900"
                    >
                      {showRegConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Optional Extra Details */}
              <div className="space-y-1.5">
                <label htmlFor="reg-notes" className="block text-xs font-semibold text-charcoal-900">
                  Extra Details <span className="text-charcoal-500 font-normal">(Optional)</span>
                </label>
                <textarea
                  id="reg-notes"
                  rows={2}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional notes about yourself (role, background, hobbies, etc.)..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary resize-y"
                />
              </div>

              {/* Stay Signed In */}
              <label className="flex items-center gap-2.5 cursor-pointer select-none text-xs text-charcoal-800">
                <input
                  type="checkbox"
                  checked={staySignedIn}
                  onChange={(e) => setStaySignedIn(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary accent-primary cursor-pointer"
                />
                <span className="font-medium">Stay signed in on this device</span>
              </label>

              {/* Single TOS Checkbox (No inline preview) */}
              <label className="flex items-start gap-3 cursor-pointer select-none rounded-lg border border-border bg-canvas p-3.5 hover:border-primary/50 transition-colors">
                <input
                  id="reg-tos-accepted"
                  type="checkbox"
                  required
                  checked={regTosAccepted}
                  onChange={(e) => setRegTosAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary accent-primary cursor-pointer shrink-0"
                />
                <span className="text-xs sm:text-sm text-charcoal-900 leading-relaxed">
                  I have read and agree to the{" "}
                  <Link
                    href="/terms"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary underline font-medium hover:text-primary-hover"
                  >
                    Terms of Service &amp; Privacy Policy
                  </Link>
                </span>
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-sm font-semibold shadow-warm-md transition-all disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creating Account...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>Create Account &amp; Continue</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* VIEW: REGISTRATION RECOVERY CODE BANNER */}
          {view === "recovery_banner" && issuedRecoveryCode && registeredProfile && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-success-soft border border-success/30 flex items-center justify-center text-success shrink-0">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-charcoal-900">
                    Save Your Backup Recovery Code
                  </h2>
                  <p className="text-xs text-charcoal-600">
                    Welcome, {registeredProfile.firstName}! Keep this code for emergency password resets.
                  </p>
                </div>
              </div>

              <div className="rounded-tactile border-2 border-primary/40 bg-primary-soft/40 p-5 text-center space-y-3">
                <div className="font-mono text-xl sm:text-2xl font-bold tracking-widest text-charcoal-900 break-all">
                  {issuedRecoveryCode}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCode(issuedRecoveryCode)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-border bg-surface hover:bg-canvas-subtle text-xs font-semibold text-charcoal-900 shadow-warm-xs transition-colors"
                >
                  {copiedCode ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-success" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-primary" />
                      <span>Copy Code</span>
                    </>
                  )}
                </button>
              </div>

              <div className="rounded-lg bg-canvas-subtle border border-border p-3.5 flex items-start gap-2.5 text-xs text-charcoal-700 leading-relaxed">
                <Lock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span>
                  Save this code somewhere safe. You can use it anytime on &ldquo;Forgot Password?&rdquo; to reset your password.
                </span>
              </div>

              <button
                type="button"
                onClick={() => finishNavigation(registeredProfile)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-sm font-semibold shadow-warm-md transition-all"
              >
                <span>Continue to Quizzes</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* VIEW: FORGOT PASSWORD */}
          {view === "forgot" && (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <button
                  type="button"
                  onClick={() => switchTab("login")}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-700 hover:text-charcoal-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Sign In</span>
                </button>
              </div>

              <form onSubmit={handleForgotReset} className="space-y-4">
                <div className="space-y-1.5">
                  <label htmlFor="forgot-email-reset" className="block text-xs font-semibold text-charcoal-900">
                    Account Email Address <span className="text-terracotta">*</span>
                  </label>
                  <input
                    id="forgot-email-reset"
                    type="email"
                    required
                    autoComplete="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="forgot-recovery-code" className="block text-xs font-semibold text-charcoal-900">
                    Backup Recovery Code <span className="text-terracotta">*</span>
                  </label>
                  <input
                    id="forgot-recovery-code"
                    type="text"
                    required
                    value={recoveryCodeInput}
                    onChange={(e) => setRecoveryCodeInput(e.target.value.toUpperCase())}
                    placeholder="REC-XXXX-XXXX"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-border bg-canvas-subtle font-mono text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label htmlFor="forgot-new-password" className="block text-xs font-semibold text-charcoal-900">
                        New Password <span className="text-terracotta">*</span>
                      </label>
                      <div className="relative">
                        <input
                          id="forgot-new-password"
                          type={showNewPassword ? "text" : "password"}
                          required
                          minLength={6}
                          maxLength={128}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Min 6 characters"
                          className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((prev) => !prev)}
                          aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-charcoal-500 hover:text-charcoal-900"
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="forgot-confirm-password" className="block text-xs font-semibold text-charcoal-900">
                        Confirm Password <span className="text-terracotta">*</span>
                      </label>
                      <div className="relative">
                        <input
                          id="forgot-confirm-password"
                          type={showConfirmNewPassword ? "text" : "password"}
                          required
                          minLength={6}
                          maxLength={128}
                          autoComplete="new-password"
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          placeholder="Repeat new password"
                          className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-border bg-canvas-subtle text-sm text-charcoal-900 placeholder:text-charcoal-400 focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                          aria-label={showConfirmNewPassword ? "Hide confirm password" : "Show confirm password"}
                          className="absolute inset-y-0 right-0 flex items-center px-3 text-charcoal-500 hover:text-charcoal-900"
                        >
                          {showConfirmNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-semibold shadow-warm-md transition-all disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Resetting Password...</span>
                      </>
                    ) : (
                      <span>Reset Password</span>
                    )}
                  </button>
                </form>
            </div>
          )}

          {/* VIEW: PASSWORD RESET SUCCESS */}
          {view === "reset_success" && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-success-soft border border-success/30 flex items-center justify-center text-success shrink-0">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-charcoal-900">
                    Password Reset Complete
                  </h2>
                  <p className="text-xs text-charcoal-600">
                    You can now sign in with your new password.
                  </p>
                </div>
              </div>

              {rotatedRecoveryCode && (
                <div className="rounded-tactile border-2 border-primary/40 bg-primary-soft/40 p-4 text-center space-y-2.5">
                  <span className="block text-xs font-semibold text-charcoal-900">
                    Your New Backup Recovery Code (Previous Code Invalidated)
                  </span>
                  <div className="font-mono text-lg sm:text-xl font-bold tracking-widest text-charcoal-900 break-all">
                    {rotatedRecoveryCode}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(rotatedRecoveryCode)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-border bg-surface hover:bg-canvas-subtle text-xs font-semibold text-charcoal-900 shadow-warm-xs"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-success" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-primary" />
                        <span>Copy New Code</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => switchTab("login")}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-semibold shadow-warm-md transition-all"
              >
                <LogIn className="h-4 w-4" />
                <span>Return to Sign In</span>
              </button>
            </div>
          )}
        </div>

        {/* Footer note */}
        <p className="text-center text-[11px] text-charcoal-500">
          Your account &amp; quiz responses are stored privately. Read our{" "}
          <Link href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary underline hover:text-primary-hover">
            Terms of Service &amp; Privacy Policy
          </Link>{" "}
          (v{DEFAULT_TC_VERSION}).
        </p>
      </div>
  );

  if (embedded) {
    return wrapperContent;
  }

  return (
    <main className="flex-1 flex flex-col items-center justify-center bg-canvas px-4 py-8 sm:py-12 min-h-screen">
      {wrapperContent}
    </main>
  );
}
