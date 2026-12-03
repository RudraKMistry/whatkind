import React from "react";
import { redirect } from "next/navigation";
import { Prisma, ProfileStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { isAuthenticatedAdmin } from "@/lib/auth";
import {
  ProfilesListClient,
  type SerializedProfileRow,
} from "@/components/admin/ProfilesListClient";
import { ApertureReveal } from "@/components/admin/ApertureReveal";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

function computeAgeYears(birthDate: string): number | null {
  const d = new Date(birthDate);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const mDiff = now.getUTCMonth() - d.getUTCMonth();
  if (mDiff < 0 || (mDiff === 0 && now.getUTCDate() < d.getUTCDate())) {
    age -= 1;
  }
  return age >= 0 && age <= 130 ? age : null;
}

function parseTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function extractLatestArchetype(answersJson: string | undefined): string | null {
  if (!answersJson) return null;
  try {
    const parsed = JSON.parse(answersJson);
    return parsed?._psychometrics?.archetypeTitle || null;
  } catch {
    return null;
  }
}

interface AdminProfilesPageProps {
  searchParams?: {
    page?: string | string[];
    q?: string | string[];
    status?: string | string[];
    gender?: string | string[];
  };
}

export default async function AdminProfilesPage({ searchParams }: AdminProfilesPageProps) {
  if (!isAuthenticatedAdmin()) {
    redirect("/admin/login");
  }

  const rawPage = Array.isArray(searchParams?.page) ? searchParams?.page[0] : searchParams?.page;
  const rawQuery = Array.isArray(searchParams?.q) ? searchParams?.q[0] : searchParams?.q;
  const rawStatus = Array.isArray(searchParams?.status)
    ? searchParams?.status[0]
    : searchParams?.status;
  const rawGender = Array.isArray(searchParams?.gender)
    ? searchParams?.gender[0]
    : searchParams?.gender;

  const parsedPage = Number.parseInt(rawPage || "1", 10);
  const currentPage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const query = (rawQuery || "").trim();
  const statusParam = (rawStatus || "ALL").trim().toUpperCase();
  const genderParam = (rawGender || "ALL").trim();

  const validStatus =
    statusParam === "ACTIVE" || statusParam === "FLAGGED" || statusParam === "SUSPENDED"
      ? (statusParam as ProfileStatus)
      : null;

  const where: Prisma.RespondentProfileWhereInput = {
    ...(validStatus ? { status: validStatus } : {}),
    ...(genderParam && genderParam !== "ALL" ? { gender: genderParam } : {}),
    ...(query
      ? {
          OR: [
            { id: { contains: query, mode: "insensitive" } },
            { firstName: { contains: query, mode: "insensitive" } },
            { middleName: { contains: query, mode: "insensitive" } },
            { lastName: { contains: query, mode: "insensitive" } },
            { fullName: { contains: query, mode: "insensitive" } },
            { email: { contains: query, mode: "insensitive" } },
            { birthDate: { contains: query, mode: "insensitive" } },
            { gender: { contains: query, mode: "insensitive" } },
            { notes: { contains: query, mode: "insensitive" } },
            { adminTags: { contains: query, mode: "insensitive" } },
            {
              responses: {
                some: {
                  OR: [
                    { answerLogsJson: { contains: query, mode: "insensitive" } },
                    { answersJson: { contains: query, mode: "insensitive" } },
                  ],
                },
              },
            },
          ],
        }
      : {}),
  };

  const [totalCount, distinctGenders] = await Promise.all([
    db.respondentProfile.count({ where }),
    db.respondentProfile.findMany({
      distinct: ["gender"],
      select: { gender: true },
      orderBy: { gender: "asc" },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const profiles = await db.respondentProfile.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    skip: (safePage - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      firstName: true,
      middleName: true,
      lastName: true,
      fullName: true,
      email: true,
      birthDate: true,
      gender: true,
      status: true,
      isVerified: true,
      adminTags: true,
      loginCount: true,
      lastCountry: true,
      lastLoginAt: true,
      tosVersion: true,
      createdAt: true,
      updatedAt: true,
      responses: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          answersJson: true,
          campaign: { select: { slug: true } },
        },
      },
    },
  });

  const serialized: SerializedProfileRow[] = profiles.map((p) => {
    const completedSlugs = Array.from(new Set(p.responses.map((r) => r.campaign.slug)));
    return {
      id: p.id,
      firstName: p.firstName,
      middleName: p.middleName,
      lastName: p.lastName,
      fullName: p.fullName,
      email: p.email,
      birthDate: p.birthDate,
      ageYears: computeAgeYears(p.birthDate),
      gender: p.gender,
      status: p.status,
      isVerified: p.isVerified,
      adminTags: parseTags(p.adminTags),
      loginCount: p.loginCount,
      lastCountry: p.lastCountry,
      lastLoginAt: p.lastLoginAt ? p.lastLoginAt.toISOString() : null,
      tosVersion: p.tosVersion,
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
      completedSlugs,
      totalAttempts: p.responses.length,
      latestArchetype: extractLatestArchetype(p.responses[0]?.answersJson),
    };
  });

  const genderOptions = distinctGenders.map((g) => g.gender).filter(Boolean);

  return (
    <div className="space-y-6">
      <ApertureReveal className="border-b border-[#D8D0C1] pb-5">
        <span className="atelier-mono text-[10px] uppercase tracking-[0.14em] text-[#8C4A32] font-semibold block mb-1">
          Person Intelligence Directory
        </span>
        <h1 className="atelier-display text-2xl sm:text-3xl font-semibold text-[#201E1B]">
          Respondent Profiles &amp; Dossiers
        </h1>
        <p className="text-xs sm:text-sm text-[#595247] mt-1">
          Search across demographics, tags, archetypes, and all 48 hidden behavioral signals. Click any person to open the split-view Dossier Cockpit.
        </p>
      </ApertureReveal>

      <ProfilesListClient
        profiles={serialized}
        genderOptions={genderOptions}
        page={safePage}
        totalPages={totalPages}
        totalCount={totalCount}
        initialQuery={query}
        initialStatus={validStatus || "ALL"}
        initialGender={genderParam || "ALL"}
      />
    </div>
  );
}
