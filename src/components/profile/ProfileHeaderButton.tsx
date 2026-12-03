"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { User, CheckCircle2, LogOut, Loader2 } from "lucide-react";
import {
  UserProfile,
  isProfileComplete,
  isStayingSignedIn,
  loadStoredProfile,
  saveStoredProfile,
  clearStoredProfile,
} from "@/lib/profile";
import { ProfileModal } from "./ProfileModal";

interface ProfileHeaderButtonProps {
  initialProfile?: UserProfile | null;
}

export function ProfileHeaderButton({ initialProfile }: ProfileHeaderButtonProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(initialProfile ?? null);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    if (initialProfile) {
      saveStoredProfile(initialProfile, isStayingSignedIn());
      setProfile(initialProfile);
    } else {
      setProfile(loadStoredProfile());
    }

    const handleUpdate = (e: Event) => {
      const custom = e as CustomEvent<UserProfile | null>;
      setProfile(custom.detail === null ? null : custom.detail || loadStoredProfile());
    };

    window.addEventListener("survey-profile-updated", handleUpdate);
    return () => window.removeEventListener("survey-profile-updated", handleUpdate);
  }, [initialProfile]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Proceed with local cleanup even if network fails
    } finally {
      clearStoredProfile();
      setIsLoggingOut(false);
      router.push("/");
      router.refresh();
    }
  };

  const ready = isProfileComplete(profile);
  const displayName =
    profile?.fullName ||
    [profile?.firstName, profile?.middleName, profile?.lastName].filter(Boolean).join(" ").trim();

  return (
    <div className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={ready ? `Open profile settings for ${displayName}` : "Open account profile setup"}
        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-all shadow-warm-xs max-w-full ${
          ready
            ? "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
            : "border-amber-400 bg-amber-50 text-amber-900 hover:bg-amber-100"
        }`}
      >
        {ready ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
        ) : (
          <User className="h-3.5 w-3.5 text-primary shrink-0" />
        )}
        <span className="truncate">
          {ready ? `Profile: ${displayName}` : "Set Up Your Profile"}
        </span>
      </button>

      {ready && (
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          aria-label="Log out of your account"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-surface hover:bg-terracotta-soft hover:border-terracotta/30 text-xs font-medium text-charcoal-700 hover:text-terracotta transition-all shadow-warm-xs disabled:opacity-60"
          title="Log out of your account on this device"
        >
          {isLoggingOut ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <LogOut className="h-3 w-3" />
          )}
          <span>{isLoggingOut ? "Logging Out..." : "Log Out"}</span>
        </button>
      )}

      <ProfileModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSaved={(saved) => setProfile(saved)}
        initialProfile={profile}
      />
    </div>
  );
}
