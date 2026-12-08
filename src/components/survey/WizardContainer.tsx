"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { SurveySchemaDefinition, PsychometricResult } from "@/types/survey";
import { validateStepAnswers } from "@/lib/schema";
import { calculatePsychometrics } from "@/lib/scoring";
import { QuestionRenderer } from "./QuestionRenderer";
import { ProgressBar } from "../ui/ProgressBar";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { CompletionScreen } from "./CompletionScreen";
import { TraitReportScreen } from "./TraitReportScreen";
import {
  UserProfile,
  isStayingSignedIn,
  loadStoredProfile,
  saveStoredProfile,
} from "@/lib/profile";
import { loadLatestResult, saveLatestResult } from "@/lib/latest-result";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Loader2,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

interface WizardContainerProps {
  campaignSlug: string;
  schema: SurveySchemaDefinition;
  initialProfile?: UserProfile | null;
  onComplete?: (answers: Record<string, unknown>, durationSec: number) => void;
}

interface SubmissionReceipt {
  referenceId: string;
  shareToken?: string;
  consentedAt: string;
  tcChecksum: string;
}

interface SubmitApiResponse {
  error?: string;
  code?: string;
  referenceId?: string;
  shareToken?: string;
  consentedAt?: string;
  tcChecksum?: string;
}

function profilesDiffer(a: UserProfile | null, b: UserProfile): boolean {
  if (!a) return true;
  return (
    a.profileToken !== b.profileToken ||
    a.firstName !== b.firstName ||
    a.middleName !== b.middleName ||
    a.lastName !== b.lastName ||
    a.fullName !== b.fullName ||
    a.email !== b.email ||
    a.birthDate !== b.birthDate ||
    a.gender !== b.gender ||
    a.notes !== b.notes ||
    a.tosAccepted !== b.tosAccepted ||
    a.tosVersion !== b.tosVersion
  );
}

