import type { Metadata } from "next";
import Link from "next/link";
import { getSharedResultByToken } from "@/lib/shared-result";
import { TraitReportScreen } from "@/components/survey/TraitReportScreen";
import { AlertCircle, ArrowRight, Compass, Sparkles } from "lucide-react";

export const dynamic = "force-dynamic";

interface SharedResultPageProps {
  params: {
    token: string;
  };
}

export async function generateMetadata({
  params,
}: SharedResultPageProps): Promise<Metadata> {
  const shared = await getSharedResultByToken(params.token);
  if (!shared) {
    return {
      title: "Shared Result Not Found",
      description: "This WhatKind shared result link is invalid or no longer available.",
    };
  }

  const ownerPrefix = shared.sharerFirstName
    ? `${shared.sharerFirstName}'s `
    : "";
  const title = `${ownerPrefix}${shared.result.archetypeTitle} | ${shared.schema.title}`;
  const metricText =
    shared.result.primaryMetricLabel && shared.result.primaryMetricValue
      ? `${shared.result.primaryMetricLabel}: ${shared.result.primaryMetricValue}. `
      : "";
  const description = `${metricText}${shared.result.archetypeSubtitle} Explore this WhatKind result and take the test yourself.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function SharedResultPage({
  params,
}: SharedResultPageProps) {
  const shared = await getSharedResultByToken(params.token);

  if (!shared) {
    return (
      <main className="min-h-screen bg-canvas flex flex-col justify-center items-center px-4 py-16">
        <div className="w-full max-w-lg rounded-tactile border border-border bg-surface p-8 sm:p-10 shadow-warm-xl text-center space-y-6">
          <div className="mx-auto h-14 w-14 rounded-full bg-terracotta-soft border border-terracotta/30 flex items-center justify-center text-terracotta shadow-warm-sm">
            <AlertCircle className="h-7 w-7" />
          </div>

          <div className="space-y-2">
            <span className="font-mono text-xs uppercase tracking-wider text-charcoal-500 font-semibold">
              Link Unavailable
            </span>
            <h1 className="text-2xl font-bold text-charcoal-900 tracking-tight font-sans">
              Shared Result Not Found
            </h1>
            <p className="text-sm text-charcoal-700 leading-relaxed">
              This shared result link is invalid, mistyped, or no longer available. You can still discover your own profile on WhatKind.
            </p>
          </div>

          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-primary hover:bg-primary-hover active:bg-primary-active text-white text-sm font-semibold shadow-warm-md transition-colors"
            >
              <Compass className="h-4 w-4" />
              Explore WhatKind Quizzes
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-[#FBF9F5]/95 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2 shrink-0 group">
            <span className="h-7 w-7 rounded-lg bg-charcoal-900 text-canvas flex items-center justify-center font-mono text-xs font-extrabold tracking-tight shadow-warm-sm">
              WK
            </span>
            <span className="text-sm font-bold tracking-tight text-charcoal-900 group-hover:text-primary transition-colors">
              WhatKind
            </span>
          </Link>

          <Link
            href={`/s/${shared.campaignSlug}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-semibold shadow-warm-sm transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Take This Test</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:py-12 sm:px-6">
        <TraitReportScreen
          result={shared.result}
          schema={shared.schema}
          campaignSlug={shared.campaignSlug}
          referenceId={shared.referenceId}
          consentedAt={shared.sharedAt}
          tcChecksum=""
          sharedView={{ sharerFirstName: shared.sharerFirstName }}
        />
      </main>
    </div>
  );
}
