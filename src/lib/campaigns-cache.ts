import { revalidateTag, unstable_cache } from "next/cache";
import { db } from "@/lib/db";

export interface ActiveCampaignSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: string;
  testType?: string;
  estimatedMinutes: number;
  questionCount: number;
  responseCount: number;
}

export interface CachedCampaignDetail {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  isActive: boolean;
  schemaJson: string;
}

interface ParsedSchemaSummary {
  category?: string;
  testType?: string;
  estimatedMinutes?: number;
  steps?: Array<{ questions?: unknown[] }>;
}

const CAMPAIGNS_CACHE_TAG = "campaigns";

/**
 * Cached list of active campaigns and lightweight metadata for the homepage.
 * Avoids transferring full tcContent or full question schemas on every visitor hit.
 */
export const getActiveCampaignSummaries = unstable_cache(
  async (): Promise<ActiveCampaignSummary[]> => {
    const campaigns = await db.campaign.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        schemaJson: true,
        _count: {
          select: { responses: true },
        },
      },
    });

    return campaigns.map((camp) => {
      let parsed: ParsedSchemaSummary = {};
      try {
        parsed = JSON.parse(camp.schemaJson) as ParsedSchemaSummary;
      } catch {
        parsed = {};
      }

      const questionCount =
        parsed.steps?.reduce((acc, s) => acc + (s.questions?.length || 0), 0) || 10;

      return {
        id: camp.id,
        slug: camp.slug,
        title: camp.title,
        description: camp.description,
        category: parsed.category || "general",
        testType: parsed.testType,
        estimatedMinutes: parsed.estimatedMinutes || 3,
        questionCount,
        responseCount: camp._count.responses,
      };
    });
  },
  ["active-campaign-summaries-v1"],
  { revalidate: 60, tags: [CAMPAIGNS_CACHE_TAG] }
);

/**
 * Cached single-campaign lookup by slug for quiz rendering (excludes large tcContent).
 */
export async function getCachedCampaignBySlug(
  slug: string
): Promise<CachedCampaignDetail | null> {
  const fetcher = unstable_cache(
    async () => {
      return db.campaign.findUnique({
        where: { slug },
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
          isActive: true,
          schemaJson: true,
        },
      });
    },
    [`campaign-by-slug-v1-${slug}`],
    { revalidate: 60, tags: [CAMPAIGNS_CACHE_TAG] }
  );

  return fetcher();
}

/** Invalidate cached campaign summaries and slug lookups after admin or seed mutations. */
export function invalidateCampaignCache(): void {
  try {
    revalidateTag(CAMPAIGNS_CACHE_TAG);
  } catch {
    // Safe no-op outside Next.js request/cache lifecycle (e.g., CLI scripts)
  }
}