export function WizardContainer({
  campaignSlug,
  schema,
  initialProfile = null,
  onComplete,
}: WizardContainerProps) {
  const steps = Array.isArray(schema?.steps) ? schema.steps : [];
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [startedAtMs, setStartedAtMs] = useState<number>(() => Date.now());
  const [stepEnterMs, setStepEnterMs] = useState<number>(() => Date.now());
  const [stepDurationsMs, setStepDurationsMs] = useState<Record<string, number>>({});
  const [isLoaded, setIsLoaded] = useState(false);

  // Submission States
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [requiresAuthRedirect, setRequiresAuthRedirect] = useState(false);
  const [submissionReceipt, setSubmissionReceipt] = useState<SubmissionReceipt | null>(null);
  const [psychometricResult, setPsychometricResult] = useState<PsychometricResult | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(initialProfile);
  const [isResetDialogOpen, setIsResetDialogOpen] = useState(false);

  const storageKey = `survey_draft_${campaignSlug}`;

  // Sync server-provided initialProfile into local storage and listen for updates
  useEffect(() => {
    const stored = loadStoredProfile();
    if (initialProfile) {
      if (profilesDiffer(stored, initialProfile)) {
        saveStoredProfile(initialProfile, isStayingSignedIn());
      }
      setProfile(initialProfile);
    } else {
      setProfile(stored);
    }

    const handleProfileUpdate = (e: Event) => {
      const custom = e as CustomEvent<UserProfile | null>;
      setProfile(custom.detail === null ? null : custom.detail || loadStoredProfile());
    };

    window.addEventListener("survey-profile-updated", handleProfileUpdate);
    return () => window.removeEventListener("survey-profile-updated", handleProfileUpdate);
  }, [initialProfile]);

  // Restore draft from sessionStorage (or open latest saved result if ?view=latest)
  useEffect(() => {
    let isCancelled = false;

    const hydrate = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get("view") === "latest") {
          const initialStoredProfile = loadStoredProfile();
          const latest = loadLatestResult(campaignSlug, initialStoredProfile?.profileToken);
          const hasEnrichedAnalysis =
            typeof latest?.result?.detailedAnalysis === "string" &&
            latest.result.detailedAnalysis.includes("\n\n");
          const matchesActiveToken =
            !latest?.profileToken ||
            (initialStoredProfile?.profileToken != null &&
              latest.profileToken === initialStoredProfile.profileToken);

          if (latest && hasEnrichedAnalysis && matchesActiveToken && Boolean(latest.shareToken)) {
            if (!isCancelled) {
              setPsychometricResult(latest.result);
              setSubmissionReceipt({
                referenceId: latest.referenceId,
                shareToken: latest.shareToken,
                consentedAt: latest.consentedAt,
                tcChecksum: latest.tcChecksum,
              });
              setIsLoaded(true);
            }
            return;
          }

          try {
            const storedProfile = loadStoredProfile();
            const res = await fetch("/api/profile/latest", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(
                storedProfile?.profileToken
                  ? { profileToken: storedProfile.profileToken }
                  : {}
              ),
            });
            if (res.ok) {
              const data = (await res.json()) as {
                results?: Record<
                  string,
                  {
                    result: PsychometricResult | null;
                    referenceId: string;
                    shareToken?: string;
                    consentedAt: string;
                    tcChecksum: string;
                  }
                >;
              };
              const remoteEntry = data?.results?.[campaignSlug];
              if (remoteEntry && remoteEntry.referenceId) {
                const activeProfile = loadStoredProfile() ?? storedProfile;
                saveLatestResult(campaignSlug, {
                  result: remoteEntry.result,
                  referenceId: remoteEntry.referenceId,
                  shareToken: remoteEntry.shareToken,
                  consentedAt: remoteEntry.consentedAt,
                  tcChecksum: remoteEntry.tcChecksum,
                  profileToken: activeProfile?.profileToken,
                });
                if (!isCancelled) {
                  setPsychometricResult(remoteEntry.result);
                  setSubmissionReceipt({
                    referenceId: remoteEntry.referenceId,
                    shareToken: remoteEntry.shareToken,
                    consentedAt: remoteEntry.consentedAt,
                    tcChecksum: remoteEntry.tcChecksum,
                  });
                  setIsLoaded(true);
                }
                return;
              }
            }
          } catch {
            // Fall back gracefully to cached result or draft below
          }

          const refreshedProfile = loadStoredProfile();
          const fallbackLatest = loadLatestResult(campaignSlug, refreshedProfile?.profileToken);
          if (
            fallbackLatest &&
            (!fallbackLatest.profileToken ||
              (refreshedProfile?.profileToken != null &&
                fallbackLatest.profileToken === refreshedProfile.profileToken))
          ) {
            if (!isCancelled) {
              setPsychometricResult(fallbackLatest.result);
              setSubmissionReceipt({
                referenceId: fallbackLatest.referenceId,
                shareToken: fallbackLatest.shareToken,
                consentedAt: fallbackLatest.consentedAt,
                tcChecksum: fallbackLatest.tcChecksum,
              });
              setIsLoaded(true);
            }
            return;
          }
        }

        const saved = sessionStorage.getItem(storageKey);
        if (saved && !isCancelled) {
          const parsed = JSON.parse(saved) as {
            answers?: Record<string, unknown>;
            stepIndex?: number;
            startedAtMs?: number;
            stepEnterMs?: number;
            stepDurationsMs?: Record<string, number>;
          };
          if (parsed && typeof parsed === "object") {
            setAnswers(parsed.answers && typeof parsed.answers === "object" ? parsed.answers : {});
            if (typeof parsed.stepIndex === "number" && parsed.stepIndex >= 0 && parsed.stepIndex < steps.length) {
              setCurrentStepIndex(parsed.stepIndex);
            } else {
              setCurrentStepIndex(0);
            }
            if (typeof parsed.startedAtMs === "number" && parsed.startedAtMs > 0) {
              setStartedAtMs(parsed.startedAtMs);
            }
            setStepEnterMs(
              typeof parsed.stepEnterMs === "number" && parsed.stepEnterMs > 0
                ? parsed.stepEnterMs
                : Date.now()
            );
            if (parsed.stepDurationsMs && typeof parsed.stepDurationsMs === "object") {
              setStepDurationsMs(parsed.stepDurationsMs);
            }
          }
        }
      } catch (e) {
        console.warn("Failed to load draft from sessionStorage:", e);
        if (!isCancelled) {
          setCurrentStepIndex(0);
          setAnswers({});
        }
      } finally {
        if (!isCancelled) {
          setIsLoaded(true);
        }
      }
    };

    void hydrate();
    return () => {
      isCancelled = true;
    };
  }, [campaignSlug, storageKey, steps.length]);

  // Persist answers and silent pacing telemetry to sessionStorage whenever updated
  useEffect(() => {
    if (!isLoaded || submissionReceipt) return;
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          answers,
          stepIndex: currentStepIndex,
          startedAtMs,
          stepEnterMs,
          stepDurationsMs,
        })
      );
    } catch (e) {
      console.warn("Failed to write draft to sessionStorage:", e);
    }
  }, [answers, currentStepIndex, startedAtMs, stepEnterMs, stepDurationsMs, isLoaded, storageKey, submissionReceipt]);

  const currentStep = steps[currentStepIndex];
  const isFirstStep = currentStepIndex === 0;
  const isLastStep = steps.length > 0 && currentStepIndex === steps.length - 1;

  const handleAnswerChange = useCallback((questionId: string, value: unknown) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
    setErrors((prev) => {
      if (prev[questionId]) {
        const next = { ...prev };
        delete next[questionId];
        return next;
      }
      return prev;
    });
  }, []);

  const submitSurvey = async (accumulatedDurationsMs?: Record<string, number>) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    setRequiresAuthRedirect(false);

    try {
      const now = Date.now();
      const completionSec = Math.max(1, Math.round((now - startedAtMs) / 1000));
      const calculatedPsychometrics = calculatePsychometrics(schema, answers);

      const durationsSource = accumulatedDurationsMs ?? stepDurationsMs;
      const stepDurations: Record<string, number> = {};
      for (const [stepId, ms] of Object.entries(durationsSource)) {
        if (typeof ms === "number" && Number.isFinite(ms) && ms >= 0) {
          stepDurations[stepId] = Math.min(86400, Math.round((ms / 1000) * 100) / 100);
        }
      }

      const payload = {
        campaignSlug,
        answers,
        completionSec,
        psychometrics: calculatedPsychometrics,
        telemetry: {
          startedAt: new Date(startedAtMs).toISOString(),
          stepDurations,
        },
      };

      const response = await fetch(`/api/surveys/${campaignSlug}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      let data: SubmitApiResponse = {};
      try {
        data = (await response.json()) as SubmitApiResponse;
      } catch {
        data = {};
      }

      if (!response.ok) {
        const isAuthOrConsentIssue =
          (response.status === 401 && data.code === "AUTH_REQUIRED") ||
          (response.status === 400 && data.code === "CONSENT_REQUIRED") ||
          response.status === 401 ||
          data.code === "AUTH_REQUIRED" ||
          data.code === "CONSENT_REQUIRED";

        if (isAuthOrConsentIssue) {
          setRequiresAuthRedirect(true);
        }

        setSubmitError(
          data.error ||
            "Could not save your answers. Please check your internet connection and try again."
        );
        return;
      }

      const referenceId = data.referenceId || "";
      const shareToken = data.shareToken;
      const consentedAt = data.consentedAt || new Date().toISOString();
      const tcChecksum = data.tcChecksum || "";

      // Success: Clear draft, cache latest result locally, and set receipt
      sessionStorage.removeItem(storageKey);
      const activeProfileToken = profile?.profileToken ?? loadStoredProfile()?.profileToken;
      saveLatestResult(campaignSlug, {
        result: calculatedPsychometrics,
        referenceId,
        shareToken,
        consentedAt,
        tcChecksum,
        profileToken: activeProfileToken,
      });
      setPsychometricResult(calculatedPsychometrics);
      setSubmissionReceipt({
        referenceId,
        shareToken,
        consentedAt,
        tcChecksum,
      });

      if (onComplete) {
        onComplete(answers, completionSec);
      }
    } catch (err: unknown) {
      console.error("Submission failed:", err);
      const message =
        err instanceof Error
          ? err.message
          : "Something went wrong while saving your answers.";
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleNext = async () => {
    if (!currentStep || isSubmitting) return;

    const validation = validateStepAnswers(currentStep, answers);
    if (!validation.isValid) {
      setErrors(validation.errors);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setErrors({});

    const now = Date.now();
    const elapsedMs = Math.max(0, now - stepEnterMs);
    const updatedDurationsMs = {
      ...stepDurationsMs,
      [currentStep.id]: (stepDurationsMs[currentStep.id] ?? 0) + elapsedMs,
    };
    setStepDurationsMs(updatedDurationsMs);
    setStepEnterMs(now);

    if (isLastStep) {
      await submitSurvey(updatedDurationsMs);
    } else {
      setSubmitError(null);
      setRequiresAuthRedirect(false);
      setCurrentStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrev = () => {
    if (isSubmitting) return;
    if (currentStep) {
      const now = Date.now();
      const elapsedMs = Math.max(0, now - stepEnterMs);
      setStepDurationsMs((prev) => ({
        ...prev,
        [currentStep.id]: (prev[currentStep.id] ?? 0) + elapsedMs,
      }));
      setStepEnterMs(now);
    }
    setErrors({});
    setSubmitError(null);
    setRequiresAuthRedirect(false);
    setCurrentStepIndex((prev) => Math.max(prev - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleResetDraft = () => {
    if (isSubmitting) return;
    setIsResetDialogOpen(true);
  };

  const confirmResetDraft = () => {
    const now = Date.now();
    sessionStorage.removeItem(storageKey);
    setAnswers({});
    setErrors({});
    setSubmitError(null);
    setRequiresAuthRedirect(false);
    setCurrentStepIndex(0);
    setStartedAtMs(now);
    setStepEnterMs(now);
    setStepDurationsMs({});
    setSubmissionReceipt(null);
    setPsychometricResult(null);
    setIsResetDialogOpen(false);
    if (typeof window !== "undefined" && window.location.search.includes("view=latest")) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  if (!isLoaded) {
    return (
      <div className="w-full max-w-2xl mx-auto p-12 text-center text-charcoal-500 font-mono text-sm animate-pulse">
        Loading quiz...
      </div>
    );
  }

  // Render Trait Report or Receipt when submission is completed
  if (submissionReceipt) {
    if (psychometricResult) {
      return (
        <>
          <TraitReportScreen
            result={psychometricResult}
            schema={schema}
            campaignSlug={campaignSlug}
            referenceId={submissionReceipt.referenceId}
            shareToken={submissionReceipt.shareToken}
            consentedAt={submissionReceipt.consentedAt}
            tcChecksum={submissionReceipt.tcChecksum}
            onRetake={handleResetDraft}
          />
          <ConfirmDialog
            isOpen={isResetDialogOpen}
            title="Start this quiz over?"
            description="Your current results view will be cleared so you can take the quiz fresh from question 1."
            confirmLabel="Yes, Start Over"
            cancelLabel="Keep My Results"
            onConfirm={confirmResetDraft}
            onCancel={() => setIsResetDialogOpen(false)}
          />
        </>
      );
    }

    return (
      <CompletionScreen
        referenceId={submissionReceipt.referenceId}
        consentedAt={submissionReceipt.consentedAt}
        tcChecksum={submissionReceipt.tcChecksum}
        campaignSlug={campaignSlug}
      />
    );
  }

  if (steps.length === 0) {
    return (
      <div className="w-full max-w-2xl mx-auto p-8 sm:p-12 text-center rounded-tactile border border-border bg-surface shadow-warm-md text-charcoal-700 space-y-4">
        <h3 className="text-lg font-semibold text-charcoal-900 font-sans">Quiz Not Ready Yet</h3>
        <p className="text-xs text-charcoal-700">This quiz does not have any questions yet.</p>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white text-xs font-medium"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto space-y-8">
      {/* Top Header & Progress Bar */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs uppercase tracking-wider font-semibold text-primary">
            {schema.title}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetDraft}
              disabled={isSubmitting}
              aria-label="Clear answers and start over"
              className="inline-flex items-center gap-1 text-xs text-charcoal-500 hover:text-charcoal-900 transition-colors disabled:opacity-50"
              title="Clear answers and start over"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Start Over</span>
            </button>
          </div>
        </div>

        <ProgressBar
          currentStep={currentStepIndex}
          totalSteps={steps.length}
          stepTitle={currentStep?.title}
        />
      </div>

      {/* Main Survey Step Container Card */}
      <div className="rounded-tactile border border-border bg-surface p-5 sm:p-10 shadow-warm-lg space-y-8 transition-all">
        {/* Step Header */}
        <div className="border-b border-border pb-6 space-y-1">
          <h2 className="text-xl sm:text-2xl font-semibold text-charcoal-900 font-sans tracking-tight">
            {currentStep?.title}
          </h2>
          {currentStep?.description && (
            <p className="text-sm text-charcoal-700 leading-relaxed">
              {currentStep.description}
            </p>
          )}
        </div>

        {/* Question Nodes List */}
        <div className="space-y-8">
          {currentStep?.questions.map((question) => (
            <QuestionRenderer
              key={question.id}
              question={question}
              value={answers[question.id]}
              onChange={(val) => handleAnswerChange(question.id, val)}
              error={errors[question.id]}
            />
          ))}
        </div>

        {/* Submission / Auth Error Banner */}
        {submitError && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg bg-terracotta-soft text-terracotta text-xs sm:text-sm font-medium border border-terracotta/25"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
            {requiresAuthRedirect && (
              <Link
                href={`/login?next=/s/${campaignSlug}`}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-terracotta text-white text-xs font-semibold hover:opacity-90 transition-opacity shrink-0"
              >
                <span>Sign In &amp; Accept Terms</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        )}

        {/* Action Controls & Navigation */}
        <div className="border-t border-border pt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handlePrev}
            disabled={isFirstStep || isSubmitting}
            aria-label="Go to previous step"
            className={`inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-lg border text-sm font-medium transition-all ${
              isFirstStep
                ? "opacity-0 pointer-events-none"
                : "border-border bg-surface text-charcoal-900 hover:bg-canvas-subtle shadow-warm-sm disabled:opacity-50"
            }`}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={handleNext}
              disabled={isSubmitting}
              aria-label={
                isLastStep ? "Finish and see my results" : "Go to next step"
              }
              className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 rounded-lg bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-sm font-medium shadow-warm-md hover:shadow-warm-lg transition-all disabled:opacity-70 disabled:cursor-wait"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Decoding WhatKind...</span>
                </>
              ) : (
                <>
                  <span>{isLastStep ? "Reveal WhatKind I Am" : "Next"}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Signed-in Account Footer Line */}
      <div className="text-center text-xs text-charcoal-500 flex items-center justify-center gap-2 px-2">
        <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
        <span>
          Signed in as{" "}
          <strong className="font-semibold text-charcoal-700">
            {profile?.fullName || "Respondent"}
          </strong>{" "}
          • Answers are saved directly to your account
        </span>
      </div>

      {/* Tactile Start-Over Confirmation Modal */}
      <ConfirmDialog
        isOpen={isResetDialogOpen}
        title="Start this quiz over?"
        description="All the answers you picked so far will be cleared and you will return to question 1."
        confirmLabel="Yes, Start Over"
        cancelLabel="Keep My Answers"
        onConfirm={confirmResetDraft}
        onCancel={() => setIsResetDialogOpen(false)}
      />
    </div>
  );
}
