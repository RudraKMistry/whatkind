"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import type { PersonDossierPayload } from "@/types/dossier";
import {
  DossierViewContent,
  type DossierSectionKey,
} from "@/components/admin/DossierViewContent";
import { ApertureReveal, ApertureIrisMark } from "@/components/admin/ApertureReveal";
import {
  X,
  ExternalLink,
  Download,
  FileJson,
  Printer,
  AlertTriangle,
  Layers,
} from "lucide-react";

interface DossierDrawerProps {
  profileId: string | null;
  onClose: () => void;
  initialSection?: DossierSectionKey;
  onDossierUpdated?: (updated: PersonDossierPayload) => void;
}

export function DossierDrawer({
  profileId,
  onClose,
  initialSection = "summary",
  onDossierUpdated,
}: DossierDrawerProps) {
  const [dossier, setDossier] = useState<PersonDossierPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<DossierSectionKey>(initialSection);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection, profileId]);

  const fetchDossier = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/profiles/${id}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not load person dossier.");
        setDossier(null);
      } else {
        setDossier(data);
      }
    } catch {
      setError("Network error while loading dossier.");
      setDossier(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!profileId) {
      setDossier(null);
      setError(null);
      return;
    }
    fetchDossier(profileId);
  }, [profileId, fetchDossier]);

  useEffect(() => {
    if (!profileId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [profileId, onClose]);

  if (!profileId) return null;

  const handleUpdated = (updated: PersonDossierPayload) => {
    setDossier(updated);
    if (onDossierUpdated) onDossierUpdated(updated);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#201E1B]/45"
      role="dialog"
      aria-modal="true"
      aria-label="Person Intelligence Dossier Drawer"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-[#F5F1E8] border-l border-[#D8D0C1] h-full flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Drawer Header */}
        <div className="atelier-shelf border-b px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0 atelier-no-print">
          <div className="min-w-0">
            <span className="atelier-mono text-[10px] uppercase tracking-[0.14em] text-[#8C4A32] font-semibold block">
              Person Dossier Cockpit
            </span>
            <h2 className="atelier-display text-lg sm:text-xl font-semibold text-[#201E1B] truncate">
              {dossier ? dossier.profile.fullName : "Loading Dossier…"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={`/api/admin/profiles/${profileId}/export?format=csv`}
              download
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] text-xs font-medium text-[#201E1B]"
              title="Export person dossier as CSV"
            >
              <Download className="h-3.5 w-3.5 text-[#8C4A32]" />
              <span className="atelier-mono text-[11px]">CSV</span>
            </a>

            <a
              href={`/api/admin/profiles/${profileId}/export?format=json`}
              download
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] text-xs font-medium text-[#201E1B]"
              title="Export person dossier as JSON"
            >
              <FileJson className="h-3.5 w-3.5 text-[#595247]" />
              <span className="atelier-mono text-[11px]">JSON</span>
            </a>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] text-xs font-medium text-[#201E1B]"
              title="Print dossier"
            >
              <Printer className="h-3.5 w-3.5 text-[#595247]" />
              <span className="hidden sm:inline atelier-mono text-[11px]">Print</span>
            </button>

            <Link
              href={`/admin/profiles/${profileId}?view=all`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#8C4A32]/40 bg-[#FAF7F2] hover:bg-[#8C4A32] hover:text-[#FAF7F2] text-xs font-medium text-[#8C4A32] transition-colors"
              title="Open full All Info view"
            >
              <Layers className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">All Info</span>
            </Link>

            <Link
              href={`/admin/profiles/${profileId}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#201E1B] hover:bg-[#3A3631] text-[#FAF7F2] text-xs font-medium transition-colors"
            >
              <span>Deep-Dive</span>
              <ExternalLink className="h-3 w-3" />
            </Link>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close dossier drawer"
              className="p-1.5 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] text-[#595247] hover:text-[#201E1B]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-8">
          {loading && (
            <ApertureReveal className="py-20 flex flex-col items-center justify-center gap-4 text-center">
              <ApertureIrisMark size={48} label="Loading Dossier" />
              <p className="atelier-mono text-xs text-[#595247]">
                Synthesizing behavioral signals &amp; forensics…
              </p>
            </ApertureReveal>
          )}

          {!loading && error && (
            <ApertureReveal className="atelier-card p-6 space-y-3 border-[#B33F32]/40">
              <div className="flex items-center gap-2 text-[#B33F32] font-semibold text-sm">
                <AlertTriangle className="h-4 w-4" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => fetchDossier(profileId)}
                className="px-3 py-1.5 rounded bg-[#8C4A32] text-[#FAF7F2] text-xs font-medium"
              >
                Retry
              </button>
            </ApertureReveal>
          )}

          {!loading && !error && dossier && (
            <DossierViewContent
              dossier={dossier}
              activeSection={activeSection}
              onSectionChange={setActiveSection}
              onDossierUpdated={handleUpdated}
              compact
            />
          )}
        </div>
      </div>
    </div>
  );
}
