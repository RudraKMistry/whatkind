"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { PersonDossierPayload } from "@/types/dossier";
import {
  DossierViewContent,
  type DossierSectionKey,
} from "@/components/admin/DossierViewContent";
import { ApertureReveal } from "@/components/admin/ApertureReveal";
import { ArrowLeft, Download, FileJson, Printer } from "lucide-react";

interface ProfileDossierClientProps {
  initialDossier: PersonDossierPayload;
  initialSection: DossierSectionKey;
}

export function ProfileDossierClient({
  initialDossier,
  initialSection,
}: ProfileDossierClientProps) {
  const router = useRouter();
  const [dossier, setDossier] = useState<PersonDossierPayload>(initialDossier);
  const [activeSection, setActiveSection] = useState<DossierSectionKey>(initialSection);

  useEffect(() => {
    setDossier(initialDossier);
  }, [initialDossier]);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  const handleSectionChange = (next: DossierSectionKey) => {
    setActiveSection(next);
    const params = new URLSearchParams();
    if (next === "all") {
      params.set("view", "all");
    } else if (next !== "summary") {
      params.set("section", next);
    }
    const qs = params.toString();
    router.replace(
      qs ? `/admin/profiles/${dossier.profile.id}?${qs}` : `/admin/profiles/${dossier.profile.id}`,
      { scroll: false }
    );
  };

  return (
    <div className="space-y-8">
      {/* Top Deep-Dive Masthead */}
      <ApertureReveal className="border-b border-[#D8D0C1] pb-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/admin/profiles"
            className="atelier-no-print inline-flex items-center gap-1.5 text-xs text-[#595247] hover:text-[#201E1B] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to People &amp; Dossiers</span>
          </Link>
          <div>
            <span className="atelier-mono text-[10px] uppercase tracking-[0.14em] text-[#8C4A32] font-semibold block">
              Full-Spectrum Person Dossier
            </span>
            <h1 className="atelier-display text-2xl sm:text-3xl font-semibold text-[#201E1B]">
              {dossier.profile.fullName}
            </h1>
            <p className="atelier-mono text-xs text-[#595247] mt-0.5">
              {dossier.profile.email} · Profile ID {dossier.profile.id}
            </p>
          </div>
        </div>

        <div className="atelier-no-print flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={`/api/admin/profiles/${dossier.profile.id}/export?format=csv`}
            download
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] text-xs font-medium text-[#201E1B]"
          >
            <Download className="h-3.5 w-3.5 text-[#8C4A32]" />
            <span>Export CSV</span>
          </a>
          <a
            href={`/api/admin/profiles/${dossier.profile.id}/export?format=json`}
            download
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] text-xs font-medium text-[#201E1B]"
          >
            <FileJson className="h-3.5 w-3.5 text-[#595247]" />
            <span>Export JSON</span>
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#201E1B] hover:bg-[#3A3631] text-[#FAF7F2] text-xs font-medium"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Dossier</span>
          </button>
        </div>
      </ApertureReveal>

      <DossierViewContent
        dossier={dossier}
        activeSection={activeSection}
        onSectionChange={handleSectionChange}
        onDossierUpdated={setDossier}
      />
    </div>
  );
}
