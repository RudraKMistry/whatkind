import type {
  CampaignCompletionCell,
  CrossQuizTension,
  DossierResponseRecord,
  PersonDossierSynthesis,
  SignalThemeCluster,
  SignalThemeItem,
  SignalThemeKey,
} from "@/types/dossier";

interface SynthesizerProfileInput {
  fullName: string;
  ageYears: number | null;
  gender: string;
  loginCount: number;
  recoveryCodeConfigured: boolean;
  country: string | null;
  siblingAccountCount: number;
}

const THEME_DEFINITIONS: Array<{
  key: SignalThemeKey;
  title: string;
  description: string;
}> = [
  {
    key: "attachment_trust",
    title: "Attachment & Trust",
    description: "Interpersonal openness, betrayal sensitivity, loyalty, and vigilance toward others' motives.",
  },
  {
    key: "authority_rules",
    title: "Authority & Rule Orientation",
    description: "Stance toward institutional norms, formal procedures, impartiality, and rule-bending.",
  },
  {
    key: "status_ambition",
    title: "Status, Pride & Ambition",
    description: "Drive for prestige, recognition, exclusivity, social centrality, and exceptional outcomes.",
  },
  {
    key: "stress_regulation",
    title: "Stress & Emotional Regulation",
    description: "Rumination, ambient anxiety, crisis composure, procrastination, and coping mechanisms.",
  },
  {
    key: "social_conflict",
    title: "Social Strategy & Conflict",
    description: "Assertiveness, confrontation style, tactical mirroring, grudge retention, and forgiveness.",
  },
  {
    key: "risk_novelty",
    title: "Risk & Novelty",
    description: "Appetite for sensation, abstract exploration, autonomy, and unguarded opportunity.",
  },
];

const QUESTION_THEME_MAP: Record<string, SignalThemeKey> = {
  // Attachment & Trust
  q_hp_s2: "attachment_trust",
  q_hp_s4: "attachment_trust",
  q_hp_s11: "attachment_trust",
  q_hp_l2: "attachment_trust",
  q_hp_e4: "attachment_trust",
  q_mbti_tf2: "attachment_trust",
  q_mbti_tf5: "attachment_trust",

  // Authority & Rule Orientation
  q_hp_s5: "authority_rules",
  q_hp_r1: "authority_rules",
  q_order_2: "authority_rules",
  q_order_4: "authority_rules",
  q_order_6: "authority_rules",
  q_order_8: "authority_rules",
  q_order_12: "authority_rules",
  q_morality_3: "authority_rules",

  // Status, Pride & Ambition
  q_hp_s10: "status_ambition",
  q_hp_a1: "status_ambition",
  q_hp_a2: "status_ambition",
  q_dt_n1: "status_ambition",
  q_dt_n4: "status_ambition",
  q_dt_n7: "status_ambition",
  q_morality_2: "status_ambition",

  // Stress & Emotional Regulation
  q_hp_s7: "stress_regulation",
  q_mbti_ei2: "stress_regulation",
  q_mbti_ei8: "stress_regulation",
  q_mbti_jp2: "stress_regulation",
  q_mbti_jp5: "stress_regulation",
  q_dt_p8: "stress_regulation",

  // Social Strategy & Conflict
  q_hp_s9: "social_conflict",
  q_hp_b2: "social_conflict",
  q_hp_e2: "social_conflict",
  q_mbti_ei3: "social_conflict",
  q_mbti_ei6: "social_conflict",
  q_mbti_tf3: "social_conflict",
  q_morality_6: "social_conflict",
  q_morality_9: "social_conflict",
  q_morality_12: "social_conflict",
  q_dt_m1: "social_conflict",
  q_dt_m2: "social_conflict",
  q_dt_p4: "social_conflict",
  q_dt_m5: "social_conflict",
  q_dt_p7: "social_conflict",
  q_dt_m8: "social_conflict",

  // Risk & Novelty
  q_hp_w2: "risk_novelty",
  q_mbti_sn2: "risk_novelty",
  q_mbti_sn3: "risk_novelty",
  q_mbti_sn5: "risk_novelty",
  q_mbti_jp4: "risk_novelty",
  q_dt_p2: "risk_novelty",
};

