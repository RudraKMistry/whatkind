"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Eye,
  EyeOff,
} from "lucide-react";
import { ApertureIrisMark, ApertureReveal } from "@/components/admin/ApertureReveal";

export default function AdminLoginPage() {
  const router = useRouter();
  const [secret, setSecret] = useState("");
  const [showSecret, setShowSecret] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!secret.trim() || isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Wrong passcode. Please try again.");
      }

      router.push("/admin");
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Could not sign in. Please try again.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F1E8] text-[#201E1B] flex flex-col justify-center items-center px-4 py-16">
      <ApertureReveal className="w-full max-w-md space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#595247] hover:text-[#201E1B] transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Public Portal
        </Link>

        <div className="atelier-card p-8 sm:p-10 space-y-7">
          <div className="space-y-3 text-center">
            <div className="mx-auto flex items-center justify-center">
              <ApertureIrisMark size={52} label="Admin Atelier 6-Blade Iris" />
            </div>
            <div className="atelier-mono text-[10px] uppercase tracking-[0.18em] text-[#595247]">
              Restricted Dossier Access
            </div>
            <h1 className="atelier-display text-2xl sm:text-3xl font-semibold text-[#201E1B]">
              Admin Sign In
            </h1>
            <p className="text-xs text-[#595247] leading-relaxed max-w-xs mx-auto">
              Enter your administrative passcode to inspect psychometric dossiers, manage quizzes, and export ledgers.
            </p>
          </div>

          <hr className="atelier-divider" />

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="admin-passcode"
                className="block atelier-mono text-[11px] uppercase tracking-[0.14em] text-[#595247] font-semibold"
              >
                Admin Passcode
              </label>
              <div className="relative">
                <input
                  id="admin-passcode"
                  type={showSecret ? "text" : "password"}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  placeholder="Enter admin passcode..."
                  autoComplete="current-password"
                  required
                  className="w-full pl-3.5 pr-10 py-2.5 rounded border border-[#D8D0C1] bg-[#F5F1E8] text-[#201E1B] placeholder:text-[#595247]/65 text-sm focus:outline-none focus:border-[#8C4A32] atelier-mono transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret((prev) => !prev)}
                  aria-label={showSecret ? "Hide passcode" : "Show passcode"}
                  title={showSecret ? "Hide passcode" : "Show passcode"}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-[#595247] hover:text-[#201E1B] transition-colors"
                >
                  {showSecret ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 p-3 rounded atelier-badge-alert text-xs font-medium"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading || !secret.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-[#8C4A32] hover:bg-[#753C27] text-[#FAF7F2] text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying Passcode...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Sign In to Atelier
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </ApertureReveal>
    </div>
  );
}
