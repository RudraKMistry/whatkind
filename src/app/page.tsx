import { getActiveCampaignSummaries } from "@/lib/campaigns-cache";
import { db } from "@/lib/db";
import { getAuthenticatedRespondent, serializeClientProfile } from "@/lib/respondent-auth";
import { DEFAULT_TC_VERSION } from "@/lib/terms";
import { AuthPortalGate } from "@/components/auth/AuthPortalGate";
import { PreLoginShowcase } from "@/components/showcase/PreLoginShowcase";
import { ProfileHeaderButton } from "@/components/profile/ProfileHeaderButton";
import {
  CampaignTabsGrid,
  type QuizTabKey,
} from "@/components/survey/CampaignTabsGrid";
import { DashboardTourTrigger } from "@/components/survey/DashboardTour";
import { UpdateLogButton } from "@/components/ui/UpdateLogButton";
import Link from "next/link";
import { ShieldCheck, Brain, Award, UserCheck } from "lucide-react";

export const dynamic = "force-dynamic";

interface HomePageProps {
  searchParams?: { tab?: string };
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const authUser = await getAuthenticatedRespondent();

  if (!authUser) {
    return <PreLoginShowcase />;
  }

  if (!authUser.tosAccepted || authUser.tosVersion !== DEFAULT_TC_VERSION) {
    return (
      <AuthPortalGate
        needsTermsOnly={true}
        existingProfile={serializeClientProfile(authUser)}
      />
    );
  }

  const clientProfile = serializeClientProfile(authUser);

  // Query cached active campaign summaries & whether this account has completed any quiz yet
  const [activeCampaigns, completedResponseCount] = await Promise.all([
    getActiveCampaignSummaries(),
    db.response.count({ where: { profileId: authUser.id } }),
  ]);
  const isNewUser = completedResponseCount === 0;

  const rawTab = searchParams?.tab;
  const initialTab: QuizTabKey =
    rawTab === "fun" || rawTab === "all" ? rawTab : "self-discovery";

  return (
    <main className="flex-1 flex flex-col justify-center items-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-5xl space-y-12">
        {/* Top Profile & Portal Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-border bg-surface text-xs font-semibold text-charcoal-700 shadow-warm-sm">
            <span className="h-2 w-2 rounded-full bg-success animate-pulse" />
            <span>Not your average quiz — discover WhatKind of mind you&apos;re working with</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/creator"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-border bg-surface hover:bg-canvas-subtle hover:border-primary/40 text-xs font-semibold text-charcoal-800 shadow-warm-sm transition-colors"
            >
              <UserCheck className="h-3.5 w-3.5 text-primary" />
              <span>Creator</span>
            </Link>
            <UpdateLogButton compact />
            <DashboardTourTrigger />
            <ProfileHeaderButton initialProfile={clientProfile} />
          </div>
        </div>

        {/* Editorial Hero Header */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-charcoal-900 font-sans leading-tight">
            Find Out Exactly WhatKind of Thinker, Feelers &amp; Wildcard You Are
          </h1>

          <p className="text-base sm:text-lg text-charcoal-700 leading-relaxed font-sans">
            Short, sharp quizzes about how you think, feel, and make calls under pressure—built to decode
            exactly WhatKind of blueprint drives your choices, with instant badges and clear charts.
          </p>
        </div>

        {/* Tabbed Quiz Grid (Self-Discovery vs Fun & Fandom vs All) */}
        <CampaignTabsGrid
          campaigns={activeCampaigns}
          initialTab={initialTab}
          profileToken={clientProfile.profileToken}
          tourAutoStart={isNewUser}
        />

        {/* Value Proposition Badges */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4">
          <div className="rounded-tactile border border-border bg-surface p-5 shadow-warm-sm space-y-2">
            <div className="flex items-center gap-2 text-primary font-semibold text-sm">
              <Brain className="h-4 w-4" />
              <span>WhatKind of Questions?</span>
            </div>
            <p className="text-xs text-charcoal-700 leading-relaxed">
              Balanced 5-step scales, everyday dilemmas, and visual logic puzzles—zero textbook jargon.
            </p>
          </div>

          <div className="rounded-tactile border border-border bg-surface p-5 shadow-warm-sm space-y-2">
            <div className="flex items-center gap-2 text-primary font-semibold text-sm">
              <ShieldCheck className="h-4 w-4" />
              <span>Our Kind of Privacy</span>
            </div>
            <p className="text-xs text-charcoal-700 leading-relaxed">
              One-time account &amp; agreement upfront, so every quiz after runs without extra interruptions.
            </p>
          </div>

          <div className="rounded-tactile border border-border bg-surface p-5 shadow-warm-sm space-y-2">
            <div className="flex items-center gap-2 text-primary font-semibold text-sm">
              <Award className="h-4 w-4" />
              <span>Instant WhatKind Reveal</span>
            </div>
            <p className="text-xs text-charcoal-700 leading-relaxed">
              Unlock your archetype, trait breakdown, and clear everyday summary the second you finish.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