function classifySignalTheme(questionId: string, signalText: string): SignalThemeKey {
  const mapped = QUESTION_THEME_MAP[questionId];
  if (mapped) return mapped;

  const lower = signalText.toLowerCase();
  if (/trust|attach|loyalty|abandon|betray/.test(lower)) return "attachment_trust";
  if (/rule|authorit|institut|duty|protocol/.test(lower)) return "authority_rules";
  if (/status|prestige|ambition|fame|elit|pride/.test(lower)) return "status_ambition";
  if (/stress|anxiet|rumina|calm|procrastin|crisis/.test(lower)) return "stress_regulation";
  if (/risk|novel|impuls|abstract|sensation|autonomy/.test(lower)) return "risk_novelty";
  return "social_conflict";
}

const CANONICAL_CAMPAIGNS: Array<{ slug: string; title: string; testType: string }> = [
  { slug: "mbti-16-personality", title: "MBTI 16 Personalities", testType: "mbti_16" },
  { slug: "cognitive-iq", title: "Cognitive IQ & Reasoning", testType: "cognitive_iq" },
  { slug: "moral-alignment", title: "Moral Alignment Matrix", testType: "moral_alignment" },
  { slug: "dark-triad", title: "Dark Triad Assessment", testType: "dark_triad" },
  { slug: "harry-potter", title: "Harry Potter Character Match", testType: "harry_potter" },
];

function getTraitScore(response: DossierResponseRecord | undefined, traitKey: string): number | null {
  const found = response?.psychometrics?.traits?.find((t) => t.key === traitKey);
  return typeof found?.score === "number" ? found.score : null;
}

/**
 * Deterministic, zero-external-LLM behavioral dossier synthesizer.
 * Composes an executive plain-English narrative, 6-theme hiddenSignal clusters,
 * cross-quiz psychological tensions, a 5-quiz completion matrix, and integrity summary.
 */
