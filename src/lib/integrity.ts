import type { PsychometricResult, SurveySchemaDefinition } from "@/types/survey";
import type { SubmissionIntegrityReport } from "@/types/dossier";

export interface EvaluateIntegrityInput {
  schema: SurveySchemaDefinition | null | undefined;
  answers: Record<string, unknown>;
  completionSec: number;
  stepDurations?: Record<string, number> | null;
  clientPsychometrics?: Partial<PsychometricResult> | null;
  serverPsychometrics?: PsychometricResult | null;
}

/**
 * Evaluates submission pacing, straight-lining, and client/server psychometric integrity.
 * Server-only: never trusts client-submitted scores as authoritative.
 */
export function evaluateSubmissionIntegrity(
  input: EvaluateIntegrityInput
): SubmissionIntegrityReport {
  const {
    schema,
    answers,
    completionSec,
    stepDurations,
    clientPsychometrics,
    serverPsychometrics,
  } = input;

  const reasons: string[] = [];

  // 1. Gather question metadata from schema
  const allQuestions = schema?.steps?.flatMap((s) => s.questions || []) ?? [];
  const totalItems = allQuestions.length > 0 ? allQuestions.length : Object.keys(answers).length;
  const safeCompletionSec = Math.max(0, Number(completionSec) || 0);
  const avgSecondsPerItem =
    totalItems > 0 ? Math.round((safeCompletionSec / totalItems) * 100) / 100 : null;

  // 2. Speed-Run Detection
  let isSpeedRun = false;
  const isCognitive = schema?.testType === "cognitive_iq";
  const minPerItem = isCognitive ? 4.0 : 1.8;

  if (totalItems >= 5 && avgSecondsPerItem !== null && avgSecondsPerItem < minPerItem) {
    isSpeedRun = true;
    reasons.push(
      `Rapid completion pace (${avgSecondsPerItem}s/item vs ${minPerItem}s/item threshold)`
    );
  } else if (totalItems >= 10 && safeCompletionSec < Math.round(totalItems * 1.5)) {
    isSpeedRun = true;
    reasons.push(
      `Total completion time (${safeCompletionSec}s) below minimum expected baseline`
    );
  }

  if (stepDurations && schema?.steps) {
    for (const step of schema.steps) {
      const qCount = step.questions?.length ?? 0;
      const stepSec = stepDurations[step.id];
      if (qCount >= 4 && typeof stepSec === "number" && stepSec < 3) {
        isSpeedRun = true;
        reasons.push(`Step "${step.title}" (${qCount} items) completed in ${stepSec}s`);
      }
    }
  }

  // 3. Straight-Lining Detection (Likert / single-choice items >= 8)
  let isStraightLined = false;
  let straightLineRatio: number | null = null;

  const choiceValues: string[] = [];
  const numericLikertValues: number[] = [];

  if (allQuestions.length > 0) {
    for (const q of allQuestions) {
      if (
        q.type === "likert_5" ||
        q.type === "likert_7" ||
        q.type === "rating_scale" ||
        q.type === "single_choice"
      ) {
        const val = answers[q.id];
        if (val !== undefined && val !== null && val !== "") {
          choiceValues.push(String(val));
          if (q.type === "likert_5" || q.type === "likert_7" || q.type === "rating_scale") {
            const num = Number(val);
            if (!Number.isNaN(num)) {
              numericLikertValues.push(num);
            }
          }
        }
      }
    }
  } else {
    for (const [key, val] of Object.entries(answers)) {
      if (key.startsWith("_")) continue;
      if (typeof val === "number" || (typeof val === "string" && val.length > 0 && val.length <= 16)) {
        choiceValues.push(String(val));
        const num = Number(val);
        if (!Number.isNaN(num)) numericLikertValues.push(num);
      }
    }
  }

  if (choiceValues.length >= 8) {
    const counts = new Map<string, number>();
    let maxFreq = 0;
    for (const v of choiceValues) {
      const next = (counts.get(v) ?? 0) + 1;
      counts.set(v, next);
      if (next > maxFreq) maxFreq = next;
    }

    straightLineRatio = Math.round((maxFreq / choiceValues.length) * 1000) / 1000;
    if (straightLineRatio >= 0.85) {
      isStraightLined = true;
      reasons.push(
        `Straight-lining detected: ${Math.round(straightLineRatio * 100)}% identical responses`
      );
    } else if (numericLikertValues.length >= 8) {
      const mean =
        numericLikertValues.reduce((acc, n) => acc + n, 0) / numericLikertValues.length;
      const variance =
        numericLikertValues.reduce((acc, n) => acc + (n - mean) ** 2, 0) /
        numericLikertValues.length;
      if (variance === 0) {
        isStraightLined = true;
        reasons.push("Zero variance across all numeric Likert items");
      }
    }
  }

  // 4. Client vs Server Psychometrics Tamper Check
  let clientMismatch = false;
  let psychometricsVerified = true;

  if (clientPsychometrics && serverPsychometrics) {
    if (
      clientPsychometrics.archetypeTitle &&
      clientPsychometrics.archetypeTitle !== serverPsychometrics.archetypeTitle
    ) {
      clientMismatch = true;
    }

    if (
      typeof clientPsychometrics.iqScore === "number" &&
      typeof serverPsychometrics.iqScore === "number" &&
      Math.abs(clientPsychometrics.iqScore - serverPsychometrics.iqScore) > 1
    ) {
      clientMismatch = true;
    }

    if (Array.isArray(clientPsychometrics.traits) && Array.isArray(serverPsychometrics.traits)) {
      for (const sTrait of serverPsychometrics.traits) {
        const cTrait = clientPsychometrics.traits.find((t) => t.key === sTrait.key);
        if (cTrait && Math.abs(cTrait.score - sTrait.score) > 2) {
          clientMismatch = true;
          break;
        }
      }
    }

    if (clientMismatch) {
      psychometricsVerified = false;
      reasons.push(
        "Client-submitted _psychometrics differed from authoritative server calculation"
      );
    }
  }

  let status: SubmissionIntegrityReport["status"] = "VERIFIED";
  if (clientMismatch || (isSpeedRun && isStraightLined)) {
    status = "FLAGGED";
  } else if (isSpeedRun || isStraightLined) {
    status = "CAUTION";
  }

  return {
    isSpeedRun,
    isStraightLined,
    straightLineRatio,
    avgSecondsPerItem,
    psychometricsVerified,
    clientMismatch,
    reasons,
    status,
  };
}
