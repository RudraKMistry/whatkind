import { db } from "@/lib/db";
import { calculatePsychometrics } from "@/lib/scoring";
import { verifyShareToken } from "@/lib/share-token";
import type { PsychometricResult, SurveySchemaDefinition } from "@/types/survey";

export interface PublicSharedResult {
  campaignSlug: string;
  schema: SurveySchemaDefinition;
  result: PsychometricResult;
  referenceId: string;
  sharedAt: string;
  sharerFirstName: string | null;
}

/**
 * Loads a verified shared psychometric result for public viewing (/share/[token]).
 * Strictly omits emails, full names, birth dates, answer logs, IP hashes, and admin insights.
 */
export async function getSharedResultByToken(
  token: string
): Promise<PublicSharedResult | null> {
  const responseId = verifyShareToken(token);
  if (!responseId) {
    return null;
  }

  const record = await db.response.findUnique({
    where: { id: responseId },
    select: {
      id: true,
      respondentRef: true,
      answersJson: true,
      createdAt: true,
      campaign: {
        select: {
          slug: true,
          title: true,
          description: true,
          schemaJson: true,
        },
      },
      profile: {
        select: {
          firstName: true,
        },
      },
    },
  });

  if (!record || !record.campaign?.schemaJson) {
    return null;
  }

  let parsedSchema: SurveySchemaDefinition | null = null;
  try {
    parsedSchema = JSON.parse(record.campaign.schemaJson) as SurveySchemaDefinition;
  } catch {
    return null;
  }
  if (!parsedSchema || !parsedSchema.title) {
    return null;
  }

  let parsedAnswers: Record<string, unknown> | null = null;
  try {
    parsedAnswers = JSON.parse(record.answersJson) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!parsedAnswers || typeof parsedAnswers !== "object") {
    return null;
  }

  let computed: PsychometricResult | null = null;
  try {
    computed = calculatePsychometrics(parsedSchema, parsedAnswers);
  } catch {
    computed = null;
  }

  if (!computed) {
    const storedFallback = parsedAnswers._psychometrics as PsychometricResult | undefined;
    if (storedFallback && typeof storedFallback === "object" && storedFallback.archetypeTitle) {
      computed = storedFallback;
    }
  }

  if (!computed) {
    return null;
  }

  const cleanFirstName =
    typeof record.profile?.firstName === "string" && record.profile.firstName.trim()
      ? record.profile.firstName.trim()
      : null;

  return {
    campaignSlug: record.campaign.slug,
    schema: parsedSchema,
    result: computed,
    referenceId: record.respondentRef || record.id,
    sharedAt: record.createdAt.toISOString(),
    sharerFirstName: cleanFirstName,
  };
}