export function synthesizePersonDossier(
  profile: SynthesizerProfileInput,
  responses: DossierResponseRecord[]
): PersonDossierSynthesis {
  // Sort responses newest-first for latest lookup, while preserving full list for retakes
  const sortedDesc = [...responses].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // Latest response per testType and per campaignSlug
  const latestByTestType = new Map<string, DossierResponseRecord>();
  const responsesBySlug = new Map<string, DossierResponseRecord[]>();

  for (const r of sortedDesc) {
    if (r.testType && !latestByTestType.has(r.testType)) {
      latestByTestType.set(r.testType, r);
    }
    const list = responsesBySlug.get(r.campaignSlug) ?? [];
    list.push(r);
    responsesBySlug.set(r.campaignSlug, list);
  }

  // 1. Completion Matrix (5 canonical quizzes + any extra completed campaigns)
  const completionMatrix: CampaignCompletionCell[] = CANONICAL_CAMPAIGNS.map((canon) => {
    const matching = sortedDesc.filter(
      (r) => r.testType === canon.testType || r.campaignSlug === canon.slug
    );
    const latest = matching[0] ?? null;
    return {
      campaignSlug: latest?.campaignSlug ?? canon.slug,
      campaignTitle: latest?.campaignTitle ?? canon.title,
      testType: canon.testType,
      completed: Boolean(latest),
      attemptCount: matching.length,
      latestResponseId: latest?.id ?? null,
      latestArchetype: latest?.psychometrics?.archetypeTitle ?? null,
      latestMetricLabel: latest?.psychometrics?.primaryMetricLabel ?? null,
      latestMetricValue: latest?.psychometrics?.primaryMetricValue ?? null,
      latestCompletedAt: latest?.createdAt ?? null,
      latestIntegrityStatus: latest?.integrity?.status ?? null,
    };
  });

  const knownTestTypes = new Set(CANONICAL_CAMPAIGNS.map((c) => c.testType));
  for (const [slug, list] of responsesBySlug.entries()) {
    const latest = list[0];
    if (latest && !knownTestTypes.has(latest.testType) && !completionMatrix.some((c) => c.campaignSlug === slug)) {
      completionMatrix.push({
        campaignSlug: slug,
        campaignTitle: latest.campaignTitle,
        testType: latest.testType,
        completed: true,
        attemptCount: list.length,
        latestResponseId: latest.id,
        latestArchetype: latest.psychometrics?.archetypeTitle ?? null,
        latestMetricLabel: latest.psychometrics?.primaryMetricLabel ?? null,
        latestMetricValue: latest.psychometrics?.primaryMetricValue ?? null,
        latestCompletedAt: latest.createdAt,
        latestIntegrityStatus: latest.integrity?.status ?? null,
      });
    }
  }

  // 2. Group hiddenSignal entries across latest responses into 6 themes
  const themeBuckets = new Map<SignalThemeKey, SignalThemeItem[]>();
  for (const def of THEME_DEFINITIONS) {
    themeBuckets.set(def.key, []);
  }

  const seenSignalKeys = new Set<string>();
  const signalByQuestionId = new Map<string, { selectedValue: unknown; signal: string }>();

  for (const r of sortedDesc) {
    for (const log of r.answerLogs) {
      if (!log.hiddenSignal) continue;
      if (!signalByQuestionId.has(log.questionId)) {
        signalByQuestionId.set(log.questionId, {
          selectedValue: log.selectedValue,
          signal: log.hiddenSignal,
        });
      }
      const dedupKey = `${r.campaignSlug}:${log.questionId}`;
      if (seenSignalKeys.has(dedupKey)) continue;
      seenSignalKeys.add(dedupKey);

      const themeKey = classifySignalTheme(log.questionId, log.hiddenSignal);
      themeBuckets.get(themeKey)?.push({
        questionId: log.questionId,
        campaignSlug: r.campaignSlug,
        campaignTitle: r.campaignTitle,
        questionTitle: log.questionTitle,
        selectedLabel: log.selectedLabel,
        signal: log.hiddenSignal,
      });
    }
  }

  const signalThemes: SignalThemeCluster[] = THEME_DEFINITIONS.map((def) => ({
    key: def.key,
    title: def.title,
    description: def.description,
    items: themeBuckets.get(def.key) ?? [],
  }));

  const totalSignalsCaptured = signalThemes.reduce((acc, t) => acc + t.items.length, 0);

  // 3. Cross-Quiz Tensions & Convergences
  const crossQuizTensions: CrossQuizTension[] = [];
  const mbti = latestByTestType.get("mbti_16");
  const iq = latestByTestType.get("cognitive_iq");
  const moral = latestByTestType.get("moral_alignment");
  const dark = latestByTestType.get("dark_triad");
  const hp = latestByTestType.get("harry_potter");

  const mbtiEI = getTraitScore(mbti, "ei");
  const mbtiSN = getTraitScore(mbti, "sn");
  const mbtiTF = getTraitScore(mbti, "tf");
  const mbtiJP = getTraitScore(mbti, "jp");
  const machScore = getTraitScore(dark, "machiavellianism");
  const narcScore = getTraitScore(dark, "narcissism");
  const orderScore = getTraitScore(moral, "order_axis");
  const moralityScore = getTraitScore(moral, "morality_axis");
  const hpWisdom = getTraitScore(hp, "wisdom");
  const hpRebellion = getTraitScore(hp, "rebellion");

  if (mbtiTF !== null && mbtiTF < 45 && machScore !== null && machScore >= 55) {
    crossQuizTensions.push({
      id: "feeling-vs-machiavellianism",
      title: "Surface Warmth vs. Strategic Calculation",
      kind: "paradox",
      summary:
        "MBTI Feeling preference coexists with elevated Machiavellianism, suggesting empathetic diplomacy that can mask tactical self-interest.",
      evidence: [
        `MBTI Feeling Lean: ${100 - mbtiTF}% F`,
        `Dark Triad Machiavellianism: ${machScore}%`,
        ...(signalByQuestionId.get("q_dt_m5")
          ? [`q_dt_m5: ${signalByQuestionId.get("q_dt_m5")!.signal}`]
          : []),
      ],
    });
  }

  if (orderScore !== null && orderScore >= 60 && hpRebellion !== null && hpRebellion >= 65) {
    crossQuizTensions.push({
      id: "lawful-vs-rebellion",
      title: "Principled Order vs. Situational Rule-Breaking",
      kind: "paradox",
      summary:
        "Moral Alignment favors structured order, yet Harry Potter responses reveal a strong readiness to bend rules when personal values or loyalty demand it.",
      evidence: [
        `Moral Order Axis: ${orderScore}%`,
        `HP Rule-Breaking & Independence: ${hpRebellion}%`,
        ...(signalByQuestionId.get("q_hp_r1")
          ? [`q_hp_r1: ${signalByQuestionId.get("q_hp_r1")!.signal}`]
          : []),
      ],
    });
  }

  if (
    mbtiEI !== null &&
    mbtiEI >= 60 &&
    signalByQuestionId.get("q_mbti_ei2") &&
    Number(signalByQuestionId.get("q_mbti_ei2")!.selectedValue) >= 4
  ) {
    crossQuizTensions.push({
      id: "extraversion-vs-crowd-fatigue",
      title: "Bold Social Presence vs. Crowd Fatigue",
      kind: "paradox",
      summary:
        "Scores Extraverted overall yet reports rapid energy drain in large, unfamiliar crowds—indicating selective, purposeful sociability.",
      evidence: [
        `MBTI Extraversion Lean: ${mbtiEI}% E`,
        `q_mbti_ei2: ${signalByQuestionId.get("q_mbti_ei2")!.signal}`,
      ],
    });
  }

  if (
    mbtiJP !== null &&
    mbtiJP >= 60 &&
    signalByQuestionId.get("q_mbti_jp2") &&
    Number(signalByQuestionId.get("q_mbti_jp2")!.selectedValue) >= 4
  ) {
    crossQuizTensions.push({
      id: "judging-reopener",
      title: "Structured Preferences Paired with Choice Reopening",
      kind: "paradox",
      summary:
        "Prefers Judging closure overall, yet keeps reopening settled decisions to check for a slightly better angle.",
      evidence: [
        `MBTI Judging Lean: ${mbtiJP}% J`,
        `q_mbti_jp2: ${signalByQuestionId.get("q_mbti_jp2")!.signal}`,
      ],
    });
  }

  if (
    iq?.psychometrics?.iqScore &&
    iq.psychometrics.iqScore >= 115 &&
    ((mbtiSN !== null && mbtiSN < 45) || (hpWisdom !== null && hpWisdom >= 70))
  ) {
    crossQuizTensions.push({
      id: "analytical-convergence",
      title: "High Analytical & Intuitive Convergence",
      kind: "convergence",
      summary:
        "Strong calibrated Cognitive IQ aligns consistently with intuitive pattern-scanning and deliberate problem-solving across personality assessments.",
      evidence: [
        `Cognitive IQ: ${iq.psychometrics.iqScore} (${iq.psychometrics.percentile ?? "?"}th percentile)`,
        ...(mbtiSN !== null && mbtiSN < 45 ? [`MBTI Intuition Lean: ${100 - mbtiSN}% N`] : []),
        ...(hpWisdom !== null ? [`HP Logic & Book Smarts: ${hpWisdom}%`] : []),
      ],
    });
  }

  if (
    moralityScore !== null &&
    moralityScore >= 65 &&
    mbtiTF !== null &&
    mbtiTF < 45 &&
    narcScore !== null &&
    narcScore <= 40
  ) {
    crossQuizTensions.push({
      id: "prosocial-convergence",
      title: "Consistent Prosocial & Low-Ego Alignment",
      kind: "convergence",
      summary:
        "High Moral Benevolence, MBTI Feeling empathy, and low Narcissism converge on a cooperative, low-ego interpersonal style.",
      evidence: [
        `Moral Axis: ${moralityScore}%`,
        `MBTI Feeling Lean: ${100 - mbtiTF}% F`,
        `Dark Triad Narcissism: ${narcScore}%`,
      ],
    });
  }

  // 4. Integrity Summary
  const flaggedSubmissions = sortedDesc.filter(
    (r) => r.integrity?.status === "FLAGGED" || r.integrity?.status === "CAUTION"
  ).length;
  const anomaliesSet = new Set<string>();
  for (const r of sortedDesc) {
    for (const reason of r.integrity?.reasons ?? []) {
      anomaliesSet.add(`${r.campaignTitle} (#${r.attemptNumber}): ${reason}`);
    }
  }
  const anomalies = Array.from(anomaliesSet);

  const hasFlagged = sortedDesc.some((r) => r.integrity?.status === "FLAGGED");
  const hasCaution = sortedDesc.some((r) => r.integrity?.status === "CAUTION");
  const overallIntegrityStatus: "VERIFIED" | "CAUTION" | "FLAGGED" = hasFlagged
    ? "FLAGGED"
    : hasCaution
      ? "CAUTION"
      : "VERIFIED";

  const retakeCampaigns = completionMatrix.filter((c) => c.attemptCount > 1);
  const retakeSummary =
    retakeCampaigns.length > 0
      ? `Retakes recorded on ${retakeCampaigns
          .map((c) => `${c.campaignTitle} (${c.attemptCount} attempts)`)
          .join(", ")}.`
      : "No retakes recorded; all completed assessments are single-attempt submissions.";

  // 5. Plain-English Executive Brief ("Who This Person Is")
  const completedCount = completionMatrix.filter((c) => c.completed).length;
  const ageDesc = profile.ageYears !== null ? `${profile.ageYears}-year-old` : "adult";
  const geoDesc = profile.country ? `connecting from ${profile.country}` : "with no edge geo header recorded";
  const siblingNote =
    profile.siblingAccountCount > 0
      ? ` Network forensics link this profile's IP hash to ${profile.siblingAccountCount} other account(s).`
      : "";

  const para1 = `${profile.fullName} is a ${ageDesc} ${profile.gender} respondent ${geoDesc}, with ${profile.loginCount} recorded sign-in(s) and ${completedCount} of 5 core psychometric assessments completed (${responses.length} total submission(s)). Account recovery is ${profile.recoveryCodeConfigured ? "configured" : "not yet configured"}.${siblingNote}`;

  const para2 = iq?.psychometrics
    ? `Cognitively, ${profile.fullName} scored ${iq.psychometrics.iqScore ?? "N/A"} (${iq.psychometrics.classification ?? "Classified"}, ${iq.psychometrics.percentile ?? "—"}th percentile) on the Cognitive IQ & Reasoning assessment, presenting as "${iq.psychometrics.archetypeTitle}". ${iq.psychometrics.archetypeSubtitle}`
    : `Cognitive reasoning has not been assessed yet—no Cognitive IQ submission is on file for ${profile.fullName}.`;

  const temperamentParts: string[] = [];
  if (mbti?.psychometrics) {
    temperamentParts.push(
      `In MBTI 16 Personalities testing, they type as "${mbti.psychometrics.archetypeTitle}" (E/I ${mbtiEI ?? "—"}%, S/N ${mbtiSN ?? "—"}%, T/F ${mbtiTF ?? "—"}%, J/P ${mbtiJP ?? "—"}%).`
    );
  }
  if (moral?.psychometrics) {
    temperamentParts.push(
      `Their ethical compass aligns with "${moral.psychometrics.archetypeTitle}" (${moral.psychometrics.primaryMetricValue ?? ""}).`
    );
  }
  if (dark?.psychometrics) {
    temperamentParts.push(
      `On the Dark Triad index, they register as "${dark.psychometrics.archetypeTitle}" (${dark.psychometrics.primaryMetricValue ?? "—"} composite).`
    );
  }
  if (hp?.psychometrics) {
    temperamentParts.push(
      `In the 14-character Harry Potter match, they align most closely with ${hp.psychometrics.archetypeTitle} (${hp.psychometrics.primaryMetricValue ?? ""}).`
    );
  }

  const para3 =
    temperamentParts.length > 0
      ? temperamentParts.join(" ")
      : "No personality, moral, or character assessments have been completed yet.";

  const populatedThemes = [...signalThemes]
    .filter((t) => t.items.length > 0)
    .sort((a, b) => b.items.length - a.items.length);

  const topThemeSummary =
    populatedThemes.length > 0
      ? `Across ${totalSignalsCaptured} captured hidden behavioral signals, the strongest concentration appears in ${populatedThemes
          .slice(0, 2)
          .map((t) => `${t.title} (${t.items.length})`)
          .join(" and ")}.`
      : "No hidden projective signals have been captured yet.";

  const tensionSummary =
    crossQuizTensions.length > 0
      ? ` Cross-quiz synthesis surfaced ${crossQuizTensions.length} notable pattern(s), led by "${crossQuizTensions[0].title}".`
      : "";

  const reliabilitySummary = ` Submission integrity is currently ${overallIntegrityStatus}${
    anomalies.length > 0 ? ` (${anomalies.length} anomaly flag(s) noted)` : " with clean pacing and verified server-side scoring"
  }.`;

  const para4 = `${topThemeSummary}${tensionSummary}${reliabilitySummary}`;

  return {
    executiveBrief: [para1, para2, para3, para4],
    signalThemes,
    crossQuizTensions,
    completionMatrix,
    integritySummary: {
      status: overallIntegrityStatus,
      totalSignalsCaptured,
      flaggedSubmissions,
      anomalies,
      retakeSummary,
    },
  };
}
