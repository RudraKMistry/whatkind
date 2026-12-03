"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ProfileStatusType } from "@/types/dossier";
import { ApertureReveal } from "@/components/admin/ApertureReveal";
import { DossierDrawer } from "@/components/admin/DossierDrawer";
import {
  Search,
  User,
  ChevronLeft,
  ChevronRight,
  Eye,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  Tag,
} from "lucide-react";

export interface SerializedProfileRow {
  id: string;
  firstName: string;
  middleName: string;
  lastName: string;
  fullName: string;
  email: string;
  birthDate: string;
  ageYears: number | null;
  gender: string;
  status: ProfileStatusType;
  isVerified: boolean;
  adminTags: string[];
  loginCount: number;
  lastCountry: string | null;
  lastLoginAt: string | null;
  tosVersion: string;
  createdAt: string;
  updatedAt: string;
  completedSlugs: string[];
  totalAttempts: number;
  latestArchetype: string | null;
}

const CANONICAL_QUIZ_PILLS = [
  { slug: "mbti-16-personality", short: "16", label: "MBTI 16" },
  { slug: "cognitive-iq", short: "IQ", label: "Cognitive IQ" },
  { slug: "moral-alignment", short: "MA", label: "Moral" },
  { slug: "dark-triad", short: "DT", label: "Dark Triad" },
  { slug: "harry-potter", short: "HP", label: "HP Match" },
];

function StatusPill({ status }: { status: ProfileStatusType }) {
  if (status === "SUSPENDED") {
    return (
      <span className="atelier-badge-alert inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] atelier-mono font-medium">
        <XCircle className="h-3 w-3" />
        SUSPENDED
      </span>
    );
  }
  if (status === "FLAGGED") {
    return (
      <span className="atelier-badge-warn inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] atelier-mono font-medium">
        <AlertTriangle className="h-3 w-3" />
        FLAGGED
      </span>
    );
  }
  return (
    <span className="atelier-badge-ok inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] atelier-mono font-medium">
      <CheckCircle2 className="h-3 w-3" />
      ACTIVE
    </span>
  );
}

export function ProfilesListClient({
  profiles,
  genderOptions,
  page,
  totalPages,
  totalCount,
  initialQuery = "",
  initialStatus = "ALL",
  initialGender = "ALL",
}: {
  profiles: SerializedProfileRow[];
  genderOptions: string[];
  page: number;
  totalPages: number;
  totalCount: number;
  initialQuery?: string;
  initialStatus?: string;
  initialGender?: string;
}) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [genderFilter, setGenderFilter] = useState(initialGender);
  const [drawerProfileId, setDrawerProfileId] = useState<string | null>(null);

  useEffect(() => {
    setSearchQuery(initialQuery);
    setStatusFilter(initialStatus);
    setGenderFilter(initialGender);
  }, [initialQuery, initialStatus, initialGender]);

  const navigateWithParams = (
    nextPage: number,
    nextQuery: string,
    nextStatus: string,
    nextGender: string
  ) => {
    const params = new URLSearchParams();
    if (nextPage > 1) params.set("page", String(nextPage));
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (nextStatus && nextStatus !== "ALL") params.set("status", nextStatus);
    if (nextGender && nextGender !== "ALL") params.set("gender", nextGender);
    const qs = params.toString();
    router.push(qs ? `/admin/profiles?${qs}` : "/admin/profiles");
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateWithParams(1, searchQuery, statusFilter, genderFilter);
  };

  return (
    <div className="space-y-6">
      {/* Search & Filters */}
      <ApertureReveal className="atelier-card p-4 sm:p-5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-wrap items-center gap-2.5 flex-1"
        >
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, ID, DOB, gender, tags, signals, archetypes..."
              aria-label="Deep search respondent profiles"
              className="w-full px-3.5 py-2 pl-9 rounded border border-[#D8D0C1] bg-[#F5F1E8] text-[#201E1B] placeholder:text-[#595247] text-xs"
            />
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#595247]" />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value;
              setStatusFilter(next);
              navigateWithParams(1, searchQuery, next, genderFilter);
            }}
            aria-label="Filter by profile status"
            className="px-3 py-2 rounded border border-[#D8D0C1] bg-[#F5F1E8] text-xs text-[#201E1B]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="FLAGGED">FLAGGED</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>

          <select
            value={genderFilter}
            onChange={(e) => {
              const next = e.target.value;
              setGenderFilter(next);
              navigateWithParams(1, searchQuery, statusFilter, next);
            }}
            aria-label="Filter by gender"
            className="px-3 py-2 rounded border border-[#D8D0C1] bg-[#F5F1E8] text-xs text-[#201E1B]"
          >
            <option value="ALL">All Genders</option>
            {genderOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="px-4 py-2 rounded bg-[#8C4A32] hover:bg-[#753C27] text-[#FAF7F2] text-xs font-medium transition-colors"
          >
            Search
          </button>

          {(initialQuery || initialStatus !== "ALL" || initialGender !== "ALL") && (
            <button
              type="button"
              onClick={() => navigateWithParams(1, "", "ALL", "ALL")}
              className="px-3 py-2 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] text-xs text-[#595247]"
            >
              Reset
            </button>
          )}
        </form>

        <div className="atelier-mono text-xs text-[#595247] shrink-0">
          {totalCount} {totalCount === 1 ? "person" : "people"} matched
        </div>
      </ApertureReveal>

      {/* Profiles Table */}
      <ApertureReveal delayMs={60} className="atelier-card overflow-hidden">
        {profiles.length === 0 ? (
          <div className="p-10 text-center text-xs text-[#595247] atelier-mono">
            No respondent profiles match the current filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#595247]">
              <thead className="bg-[#F5F1E8] border-b border-[#D8D0C1] atelier-mono uppercase text-[10px] text-[#595247]">
                <tr>
                  <th className="px-5 py-3 font-semibold">Person</th>
                  <th className="px-5 py-3 font-semibold">Age / Gender</th>
                  <th className="px-5 py-3 font-semibold">Status &amp; Tags</th>
                  <th className="px-5 py-3 font-semibold">5-Quiz Matrix</th>
                  <th className="px-5 py-3 font-semibold">Telemetry</th>
                  <th className="px-5 py-3 font-semibold text-right">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D8D0C1]">
                {profiles.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setDrawerProfileId(p.id)}
                    className="hover:bg-[#EBE4D6]/45 cursor-pointer transition-colors"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-[#EBE4D6] border border-[#D8D0C1] flex items-center justify-center text-[#8C4A32] shrink-0">
                          <User className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-[#201E1B] flex items-center gap-1.5">
                            <span className="truncate">{p.fullName}</span>
                            {p.isVerified && (
                              <ShieldCheck
                                className="h-3.5 w-3.5 text-[#3D5A45] shrink-0"
                                aria-label="Analyst Verified"
                              />
                            )}
                          </div>
                          <div className="atelier-mono text-[11px] text-[#595247] truncate">
                            {p.email}
                          </div>
                          {p.latestArchetype && (
                            <div className="text-[11px] text-[#8C4A32] truncate mt-0.5">
                              {p.latestArchetype}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap">
                      <div className="font-medium text-[#201E1B]">
                        {p.ageYears !== null ? `${p.ageYears} yrs` : "—"} · {p.gender}
                      </div>
                      <div className="atelier-mono text-[10px] text-[#595247]">
                        DOB {p.birthDate}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusPill status={p.status} />
                        {p.adminTags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#EBE4D6] text-[10px] atelier-mono text-[#201E1B]"
                          >
                            <Tag className="h-2.5 w-2.5 text-[#8C4A32]" />
                            {tag}
                          </span>
                        ))}
                        {p.adminTags.length > 2 && (
                          <span className="atelier-mono text-[10px] text-[#595247]">
                            +{p.adminTags.length - 2}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1">
                        {CANONICAL_QUIZ_PILLS.map((q) => {
                          const done = p.completedSlugs.includes(q.slug);
                          return (
                            <span
                              key={q.slug}
                              title={`${q.label}: ${done ? "Completed" : "Pending"}`}
                              className={`atelier-mono text-[10px] px-1.5 py-0.5 rounded border ${
                                done
                                  ? "bg-[#3D5A45]/12 text-[#3D5A45] border-[#3D5A45]/30 font-semibold"
                                  : "bg-[#F5F1E8] text-[#595247]/60 border-[#D8D0C1]"
                              }`}
                            >
                              {q.short}
                            </span>
                          );
                        })}
                      </div>
                      <div className="atelier-mono text-[10px] text-[#595247] mt-1">
                        {p.totalAttempts} total {p.totalAttempts === 1 ? "attempt" : "attempts"}
                      </div>
                    </td>

                    <td className="px-5 py-4 whitespace-nowrap atelier-mono text-[11px]">
                      <div className="text-[#201E1B]">
                        {p.loginCount} {p.loginCount === 1 ? "login" : "logins"}
                        {p.lastCountry ? ` · ${p.lastCountry}` : ""}
                      </div>
                      <div className="text-[10px] text-[#595247]">
                        TOS v{p.tosVersion}
                      </div>
                    </td>

                    <td className="px-5 py-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDrawerProfileId(p.id);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#8C4A32] hover:text-[#FAF7F2] text-[#201E1B] text-[11px] font-medium transition-colors"
                        >
                          <Eye className="h-3 w-3" />
                          Cockpit
                        </button>
                        <Link
                          href={`/admin/profiles/${p.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#201E1B] hover:bg-[#3A3631] text-[#FAF7F2] text-[11px] font-medium transition-colors"
                          title="Open Full Deep-Dive Page"
                        >
                          <span>Full</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ApertureReveal>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-[#595247]">
          <span className="atelier-mono">
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() =>
                navigateWithParams(page - 1, searchQuery, statusFilter, genderFilter)
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() =>
                navigateWithParams(page + 1, searchQuery, statusFilter, genderFilter)
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#D8D0C1] bg-[#FAF7F2] hover:bg-[#EBE4D6] disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <DossierDrawer
        profileId={drawerProfileId}
        onClose={() => setDrawerProfileId(null)}
        onDossierUpdated={() => router.refresh()}
      />
    </div>
  );
}
