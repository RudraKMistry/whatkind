import assert from "assert";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { calculatePsychometrics } from "../src/lib/scoring.ts";
import { PrismaClient } from "@prisma/client";

const require = createRequire(import.meta.url);
const ts = require("typescript");

function loadSeedSchemas() {
  const seedPath = path.resolve(process.cwd(), "prisma/seed.ts");
  const raw = fs.readFileSync(seedPath, "utf8");
  const mainIdx = raw.indexOf("async function main()");
  assert(mainIdx > 0, "Could not locate main() in prisma/seed.ts");
  const body = raw
    .slice(0, mainIdx)
    .replace(/^import .*$/gm, "")
    .replace(/^const prisma = new PrismaClient\(\);$/gm, "")
    .concat(
      "\nreturn { MBTI_16_SCHEMA, COGNITIVE_IQ_SCHEMA, MORAL_ALIGNMENT_SCHEMA, DARK_TRIAD_SCHEMA, HARRY_POTTER_SCHEMA };"
    );
  const transpiled = ts.transpileModule(body, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  return new Function(transpiled.outputText)();
}

const SEED_SCHEMAS = loadSeedSchemas();

console.log("=== RUNNING ADVANCED PSYCHOMETRIC & COGNITIVE SCORING VERIFICATION ===");

function assertRichNarrative(res, label) {
  assert(
    typeof res?.detailedAnalysis === "string" && res.detailedAnalysis.length > 0,
    `${label}: detailedAnalysis must be a non-empty string`
  );
  const paragraphs = res.detailedAnalysis
    .split("\n\n")
    .map((p) => p.trim())
    .filter(Boolean);
  assert(
    paragraphs.length >= 4,
    `${label}: expected >= 4 paragraphs in detailedAnalysis, got ${paragraphs.length}`
  );
  const wordCount = res.detailedAnalysis.trim().split(/\s+/).filter(Boolean).length;
  assert(
    wordCount >= 180,
    `${label}: expected >= 180 words in detailedAnalysis, got ${wordCount}`
  );
}

// ============================================================================
// TEST 1: MBTI 16 Personalities 32-Item Assessment & Full 16-Type Matrix
// ============================================================================
{
  console.log("\n--- TEST 1: MBTI 16 Personalities 32-Item Psychometrics & 16 Types ---");

  const mbtiSchema = {
    testType: "mbti_16",
    steps: [
      {
        id: "mbti_step_1",
        questions: [
          { id: "m_ei1", traitKey: "ei", isReverse: false },
          { id: "m_ei2", traitKey: "ei", isReverse: true },
          { id: "m_ei3", traitKey: "ei", isReverse: false },
          { id: "m_ei4", traitKey: "ei", isReverse: true },
        ],
      },
      {
        id: "mbti_step_2",
        questions: [
          { id: "m_sn1", traitKey: "sn", isReverse: false },
          { id: "m_sn2", traitKey: "sn", isReverse: true },
          { id: "m_sn3", traitKey: "sn", isReverse: false },
          { id: "m_sn4", traitKey: "sn", isReverse: true },
        ],
      },
      {
        id: "mbti_step_3",
        questions: [
          { id: "m_tf1", traitKey: "tf", isReverse: false },
          { id: "m_tf2", traitKey: "tf", isReverse: true },
          { id: "m_tf3", traitKey: "tf", isReverse: false },
          { id: "m_tf4", traitKey: "tf", isReverse: true },
        ],
      },
      {
        id: "mbti_step_4",
        questions: [
          { id: "m_jp1", traitKey: "jp", isReverse: false },
          { id: "m_jp2", traitKey: "jp", isReverse: true },
          { id: "m_jp3", traitKey: "jp", isReverse: false },
          { id: "m_jp4", traitKey: "jp", isReverse: true },
        ],
      },
    ],
  };

  const EXPECTED_MBTI_TYPES = [
    "INTJ", "INTP", "ENTJ", "ENTP",
    "INFJ", "INFP", "ENFJ", "ENFP",
    "ISTJ", "ISFJ", "ESTJ", "ESFJ",
    "ISTP", "ISFP", "ESTP", "ESFP",
  ];

  let testedTypes = 0;
  for (const code of EXPECTED_MBTI_TYPES) {
    const [eOrI, sOrN, tOrF, jOrP] = code.split("");
    const wantFirst = {
      ei: eOrI === "E",
      sn: sOrN === "S",
      tf: tOrF === "T",
      jp: jOrP === "J",
    };

    const mbtiAnswers = {};
    for (const step of mbtiSchema.steps) {
      for (const q of step.questions) {
        const leanFirst = wantFirst[q.traitKey];
        mbtiAnswers[q.id] = leanFirst
          ? (q.isReverse ? 1 : 5)
          : (q.isReverse ? 5 : 1);
      }
    }

    const res = calculatePsychometrics(mbtiSchema, mbtiAnswers);
    assert.strictEqual(res.testType, "mbti_16");
    assert.strictEqual(res.primaryMetricValue, code, `Expected MBTI code ${code}, got ${res.primaryMetricValue}`);
    assert(res.archetypeTitle.includes(`(${code})`), `Archetype title must include (${code}): ${res.archetypeTitle}`);
    assert(res.archetypeSubtitle.includes("WhatKind"), `Result subtitle must include WhatKind pun for ${code}`);
    assertRichNarrative(res, `MBTI ${code}`);
    testedTypes++;
  }
  assert.strictEqual(testedTypes, 16, "Must verify all 16 MBTI personality types");

  // Exact-50% symmetric tie-break & non-clamped 50% display against real 32-item MBTI_16_SCHEMA
  const mbtiSeed = SEED_SCHEMAS.MBTI_16_SCHEMA;
  for (const constVal of [1, 2, 3, 4, 5, null]) {
    const constAns = {};
    if (constVal !== null) {
      for (const s of mbtiSeed.steps) {
        for (const q of s.questions) constAns[q.id] = constVal;
      }
    }
    const tieRes = calculatePsychometrics(mbtiSeed, constAns);
    assert.strictEqual(
      tieRes.primaryMetricValue,
      "ENTP",
      `Exact 50% constant (${constVal}) tie must resolve symmetrically to ENTP, got ${tieRes.primaryMetricValue}`
    );
    for (const tr of tieRes.traits) {
      assert.strictEqual(tr.score, 50, `Constant (${constVal}) axis ${tr.key} must score 50%`);
    }
    assert(
      tieRes.detailedAnalysis.includes("at 50%"),
      `Constant (${constVal}) detailedAnalysis must display honest 50% without clamping`
    );
    assert(
      !tieRes.detailedAnalysis.includes("at 51%"),
      `Constant (${constVal}) detailedAnalysis must NOT clamp 50% to 51%`
    );
  }

  // Weighted core-item subscore tie-breaking when raw axis average is exactly 3.0 (50%)
  const tieCoreFirst = {};
  const tieCoreSecond = {};
  for (const s of mbtiSeed.steps) {
    for (const q of s.questions) {
      tieCoreFirst[q.id] = 3;
      tieCoreSecond[q.id] = 3;
    }
  }
  // ei1, ei3 are 1.25x core tie-break items; ei5, ei7 are 1.0x items -> sum remains 24 (score=50)
  tieCoreFirst.q_mbti_ei1 = 5;
  tieCoreFirst.q_mbti_ei3 = 5;
  tieCoreFirst.q_mbti_ei5 = 1;
  tieCoreFirst.q_mbti_ei7 = 1;
  const resCoreFirst = calculatePsychometrics(mbtiSeed, tieCoreFirst);
  assert.strictEqual(resCoreFirst.traits.find((t) => t.key === "ei").score, 50);
  assert.strictEqual(resCoreFirst.primaryMetricValue[0], "E", "Positive core-item tie-break must pick E at 50%");

  tieCoreSecond.q_mbti_ei1 = 1;
  tieCoreSecond.q_mbti_ei3 = 1;
  tieCoreSecond.q_mbti_ei5 = 5;
  tieCoreSecond.q_mbti_ei7 = 5;
  const resCoreSecond = calculatePsychometrics(mbtiSeed, tieCoreSecond);
  assert.strictEqual(resCoreSecond.traits.find((t) => t.key === "ei").score, 50);
  assert.strictEqual(resCoreSecond.primaryMetricValue[0], "I", "Negative core-item tie-break must pick I at 50%");

  console.log("✔ Verified reverse-keyed scoring, all 16 MBTI archetypes, & exact-50% symmetric tie-break");
}

// Legacy Big Five compatibility check (brief)
{
  const traits = ["openness", "conscientiousness", "extraversion", "agreeableness", "emotional_stability"];
  const bfiSchema = {
    testType: "big_five",
    steps: [
      {
        id: "step_1",
        questions: [
          { id: "bo1", traitKey: "openness", isReverse: false },
          { id: "bc1", traitKey: "conscientiousness", isReverse: false },
          { id: "be1", traitKey: "extraversion", isReverse: false },
          { id: "ba1", traitKey: "agreeableness", isReverse: true },
          { id: "bn1", traitKey: "emotional_stability", isReverse: true },
          { id: "bo2", traitKey: "openness", isReverse: true },
        ],
      },
      {
        id: "step_2",
        questions: [
          { id: "ba2", traitKey: "agreeableness", isReverse: false },
          { id: "bn2", traitKey: "emotional_stability", isReverse: false },
          { id: "bo3", traitKey: "openness", isReverse: false },
          { id: "bc2", traitKey: "conscientiousness", isReverse: true },
          { id: "be2", traitKey: "extraversion", isReverse: true },
          { id: "ba3", traitKey: "agreeableness", isReverse: true },
        ],
      },
      {
        id: "step_3",
        questions: [
          { id: "bc3", traitKey: "conscientiousness", isReverse: false },
          { id: "be3", traitKey: "extraversion", isReverse: false },
          { id: "ba4", traitKey: "agreeableness", isReverse: false },
          { id: "bn3", traitKey: "emotional_stability", isReverse: true },
          { id: "bo4", traitKey: "openness", isReverse: true },
          { id: "bc4", traitKey: "conscientiousness", isReverse: true },
        ],
      },
      {
        id: "step_4",
        questions: [
          { id: "bn4", traitKey: "emotional_stability", isReverse: false },
          { id: "bo5", traitKey: "openness", isReverse: false },
          { id: "bc5", traitKey: "conscientiousness", isReverse: false },
          { id: "be4", traitKey: "extraversion", isReverse: true },
          { id: "ba5", traitKey: "agreeableness", isReverse: true },
          { id: "bn5", traitKey: "emotional_stability", isReverse: true },
        ],
      },
      {
        id: "step_5",
        questions: [
          { id: "be5", traitKey: "extraversion", isReverse: false },
          { id: "ba6", traitKey: "agreeableness", isReverse: false },
          { id: "bn6", traitKey: "emotional_stability", isReverse: false },
          { id: "bo6", traitKey: "openness", isReverse: true },
          { id: "bc6", traitKey: "conscientiousness", isReverse: true },
          { id: "be6", traitKey: "extraversion", isReverse: true },
        ],
      },
    ],
  };

  // Test reverse scoring calculation directly via production calculatePsychometrics
  // Openness: 3 regular (5, 5, 4), 3 reverse (1, 2, 1 -> reversed: 5, 4, 5) => avg = 28/6 = 4.67 => 92%
  const highAnswers = {
    bo1: 5, bo3: 5, bo5: 4,
    bo2: 1, bo4: 2, bo6: 1,
  };
  const bfiResult = calculatePsychometrics(bfiSchema, highAnswers);
  const oTrait = bfiResult.traits.find((t) => t.key === "openness");
  assert.strictEqual(oTrait.score, 92, "High trait score with reverse items in calculatePsychometrics must equal 92%");
  assert.strictEqual(oTrait.level, "Very High");

  // Test Low Trait: 3 regular (1, 1, 2), 3 reverse (5, 4, 5 -> reversed: 1, 2, 1) => avg = 8/6 = 1.33 => 8%
  const lowAnswers = {
    bo1: 1, bo3: 1, bo5: 2,
    bo2: 5, bo4: 4, bo6: 5,
  };
  const bfiLowResult = calculatePsychometrics(bfiSchema, lowAnswers);
  const oLowTrait = bfiLowResult.traits.find((t) => t.key === "openness");
  assert.strictEqual(oLowTrait.score, 8, "Low trait score with reverse items must equal 8%");
  assert.strictEqual(oLowTrait.level, "Very Low");

  // Verify all 20 dominant/secondary permutations resolve to non-fallback archetypes
  const EXPECTED_TITLES = {
    openness_conscientiousness: "The Creative Planner",
    openness_extraversion: "The Lively Idea Maker",
    openness_agreeableness: "The Kind Dreamer",
    openness_emotional_stability: "The Calm Explorer",
    conscientiousness_openness: "The Organized Builder",
    conscientiousness_extraversion: "The Driven Leader",
    conscientiousness_agreeableness: "The Dependable Helper",
    conscientiousness_emotional_stability: "The Steady Rock",
    extraversion_openness: "The Bold Adventurer",
    extraversion_conscientiousness: "The Go-Getter",
    extraversion_agreeableness: "The Warm People-Person",
    extraversion_emotional_stability: "The Confident Spark",
    agreeableness_openness: "The Thoughtful Listener",
    agreeableness_conscientiousness: "The Caring Teammate",
    agreeableness_extraversion: "The Friendly Bridge-Builder",
    agreeableness_emotional_stability: "The Gentle Peacekeeper",
    emotional_stability_openness: "The Quiet Thinker",
    emotional_stability_conscientiousness: "The Unshakeable Worker",
    emotional_stability_extraversion: "The Calm Leader",
    emotional_stability_agreeableness: "The Peaceful Supporter",
  };

  let testedPermutations = 0;
  for (const dominant of traits) {
    for (const secondary of traits) {
      if (dominant !== secondary) {
        // Construct answers where dominant = 100%, secondary = 75%, others = 25%
        const permAnswers = {};
        for (const step of bfiSchema.steps) {
          for (const q of step.questions) {
            if (q.traitKey === dominant) {
              permAnswers[q.id] = q.isReverse ? 1 : 5; // 100%
            } else if (q.traitKey === secondary) {
              permAnswers[q.id] = q.isReverse ? 2 : 4; // 75%
            } else {
              permAnswers[q.id] = q.isReverse ? 4 : 2; // 25%
            }
          }
        }

        const res = calculatePsychometrics(bfiSchema, permAnswers);
        const pairKey = `${dominant}_${secondary}`;
        const expectedTitle = EXPECTED_TITLES[pairKey];
        assert.strictEqual(res.archetypeTitle, expectedTitle, `Archetype for ${pairKey} must be "${expectedTitle}" (got "${res.archetypeTitle}")`);
        assert(res.archetypeSubtitle.length > 10, `Subtitle must be rich description for ${pairKey}`);
        assert.strictEqual(res.primaryMetricValue, res.traits.find(t => t.key === dominant).name);
        testedPermutations++;
      }
    }
  }

  assert.strictEqual(testedPermutations, 20, "Must test exactly 20 non-fallback archetypes");
  console.log(`✔ Verified all 20 dominant/secondary archetype permutations via production calculatePsychometrics`);
  console.log(`✔ Big Five 30-item scoring with 50% reverse-keying integrity passed`);
}

// ============================================================================
// TEST 2: Calibrated 36-Item Cognitive IQ Assessment (SEM ±4 pts)
// ============================================================================
{
  console.log("\n--- TEST 2: Cognitive IQ 36-Item Calibrated Suite (SEM ±4 pts) ---");

  // Construct 36-puzzle schema with 4 sub-domains
  const iqSchema = {
    testType: "cognitive_iq",
    steps: [
      {
        id: "step_iq_1",
        questions: Array.from({ length: 36 }, (_, i) => {
          const traits = ["fluid_reasoning", "spatial_reasoning", "quantitative_logic", "verbal_deduction"];
          return {
            id: `q_iq_${i + 1}`,
            type: "cognitive_puzzle",
            traitKey: traits[i % 4],
            correctOptionId: "opt_correct",
          };
        }),
      },
    ],
  };

  // Helper to generate answers with R correct out of 36
  const makeIqAnswers = (correctCount) => {
    const ans = {};
    for (let i = 0; i < 36; i++) {
      ans[`q_iq_${i + 1}`] = i < correctCount ? "opt_correct" : "opt_wrong";
    }
    return ans;
  };

  // 1. Median Score: 18 / 36 (50%) => IQ 100
  const medRes = calculatePsychometrics(iqSchema, makeIqAnswers(18));
  assert.strictEqual(medRes.iqScore, 100, "50% accuracy must anchor to IQ 100");
  assert.strictEqual(medRes.sem, 4, "SEM must be 4 points");
  assert.strictEqual(medRes.confidenceInterval, "96 – 104");
  assert(medRes.percentile >= 49 && medRes.percentile <= 51, "Median percentile must be ~50%");
  assert(medRes.classification.includes("Average"), "100 IQ must classify as Average");

  // 2. Superior Score: 30 / 36 (83%) => IQ ~126
  const supRes = calculatePsychometrics(iqSchema, makeIqAnswers(30));
  assert(supRes.iqScore >= 125 && supRes.iqScore <= 128, `30/36 should yield ~126 IQ (got ${supRes.iqScore})`);
  assert(supRes.percentile >= 94, "High IQ must be >= 94th percentile");
  assert(supRes.classification.includes("Well Above Average"));

  // 3. Ceiling Score: 36 / 36 (100%) => IQ 144
  const maxRes = calculatePsychometrics(iqSchema, makeIqAnswers(36));
  assert.strictEqual(maxRes.iqScore, 144, "36/36 must equal test ceiling IQ 144");
  assert(maxRes.percentile >= 99.5, "Ceiling percentile must be >= 99.5th");
  assert(maxRes.classification.includes("Far Above Average"));

  // 4. Low Bound: 0 / 36 (0%) => IQ 65
  const minRes = calculatePsychometrics(iqSchema, makeIqAnswers(0));
  assert.strictEqual(minRes.iqScore, 65, "0/36 must yield baseline IQ 65");
  assert(minRes.percentile <= 2);

  assertRichNarrative(medRes, "Cognitive IQ Median");
  assertRichNarrative(supRes, "Cognitive IQ Superior");
  assertRichNarrative(maxRes, "Cognitive IQ Ceiling");
  assertRichNarrative(minRes, "Cognitive IQ Low Bound");

  // Direct verification on prisma/seed.ts COGNITIVE_IQ_SCHEMA: exact 9/36 per opt_a..opt_d
  const iqSeed = SEED_SCHEMAS.COGNITIVE_IQ_SCHEMA;
  const iqSeedQuestions = iqSeed.steps.flatMap((s) => s.questions);
  assert.strictEqual(iqSeedQuestions.length, 36, "Seed IQ schema must have 36 questions");
  const slotCounts = { opt_a: 0, opt_b: 0, opt_c: 0, opt_d: 0 };
  for (const q of iqSeedQuestions) {
    assert(q.correctOptionId in slotCounts, `Unexpected IQ correctOptionId: ${q.correctOptionId}`);
    slotCounts[q.correctOptionId]++;
  }
  assert.deepStrictEqual(
    slotCounts,
    { opt_a: 9, opt_b: 9, opt_c: 9, opt_d: 9 },
    "Cognitive IQ correct keys must be balanced exactly 9/36 per opt_a..opt_d"
  );
  for (const optId of ["opt_a", "opt_b", "opt_c", "opt_d"]) {
    const straightAnswers = {};
    for (const q of iqSeedQuestions) straightAnswers[q.id] = optId;
    const straightRes = calculatePsychometrics(iqSeed, straightAnswers);
    assert.strictEqual(straightRes.iqScore, 75, `Straight-lining ${optId} (9/36) must yield IQ 75, got ${straightRes.iqScore}`);
    assert(
      straightRes.detailedAnalysis.includes("(9/36 total puzzles solved)"),
      `Straight-lining ${optId} must solve exactly 9/36 puzzles`
    );
  }
  const q1 = iqSeedQuestions.find((q) => q.id === "q_iq_1");
  const q1Correct = q1.options.find((o) => o.id === q1.correctOptionId);
  assert(
    q1Correct.label.includes("Full Solid Circle") &&
      !q1.puzzleClue.includes("Full Solid Circle") &&
      !q1.puzzleClue.includes("3/4") &&
      !q1Correct.label.includes("4/4"),
    "q_iq_1 must progress to Full Solid Circle without leaking fraction labels"
  );
  const q11 = iqSeedQuestions.find((q) => q.id === "q_iq_11");
  assert(!q11.puzzleClue.includes("(+11)"), "q_iq_11 puzzleClue must not leak (+11)");
  const q12 = iqSeedQuestions.find((q) => q.id === "q_iq_12");
  assert(!q12.puzzleClue.includes("(+2)"), "q_iq_12 puzzleClue must not leak (+2)");
  const q28 = iqSeedQuestions.find((q) => q.id === "q_iq_28");
  assert(!q28.description.includes("16"), "q_iq_28 description must not leak the answer 16");
  const q32 = iqSeedQuestions.find((q) => q.id === "q_iq_32");
  assert(!q32.puzzleClue.includes("(+7)"), "q_iq_32 puzzleClue must not leak (+7)");
  const q36 = iqSeedQuestions.find((q) => q.id === "q_iq_36");
  const q36Correct = q36.options.find((o) => o.id === q36.correctOptionId);
  assert(!q36.puzzleClue.includes(q36Correct.label), "q_iq_36 puzzleClue must not contain the exact correct option label verbatim");

  console.log(`✔ Calibrated 36-item IQ & balanced 9/36 option slots verified (Median: IQ ${medRes.iqScore} ± ${medRes.sem}, Superior: IQ ${supRes.iqScore} ± ${supRes.sem}, Ceiling: IQ ${maxRes.iqScore} ± ${maxRes.sem})`);
}

// ============================================================================
// TEST 3: Moral Alignment 24-Item Assessment & 9-Quadrant Resolution
// ============================================================================
{
  console.log("\n--- TEST 3: Moral Alignment 24-Item Suite & 9 Quadrant Grid ---");

  // Construct 24-item Moral Alignment schema (4 stages x 6 items: 3 order, 3 morality, 50% reverse)
  const moralSchema = {
    testType: "moral_alignment",
    steps: Array.from({ length: 4 }, (_, stageIdx) => ({
      id: `stage_${stageIdx + 1}`,
      questions: [
        { id: `qo_${stageIdx}_1`, traitKey: "order", isReverse: false },
        { id: `qo_${stageIdx}_2`, traitKey: "order", isReverse: true },
        { id: `qo_${stageIdx}_3`, traitKey: "order", isReverse: stageIdx % 2 === 1 },
        { id: `qm_${stageIdx}_1`, traitKey: "morality", isReverse: false },
        { id: `qm_${stageIdx}_2`, traitKey: "morality", isReverse: true },
        { id: `qm_${stageIdx}_3`, traitKey: "morality", isReverse: stageIdx % 2 === 0 },
      ],
    })),
  };

  // Helper to generate answers for target order and morality percentages
  // 1-5 scale: val = 1 + (target / 100) * 4
  const makeMoralAnswers = (orderTarget, moralityTarget) => {
    const orderVal = 1 + (orderTarget / 100) * 4;
    const moralityVal = 1 + (moralityTarget / 100) * 4;
    const ans = {};
    for (const step of moralSchema.steps) {
      for (const q of step.questions) {
        if (q.traitKey === "order") {
          ans[q.id] = q.isReverse ? 6 - orderVal : orderVal;
        } else if (q.traitKey === "morality") {
          ans[q.id] = q.isReverse ? 6 - moralityVal : moralityVal;
        }
      }
    }
    return ans;
  };

  // Test all 9 quadrants through calculatePsychometrics
  const QUADRANT_TESTS = [
    { order: 85, morality: 85, expectedTitle: "Rule-Following & Kind (Lawful Good)", subtitleKeyword: "The Honest Helper" },
    { order: 50, morality: 85, expectedTitle: "Balanced & Kind (Neutral Good)", subtitleKeyword: "The Caring Giver" },
    { order: 25, morality: 85, expectedTitle: "Free-Spirited & Kind (Chaotic Good)", subtitleKeyword: "The Kind Rebel" },
    { order: 85, morality: 50, expectedTitle: "Rule-Following & Neutral (Lawful Neutral)", subtitleKeyword: "The Fair Judge" },
    { order: 50, morality: 50, expectedTitle: "Balanced Middle Ground (True Neutral)", subtitleKeyword: "The Practical Balancer" },
    { order: 25, morality: 50, expectedTitle: "Free-Spirited & Neutral (Chaotic Neutral)", subtitleKeyword: "The Free Spirit" },
    { order: 85, morality: 20, expectedTitle: "Rule-Following & Self-First (Lawful Evil)", subtitleKeyword: "The Strict Controller" },
    { order: 50, morality: 20, expectedTitle: "Practical & Self-First (Neutral Evil)", subtitleKeyword: "The Self-First Opportunist" },
    { order: 20, morality: 20, expectedTitle: "Rule-Breaking & Self-First (Chaotic Evil)", subtitleKeyword: "The Reckless Rule-Breaker" },
  ];

  for (const t of QUADRANT_TESTS) {
    const res = calculatePsychometrics(moralSchema, makeMoralAnswers(t.order, t.morality));
    assert.strictEqual(res.archetypeTitle, t.expectedTitle, `Expected "${t.expectedTitle}", got "${res.archetypeTitle}"`);
    assert(res.archetypeSubtitle.includes(t.subtitleKeyword), `Subtitle for "${t.expectedTitle}" must include "${t.subtitleKeyword}"`);
    assert(
      /^Order \d+% · Good \d+%$/.test(res.primaryMetricValue),
      `Moral Alignment primaryMetricValue must match "Order X% · Good Y%" (got "${res.primaryMetricValue}")`
    );
    assertRichNarrative(res, `Moral Alignment ${t.expectedTitle}`);
  }

  // Threshold Boundary Verifications: <=43, 44-56, >=57
  const b1 = calculatePsychometrics(moralSchema, makeMoralAnswers(43, 43));
  assert.strictEqual(b1.archetypeTitle, "Rule-Breaking & Self-First (Chaotic Evil)", "Boundary (43, 43) must resolve to Chaotic Evil");

  const b2 = calculatePsychometrics(moralSchema, makeMoralAnswers(44, 44));
  assert.strictEqual(b2.archetypeTitle, "Balanced Middle Ground (True Neutral)", "Boundary (44, 44) must resolve to True Neutral");

  const b3 = calculatePsychometrics(moralSchema, makeMoralAnswers(56, 56));
  assert.strictEqual(b3.archetypeTitle, "Balanced Middle Ground (True Neutral)", "Boundary (56, 56) must resolve to True Neutral");

  const b4 = calculatePsychometrics(moralSchema, makeMoralAnswers(57, 57));
  assert.strictEqual(b4.archetypeTitle, "Rule-Following & Kind (Lawful Good)", "Boundary (57, 57) must resolve to Lawful Good");

  const b5 = calculatePsychometrics(moralSchema, makeMoralAnswers(57, 43));
  assert.strictEqual(b5.archetypeTitle, "Rule-Following & Self-First (Lawful Evil)", "Boundary (57, 43) must resolve to Lawful Evil (The Strict Controller)");

  const b6 = calculatePsychometrics(moralSchema, makeMoralAnswers(43, 57));
  assert.strictEqual(b6.archetypeTitle, "Free-Spirited & Kind (Chaotic Good)", "Boundary (43, 57) must resolve to Chaotic Good");

  // Verify MoralCartesianGrid activeQuadrant synchronization logic (<=43, 44-56, >=57)
  const resolveGridActiveQuadrant = (orderScore, moralScore, alignmentTitle) => {
    const NINE_ALIGNMENTS = [
      { id: "cg", name: "Free-Spirited & Kind (Chaotic Good)", shortCode: "CG" },
      { id: "ng", name: "Balanced & Kind (Neutral Good)", shortCode: "NG" },
      { id: "lg", name: "Rule-Following & Kind (Lawful Good)", shortCode: "LG" },
      { id: "cn", name: "Free-Spirited & Neutral (Chaotic Neutral)", shortCode: "CN" },
      { id: "tn", name: "Balanced Middle Ground (True Neutral)", shortCode: "TN" },
      { id: "ln", name: "Rule-Following & Neutral (Lawful Neutral)", shortCode: "LN" },
      { id: "ce", name: "Rule-Breaking & Self-First (Chaotic Evil)", shortCode: "CE" },
      { id: "ne", name: "Practical & Self-First (Neutral Evil)", shortCode: "NE" },
      { id: "le", name: "Rule-Following & Self-First (Lawful Evil)", shortCode: "LE" },
    ];
    if (alignmentTitle) {
      const normalizedTitle = alignmentTitle.trim().toLowerCase();
      const match = NINE_ALIGNMENTS.find(
        (q) =>
          q.name.toLowerCase() === normalizedTitle ||
          normalizedTitle.includes(`(${q.name.toLowerCase()})`) ||
          q.shortCode.toLowerCase() === normalizedTitle
      );
      if (match) return match.name;
    }
    const lawChar = orderScore >= 57 ? "l" : orderScore <= 43 ? "c" : "n";
    const moralChar = moralScore >= 57 ? "g" : moralScore <= 43 ? "e" : "n";
    const targetId = lawChar === "n" && moralChar === "n" ? "tn" : `${lawChar}${moralChar}`;
    return (NINE_ALIGNMENTS.find((q) => q.id === targetId) || NINE_ALIGNMENTS[4]).name;
  };

  assert.strictEqual(resolveGridActiveQuadrant(57, 57), "Rule-Following & Kind (Lawful Good)", "Grid at (57, 57) must resolve to Lawful Good");
  assert.strictEqual(resolveGridActiveQuadrant(43, 43), "Rule-Breaking & Self-First (Chaotic Evil)", "Grid at (43, 43) must resolve to Chaotic Evil");
  assert.strictEqual(resolveGridActiveQuadrant(57, 43), "Rule-Following & Self-First (Lawful Evil)", "Grid at (57, 43) must resolve to Lawful Evil");
  assert.strictEqual(resolveGridActiveQuadrant(43, 57), "Free-Spirited & Kind (Chaotic Good)", "Grid at (43, 57) must resolve to Chaotic Good");
  assert.strictEqual(resolveGridActiveQuadrant(50, 50), "Balanced Middle Ground (True Neutral)", "Grid at (50, 50) must resolve to True Neutral");
  assert.strictEqual(resolveGridActiveQuadrant(56, 44), "Balanced Middle Ground (True Neutral)", "Grid at (56, 44) must resolve to True Neutral");
  assert.strictEqual(resolveGridActiveQuadrant(57, 43, "Rule-Following & Self-First (Lawful Evil)"), "Rule-Following & Self-First (Lawful Evil)", "Grid with alignmentTitle must resolve Lawful Evil");

  // Legacy Schema Key Backward-Compatibility Test (lawful_chaotic, good_evil)
  const legacySchema = {
    testType: "moral_alignment",
    steps: [
      {
        id: "leg_1",
        questions: [
          { id: "lq1", traitKey: "lawful_chaotic", isReverse: false },
          { id: "lq2", traitKey: "good_evil", isReverse: false },
        ],
      },
    ],
  };
  const legRes = calculatePsychometrics(legacySchema, { lq1: 5, lq2: 1 });
  assert.strictEqual(legRes.archetypeTitle, "Rule-Following & Self-First (Lawful Evil)", "Legacy keys must resolve accurately");

  console.log(`✔ All 9 Moral Alignment archetypes resolved with unique titles & distinct evil profiles`);
  console.log(`✔ Synchronized boundary thresholds (<=43, 44-56, >=57) & legacy key backward-compatibility verified`);
}

// ============================================================================
// TEST 4: Dark Triad 27-Item SD3 & 9-Vector Elevation Typology Matrix
// ============================================================================
{
  console.log("\n--- TEST 4: Dark Triad 27-Item SD3 & 9-Vector Typology Matrix ---");

  // Construct 27-item Dark Triad schema (3 stages x 9 items: 3 per trait interleaved, 1 rev per trait per step)
  const traits = ["machiavellianism", "narcissism", "psychopathy"];
  const dtSchema = {
    testType: "dark_triad",
    steps: Array.from({ length: 3 }, (_, stageIdx) => ({
      id: `dt_stage_${stageIdx + 1}`,
      questions: [
        { id: `dt_m_${stageIdx}_1`, traitKey: "machiavellianism", isReverse: false },
        { id: `dt_n_${stageIdx}_1`, traitKey: "narcissism", isReverse: false },
        { id: `dt_p_${stageIdx}_1`, traitKey: "psychopathy", isReverse: false },
        { id: `dt_m_${stageIdx}_2`, traitKey: "machiavellianism", isReverse: false },
        { id: `dt_n_${stageIdx}_2`, traitKey: "narcissism", isReverse: false },
        { id: `dt_p_${stageIdx}_2`, traitKey: "psychopathy", isReverse: false },
        { id: `dt_m_${stageIdx}_3`, traitKey: "machiavellianism", isReverse: true },
        { id: `dt_n_${stageIdx}_3`, traitKey: "narcissism", isReverse: true },
        { id: `dt_p_${stageIdx}_3`, traitKey: "psychopathy", isReverse: true },
      ],
    })),
  };

  const makeDtAnswers = (mTarget, nTarget, pTarget) => {
    const mVal = 1 + (mTarget / 100) * 4;
    const nVal = 1 + (nTarget / 100) * 4;
    const pVal = 1 + (pTarget / 100) * 4;
    const ans = {};
    for (const step of dtSchema.steps) {
      for (const q of step.questions) {
        if (q.traitKey === "machiavellianism") ans[q.id] = q.isReverse ? 6 - mVal : mVal;
        if (q.traitKey === "narcissism") ans[q.id] = q.isReverse ? 6 - nVal : nVal;
        if (q.traitKey === "psychopathy") ans[q.id] = q.isReverse ? 6 - pVal : pVal;
      }
    }
    return ans;
  };

  // Test all 9 vectors through production calculatePsychometrics
  const TYPOLOGY_TESTS = [
    { m: 75, n: 70, p: 68, expectedTitle: "The Bold Power-Seeker" },
    { m: 72, n: 65, p: 40, expectedTitle: "The Ambitious Strategist" },
    { m: 70, n: 42, p: 65, expectedTitle: "The Cold Tactician" },
    { m: 45, n: 68, p: 64, expectedTitle: "The Fearless Attention-Seeker" },
    { m: 70, n: 45, p: 38, expectedTitle: "The Quiet Planner" },
    { m: 42, n: 72, p: 38, expectedTitle: "The Spotlight Seeker" },
    { m: 38, n: 42, p: 70, expectedTitle: "The Fearless Rule-Bender" },
    { m: 25, n: 30, p: 20, expectedTitle: "The Open & Caring Helper" },
    { m: 50, n: 50, p: 42, expectedTitle: "The Balanced Realist" },
  ];

  for (const t of TYPOLOGY_TESTS) {
    const res = calculatePsychometrics(dtSchema, makeDtAnswers(t.m, t.n, t.p));
    assert.strictEqual(res.archetypeTitle, t.expectedTitle, `Expected "${t.expectedTitle}", got "${res.archetypeTitle}"`);
    assert(res.archetypeSubtitle.length > 10, "Subtitle must be present");
    assertRichNarrative(res, `Dark Triad ${t.expectedTitle}`);
  }

  // Exact Elevation Threshold Verification (Elevated >= 58%, Low <= 40%)
  const bLow = calculatePsychometrics(dtSchema, makeDtAnswers(40, 40, 40));
  assert.strictEqual(bLow.archetypeTitle, "The Open & Caring Helper", "Scores of (40, 40, 40) must be The Open & Caring Helper");

  const bMid = calculatePsychometrics(dtSchema, makeDtAnswers(41, 41, 41));
  assert.strictEqual(bMid.archetypeTitle, "The Balanced Realist", "Scores of (41, 41, 41) must be The Balanced Realist");

  const bPreElevated = calculatePsychometrics(dtSchema, makeDtAnswers(57, 57, 57));
  assert.strictEqual(bPreElevated.archetypeTitle, "The Balanced Realist", "Scores of (57, 57, 57) must be The Balanced Realist");

  const bSingleElevated = calculatePsychometrics(dtSchema, makeDtAnswers(58, 50, 50));
  assert.strictEqual(bSingleElevated.archetypeTitle, "The Quiet Planner", "Mach 58% with others <58 must be The Quiet Planner");

  const bAllElevated = calculatePsychometrics(dtSchema, makeDtAnswers(58, 58, 58));
  assert.strictEqual(bAllElevated.archetypeTitle, "The Bold Power-Seeker", "Scores of (58, 58, 58) must be The Bold Power-Seeker");

  // Verify prisma/seed.ts DARK_TRIAD_SCHEMA has 5 forward / 4 reverse items per trait
  const dtSeedQs = SEED_SCHEMAS.DARK_TRIAD_SCHEMA.steps.flatMap((s) => s.questions);
  for (const t of traits) {
    const tqs = dtSeedQs.filter((q) => q.traitKey === t);
    assert.strictEqual(tqs.length, 9, `Dark Triad ${t} must have 9 items`);
    assert.strictEqual(tqs.filter((q) => q.isReverse === true).length, 4, `Dark Triad ${t} must have 4 reverse items (5 fwd / 4 rev)`);
  }

  console.log(`✔ All 9 vectors in the Dark Triad Elevation Typology Matrix verified via production calculatePsychometrics`);
  console.log(`✔ SD3 5 fwd / 4 rev keying & calibrated threshold bounds (<=40 / >=58) verified`);
}

// ============================================================================
// TEST 5: Live Database Schema Verification (Neon PostgreSQL)
// ============================================================================
{
  console.log("\n--- TEST 5: Live Database Campaign Schemas & Fast-Forward Validation ---");
  const prisma = new PrismaClient();

  try {
    const campaigns = await prisma.campaign.findMany({ where: { isActive: true } });
    const slugMap = new Map(campaigns.map((c) => [c.slug, JSON.parse(c.schemaJson)]));

    const coreSlugs = [
      "mbti-16-personality",
      "cognitive-iq-assessment",
      "moral-alignment",
      "dark-triad-traits",
      "harry-potter-character",
    ];
    for (const slug of coreSlugs) {
      assert(slugMap.has(slug), `Campaign "${slug}" must exist and be active in DB`);
    }

    // Verify DB schemas match prisma/seed.ts 100%
    assert.deepStrictEqual(slugMap.get("mbti-16-personality"), SEED_SCHEMAS.MBTI_16_SCHEMA, "DB MBTI schema must match prisma/seed.ts");
    assert.deepStrictEqual(slugMap.get("cognitive-iq-assessment"), SEED_SCHEMAS.COGNITIVE_IQ_SCHEMA, "DB IQ schema must match prisma/seed.ts");
    assert.deepStrictEqual(slugMap.get("moral-alignment"), SEED_SCHEMAS.MORAL_ALIGNMENT_SCHEMA, "DB Moral schema must match prisma/seed.ts");
    assert.deepStrictEqual(slugMap.get("dark-triad-traits"), SEED_SCHEMAS.DARK_TRIAD_SCHEMA, "DB Dark Triad schema must match prisma/seed.ts");
    assert.deepStrictEqual(slugMap.get("harry-potter-character"), SEED_SCHEMAS.HARRY_POTTER_SCHEMA, "DB HP schema must match prisma/seed.ts");

    // 1. MBTI 16 Personalities Campaign
    const mbtiDb = slugMap.get("mbti-16-personality");
    assert(mbtiDb, "mbti-16-personality campaign must exist in DB");
    assert.strictEqual(mbtiDb.testType, "mbti_16");
    assert.strictEqual(mbtiDb.steps.length, 4, "MBTI 16 must have 4 steps");
    const mbtiQCount = mbtiDb.steps.reduce((acc, s) => acc + s.questions.length, 0);
    assert.strictEqual(mbtiQCount, 32, "MBTI 16 must have exactly 32 questions");
    const mbtiRevCount = mbtiDb.steps.flatMap(s => s.questions).filter(q => q.isReverse).length;
    assert.strictEqual(mbtiRevCount, 16, "MBTI 16 must have exactly 16 reverse-keyed items (50%)");

    // 2. Cognitive IQ Campaign
    const iqDb = slugMap.get("cognitive-iq-assessment");
    assert(iqDb, "cognitive-iq-assessment campaign must exist in DB");
    assert.strictEqual(iqDb.testType, "cognitive_iq");
    assert.strictEqual(iqDb.steps.length, 4, "IQ must have 4 steps");
    const iqQCount = iqDb.steps.reduce((acc, s) => acc + s.questions.length, 0);
    assert.strictEqual(iqQCount, 36, "Cognitive IQ must have exactly 36 questions");
    const iqDbSlots = { opt_a: 0, opt_b: 0, opt_c: 0, opt_d: 0 };
    for (const q of iqDb.steps.flatMap((s) => s.questions)) iqDbSlots[q.correctOptionId]++;
    assert.deepStrictEqual(iqDbSlots, { opt_a: 9, opt_b: 9, opt_c: 9, opt_d: 9 }, "DB IQ keys must be 9/36 per slot");

    // 3. Moral Alignment Campaign
    const moralDb = slugMap.get("moral-alignment");
    assert(moralDb, "moral-alignment campaign must exist in DB");
    assert.strictEqual(moralDb.testType, "moral_alignment");
    assert.strictEqual(moralDb.steps.length, 4, "Moral alignment must have 4 stages");
    const moralQCount = moralDb.steps.reduce((acc, s) => acc + s.questions.length, 0);
    assert.strictEqual(moralQCount, 24, "Moral alignment must have exactly 24 questions");
    const orderItems = moralDb.steps.flatMap(s => s.questions).filter(q => q.traitKey === "order");
    const moralItems = moralDb.steps.flatMap(s => s.questions).filter(q => q.traitKey === "morality");
    assert.strictEqual(orderItems.length, 12, "Must have 12 order questions");
    assert.strictEqual(moralItems.length, 12, "Must have 12 morality questions");

    // 4. Dark Triad Campaign
    const dtDb = slugMap.get("dark-triad-traits");
    assert(dtDb, "dark-triad-traits campaign must exist in DB");
    assert.strictEqual(dtDb.testType, "dark_triad");
    assert.strictEqual(dtDb.steps.length, 3, "Dark Triad must have 3 stages");
    const dtQCount = dtDb.steps.reduce((acc, s) => acc + s.questions.length, 0);
    assert.strictEqual(dtQCount, 27, "Dark Triad must have exactly 27 questions");
    const machItems = dtDb.steps.flatMap(s => s.questions).filter(q => q.traitKey === "machiavellianism");
    const narcItems = dtDb.steps.flatMap(s => s.questions).filter(q => q.traitKey === "narcissism");
    const psychItems = dtDb.steps.flatMap(s => s.questions).filter(q => q.traitKey === "psychopathy");
    assert.strictEqual(machItems.length, 9, "Must have 9 Machiavellianism items");
    assert.strictEqual(narcItems.length, 9, "Must have 9 Narcissism items");
    assert.strictEqual(psychItems.length, 9, "Must have 9 Psychopathy items");
    assert.strictEqual(machItems.filter(q => q.isReverse === true).length, 4, "Must have 4 reverse Machiavellianism items");
    assert.strictEqual(narcItems.filter(q => q.isReverse === true).length, 4, "Must have 4 reverse Narcissism items");
    assert.strictEqual(psychItems.filter(q => q.isReverse === true).length, 4, "Must have 4 reverse Psychopathy items");

    console.log(`✔ Verified all 5 live database campaigns match prisma/seed.ts (32 MBTI-16, 36 IQ, 24 Moral, 27 SD3, 36 HP)`);

    // 5. Test Fast-Forward Immediate Results on all 4 live campaigns
    // MBTI 16 fast-forward -> INTJ (I: reverse, N: reverse, T: direct, J: direct)
    const mbtiFastAnswers = {};
    for (const s of mbtiDb.steps) {
      for (const q of s.questions) {
        if (q.traitKey === "ei") mbtiFastAnswers[q.id] = q.isReverse ? 5 : 1; // Introverted
        else if (q.traitKey === "sn") mbtiFastAnswers[q.id] = q.isReverse ? 5 : 1; // Intuitive
        else if (q.traitKey === "tf") mbtiFastAnswers[q.id] = q.isReverse ? 1 : 5; // Thinking
        else if (q.traitKey === "jp") mbtiFastAnswers[q.id] = q.isReverse ? 1 : 5; // Judging
      }
    }
    const mbtiFastRes = calculatePsychometrics(mbtiDb, mbtiFastAnswers);
    assert.strictEqual(mbtiFastRes.primaryMetricValue, "INTJ", "Fast-forward MBTI must yield INTJ");
    assert.strictEqual(mbtiFastRes.archetypeTitle, "The Architect (INTJ)", "Fast-forward MBTI must yield The Architect (INTJ)");
    assertRichNarrative(mbtiFastRes, "DB MBTI fast-forward");

    // Moral Alignment fast-forward
    const moralFastAnswers = {};
    for (const s of moralDb.steps) {
      for (const q of s.questions) {
        if (q.traitKey === "order") moralFastAnswers[q.id] = q.isReverse ? 1 : 5;
        else if (q.traitKey === "morality") moralFastAnswers[q.id] = q.isReverse ? 1 : 5;
      }
    }
    const moralFastRes = calculatePsychometrics(moralDb, moralFastAnswers);
    assert.strictEqual(moralFastRes.archetypeTitle, "Rule-Following & Kind (Lawful Good)", "Fast-forward Moral Alignment must yield Rule-Following & Kind (Lawful Good)");
    assert(
      /^Order \d+% · Good \d+%$/.test(moralFastRes.primaryMetricValue),
      `DB Moral fast-forward primaryMetricValue must match "Order X% · Good Y%" (got "${moralFastRes.primaryMetricValue}")`
    );
    assertRichNarrative(moralFastRes, "DB Moral fast-forward");

    // Dark Triad fast-forward
    const dtFastAnswers = {};
    for (const s of dtDb.steps) {
      for (const q of s.questions) {
        if (q.traitKey === "machiavellianism") dtFastAnswers[q.id] = q.isReverse ? 3 : 3;
        else if (q.traitKey === "narcissism") dtFastAnswers[q.id] = q.isReverse ? 3 : 3;
        else if (q.traitKey === "psychopathy") dtFastAnswers[q.id] = q.isReverse ? 4 : 3;
      }
    }
    const dtFastRes = calculatePsychometrics(dtDb, dtFastAnswers);
    assert.strictEqual(dtFastRes.archetypeTitle, "The Balanced Realist", "Fast-forward Dark Triad must yield The Balanced Realist");
    assertRichNarrative(dtFastRes, "DB Dark Triad fast-forward");

    // Cognitive IQ fast-forward (30/36 correct)
    const iqMissIndices = new Set([14, 23, 30, 32, 34, 35]);
    const iqFastAnswers = {};
    let pIdx = 0;
    for (const s of iqDb.steps) {
      for (const q of s.questions) {
        if (iqMissIndices.has(pIdx) && q.options && q.options.length > 1) {
          const distractor = q.options.find(opt => String(opt.id) !== String(q.correctOptionId));
          iqFastAnswers[q.id] = distractor ? distractor.id : q.correctOptionId;
        } else {
          iqFastAnswers[q.id] = q.correctOptionId || q.options?.[0]?.id || "opt_a";
        }
        pIdx++;
      }
    }
    const iqFastRes = calculatePsychometrics(iqDb, iqFastAnswers);
    assert(iqFastRes.iqScore >= 125 && iqFastRes.iqScore <= 128, `Fast-forward IQ must yield ~126 IQ (got ${iqFastRes.iqScore})`);
    assert.strictEqual(iqFastRes.archetypeTitle, "Sharp Pattern Builder");
    assertRichNarrative(iqFastRes, "DB Cognitive IQ fast-forward");

    // 5. Harry Potter Character Match DB Schema & Fast-Forward
    const hpDb = slugMap.get("harry-potter-character");
    assert(hpDb, "harry-potter-character campaign must exist in DB");
    assert.strictEqual(hpDb.testType, "harry_potter");
    assert.strictEqual(hpDb.category, "character");
    assert.strictEqual(hpDb.steps.length, 6, "Harry Potter quiz must have 6 steps");
    const hpQuestions = hpDb.steps.flatMap((s) => s.questions);
    assert.strictEqual(hpQuestions.length, 36, "Harry Potter quiz must have exactly 36 questions");
    const hpLikert = hpQuestions.filter((q) => q.type === "likert_5");
    const hpChoice = hpQuestions.filter((q) => q.type === "single_choice");
    assert.strictEqual(hpLikert.length, 24, "Must have 24 likert_5 items");
    assert.strictEqual(hpChoice.length, 12, "Must have 12 single_choice items");
    const hpRevCount = hpLikert.filter((q) => q.isReverse === true).length;
    assert.strictEqual(hpRevCount, 12, "Must have 12 reverse-keyed likert_5 items (50%)");
    for (const t of ["bravery", "wisdom", "ambition", "loyalty", "rebellion", "empathy_growth"]) {
      const tLikert = hpLikert.filter((q) => q.traitKey === t);
      assert.strictEqual(tLikert.length, 4, `HP trait ${t} must have 4 likert_5 items`);
      assert.strictEqual(tLikert.filter((q) => q.isReverse === true).length, 2, `HP trait ${t} must have 2 reverse items`);
    }
    for (const cq of hpChoice) {
      assert.strictEqual(cq.options?.length, 4, `Choice question ${cq.id} must have 4 options`);
      for (const opt of cq.options) {
        assert(opt.traitWeights && Object.keys(opt.traitWeights).length > 0, `Option ${cq.id}.${opt.id} must have traitWeights`);
      }
    }

    // Fast-forward simulation on live Harry Potter DB schema
    const hpTargets = { bravery: 4, wisdom: 5, ambition: 4, loyalty: 5, rebellion: 3, empathy_growth: 4 };
    const hpFastAnswers = {};
    for (const q of hpQuestions) {
      if (q.type === "likert_5") {
        const target = hpTargets[q.traitKey] ?? 4;
        hpFastAnswers[q.id] = q.isReverse ? 6 - target : target;
      } else if (q.type === "single_choice" && q.options?.length) {
        let bestOpt = q.options[0];
        let bestScore = -Infinity;
        for (const opt of q.options) {
          const w = opt.traitWeights || {};
          const score =
            (w.wisdom ?? 0) * 2 +
            (w.loyalty ?? 0) * 1.5 +
            (w.bravery ?? 0) * 1.2 +
            (w.empathy_growth ?? 0) * 1.2 +
            (w.ambition ?? 0) * 0.5;
          if (score > bestScore) {
            bestScore = score;
            bestOpt = opt;
          }
        }
        hpFastAnswers[q.id] = bestOpt.id;
      }
    }
    const hpFastRes = calculatePsychometrics(hpDb, hpFastAnswers);
    assert(hpFastRes && hpFastRes.characterMatch, "Fast-forward Harry Potter must return characterMatch");
    assert.strictEqual(hpFastRes.characterMatch.topMatches.length, 3, "Must return Top 3 matches");
    assert.strictEqual(hpFastRes.characterMatch.topMatch.name, "Remus Lupin", "Calibrated fast-forward must resolve to Remus Lupin");
    assertRichNarrative(hpFastRes, "DB Harry Potter fast-forward");

    // Verify Draco Malfoy & Hermione Granger (canon) are reachable on the real 36-question DB schema and Malfoid never appears
    const solveHpDbFor = (target) => {
      const ans = {};
      for (const q of hpQuestions) {
        if (q.type === "likert_5") {
          const clamped = Math.max(1, Math.min(5, Math.round(1 + (target[q.traitKey] / 100) * 4)));
          ans[q.id] = q.isReverse ? 6 - clamped : clamped;
        } else if (q.type === "single_choice" && q.options?.length) {
          let bestOpt = q.options[0], bestErr = Infinity;
          for (const opt of q.options) {
            let err = 0;
            for (const [k, w] of Object.entries(opt.traitWeights || {})) {
              err += Math.abs(((w + 2) / 4) * 100 - target[k]);
            }
            if (err < bestErr) { bestErr = err; bestOpt = opt; }
          }
          ans[q.id] = bestOpt.id;
        }
      }
      return calculatePsychometrics(hpDb, ans);
    };

    const hermioneDbRes = solveHpDbFor({ bravery: 78, wisdom: 98, ambition: 68, loyalty: 86, rebellion: 36, empathy_growth: 74 });
    assert.strictEqual(hermioneDbRes.characterMatch.topMatch.name, "Hermione Granger", "Canon Hermione Granger must be reachable on live 36-item DB schema");
    const dracoDbRes = solveHpDbFor({ bravery: 24, wisdom: 60, ambition: 95, loyalty: 40, rebellion: 42, empathy_growth: 20 });
    assert.strictEqual(dracoDbRes.characterMatch.topMatch.name, "Draco Malfoy", "Canon Draco Malfoy must be reachable on live 36-item DB schema");
    assert.strictEqual(dracoDbRes.characterMatch.topMatch.isCanon, true, "Draco Malfoy must be marked canon");
    assert(!JSON.stringify(dracoDbRes).toLowerCase().includes("malfoid"), "HP DB scoring result must never contain malfoid");
    assert(!JSON.stringify(dracoDbRes).toLowerCase().includes("non-canon"), "HP DB scoring result must never contain non-canon");

    console.log(`✔ Fast-forward instant results simulation passed for all 5 campaigns`);
  } finally {
    await prisma.$disconnect();
  }
}

// ============================================================================
// TEST 6: Harry Potter Character Match (All 14 Book-Canon Characters & Mixed Scoring)
// ============================================================================
{
  console.log("\n--- TEST 6: Harry Potter 14-Character Canon Roster, Reverse-Keying & traitWeights ---");

  // Mixed schema: 1 normal likert + 1 reverse likert + 1 single_choice per trait
  const hpTraits = ["bravery", "wisdom", "ambition", "loyalty", "rebellion", "empathy_growth"];
  const mixedSchema = {
    testType: "harry_potter",
    steps: [
      {
        id: "s1",
        questions: [
          { id: "lb", type: "likert_5", traitKey: "bravery", isReverse: false },
          { id: "lbr", type: "likert_5", traitKey: "bravery", isReverse: true },
          { id: "lw", type: "likert_5", traitKey: "wisdom", isReverse: false },
          { id: "lwr", type: "likert_5", traitKey: "wisdom", isReverse: true },
          { id: "la", type: "likert_5", traitKey: "ambition", isReverse: false },
          { id: "ll", type: "likert_5", traitKey: "loyalty", isReverse: false },
          { id: "lr", type: "likert_5", traitKey: "rebellion", isReverse: false },
          { id: "le", type: "likert_5", traitKey: "empathy_growth", isReverse: false },
          {
            id: "sc1",
            type: "single_choice",
            options: [
              { id: "opt_a", label: "A", traitWeights: { bravery: 2, wisdom: -2 } },
              { id: "opt_b", label: "B", traitWeights: { empathy_growth: 2, ambition: 1 } },
            ],
          },
        ],
      },
    ],
  };

  // Verify reverse-keying + single_choice traitWeights blending:
  // bravery: lb=5 (100), lbr=1 (rev->5 = 100), sc1=opt_a (+2 -> 100) => 100%
  // wisdom: lw=1 (0), lwr=5 (rev->1 = 0), sc1=opt_a (-2 -> 0) => 0%
  const blendRes = calculatePsychometrics(mixedSchema, { lb: 5, lbr: 1, lw: 1, lwr: 5, sc1: "opt_a" });
  assert.strictEqual(blendRes.traits.find((t) => t.key === "bravery").score, 100, "Mixed bravery must equal 100%");
  assert.strictEqual(blendRes.traits.find((t) => t.key === "wisdom").score, 0, "Mixed wisdom with reverse + -2 weight must equal 0%");

  // Verify empty answers edge case
  const emptyRes = calculatePsychometrics(mixedSchema, {});
  assert(emptyRes.characterMatch && emptyRes.characterMatch.topMatches.length === 3, "Empty answers must still return valid Top 3 matches");

  // Verify all 14 book-canon characters are uniquely reachable and Malfoid / non-canon never appear
  const TARGET_CHARACTERS = [
    { name: "Harry Potter", isCanon: true, vec: { bravery: 96, wisdom: 48, ambition: 42, loyalty: 92, rebellion: 82, empathy_growth: 80 } },
    { name: "Hermione Granger", isCanon: true, vec: { bravery: 78, wisdom: 98, ambition: 68, loyalty: 86, rebellion: 36, empathy_growth: 74 } },
    { name: "Ron Weasley", isCanon: true, vec: { bravery: 76, wisdom: 36, ambition: 44, loyalty: 96, rebellion: 60, empathy_growth: 68 } },
    { name: "Albus Dumbledore", isCanon: true, vec: { bravery: 74, wisdom: 98, ambition: 82, loyalty: 54, rebellion: 64, empathy_growth: 84 } },
    { name: "Severus Snape", isCanon: true, vec: { bravery: 82, wisdom: 90, ambition: 76, loyalty: 84, rebellion: 32, empathy_growth: 20 } },
    { name: "Draco Malfoy", isCanon: true, vec: { bravery: 24, wisdom: 60, ambition: 95, loyalty: 40, rebellion: 42, empathy_growth: 20 } },
    { name: "Luna Lovegood", isCanon: true, vec: { bravery: 68, wisdom: 80, ambition: 16, loyalty: 84, rebellion: 92, empathy_growth: 94 } },
    { name: "Neville Longbottom", isCanon: true, vec: { bravery: 86, wisdom: 44, ambition: 24, loyalty: 94, rebellion: 30, empathy_growth: 92 } },
    { name: "Sirius Black", isCanon: true, vec: { bravery: 92, wisdom: 50, ambition: 38, loyalty: 90, rebellion: 98, empathy_growth: 48 } },
    { name: "Ginny Weasley", isCanon: true, vec: { bravery: 92, wisdom: 42, ambition: 80, loyalty: 76, rebellion: 86, empathy_growth: 44 } },
    { name: "Remus Lupin", isCanon: true, vec: { bravery: 64, wisdom: 90, ambition: 22, loyalty: 82, rebellion: 38, empathy_growth: 96 } },
    { name: "Cedric Diggory", isCanon: true, vec: { bravery: 80, wisdom: 72, ambition: 64, loyalty: 92, rebellion: 16, empathy_growth: 88 } },
    { name: "Bellatrix Lestrange", isCanon: true, vec: { bravery: 88, wisdom: 42, ambition: 86, loyalty: 82, rebellion: 78, empathy_growth: 6 } },
    { name: "Tom Riddle (Lord Voldemort)", isCanon: true, vec: { bravery: 56, wisdom: 92, ambition: 99, loyalty: 8, rebellion: 84, empathy_growth: 5 } },
  ];

  assert.strictEqual(TARGET_CHARACTERS.length, 14, "Must test all 14 book-canon Harry Potter characters");

  const reachSchema = {
    testType: "harry_potter",
    steps: [
      {
        id: "r1",
        questions: hpTraits.map((t) => ({ id: `q_${t}`, type: "likert_5", traitKey: t })),
      },
    ],
  };

  for (const target of TARGET_CHARACTERS) {
    const ans = {};
    for (const t of hpTraits) {
      ans[`q_${t}`] = 1 + (target.vec[t] / 100) * 4;
    }
    const res = calculatePsychometrics(reachSchema, ans);
    assert.strictEqual(res.characterMatch.topMatch.name, target.name, `Expected ${target.name}, got ${res.characterMatch.topMatch.name}`);
    assert.strictEqual(res.characterMatch.topMatch.isCanon, true, `${target.name} canon flag must be true`);
    for (const match of res.characterMatch.topMatches) {
      assert.strictEqual(match.isCanon, true, `All topMatches for ${target.name} must be canon`);
    }
    const serialized = JSON.stringify(res).toLowerCase();
    assert(!serialized.includes("malfoid"), `${target.name} result must never mention malfoid`);
    assert(!serialized.includes("non-canon"), `${target.name} result must never mention non-canon`);
    assertRichNarrative(res, `HP ${target.name}`);
  }

  // Blended Euclidean + centered cosine shape alignment test:
  // Elevated-positive profile peaking in wisdom/ambition/empathy matches Dumbledore rather than flat centroid
  const shapeRes = calculatePsychometrics(reachSchema, {
    q_bravery: 1 + (78 / 100) * 4,
    q_wisdom: 1 + (98 / 100) * 4,
    q_ambition: 1 + (82 / 100) * 4,
    q_loyalty: 1 + (68 / 100) * 4,
    q_rebellion: 1 + (66 / 100) * 4,
    q_empathy_growth: 1 + (86 / 100) * 4,
  });
  assert.strictEqual(
    shapeRes.characterMatch.topMatch.name,
    "Albus Dumbledore",
    `Blended shape matching must pick Albus Dumbledore, got ${shapeRes.characterMatch.topMatch.name}`
  );

  console.log("✔ All 14 book-canon Harry Potter characters verified reachable & distinct (zero Malfoid)");
}

// ============================================================================
// TEST 7: 5,000-Trial Monte Carlo Distribution Gates (prisma/seed.ts Schemas)
// ============================================================================
{
  console.log("\n--- TEST 7: 5,000-Trial Deterministic Monte Carlo Distribution Gates ---");

  function makeRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const TRIALS = 5000;
  const rng = makeRng(20261207);

  // 1. MBTI 16 Personalities (32-item MBTI_16_SCHEMA)
  const mbtiQs = SEED_SCHEMAS.MBTI_16_SCHEMA.steps.flatMap((s) => s.questions);
  const mbtiCounts = {};
  const axisFirst = { ei: 0, sn: 0, tf: 0, jp: 0 };
  for (let i = 0; i < TRIALS; i++) {
    const ans = {};
    for (const q of mbtiQs) ans[q.id] = 1 + Math.floor(rng() * 5);
    const res = calculatePsychometrics(SEED_SCHEMAS.MBTI_16_SCHEMA, ans);
    const code = res.primaryMetricValue;
    mbtiCounts[code] = (mbtiCounts[code] || 0) + 1;
    if (code[0] === "E") axisFirst.ei++;
    if (code[1] === "S") axisFirst.sn++;
    if (code[2] === "T") axisFirst.tf++;
    if (code[3] === "J") axisFirst.jp++;
  }
  assert.strictEqual(Object.keys(mbtiCounts).length, 16, "MBTI Monte Carlo must hit all 16 personality types");
  for (const [axis, count] of Object.entries(axisFirst)) {
    const pct = (count / TRIALS) * 100;
    assert(pct >= 47 && pct <= 53, `MBTI axis ${axis} first-pole split ${pct.toFixed(2)}% outside 47%-53%`);
  }
  console.log(
    `✔ MBTI 5,000-trial uniform gate passed (16/16 types; axis splits E:${((axisFirst.ei / TRIALS) * 100).toFixed(1)}% S:${((axisFirst.sn / TRIALS) * 100).toFixed(1)}% T:${((axisFirst.tf / TRIALS) * 100).toFixed(1)}% J:${((axisFirst.jp / TRIALS) * 100).toFixed(1)}%)`
  );

  // 2. Harry Potter Character Match (36-item HARRY_POTTER_SCHEMA)
  const hpQs = SEED_SCHEMAS.HARRY_POTTER_SCHEMA.steps.flatMap((s) => s.questions);
  const hpUniformWins = {};
  for (let i = 0; i < TRIALS; i++) {
    const ans = {};
    for (const q of hpQs) {
      if (q.type === "likert_5") ans[q.id] = 1 + Math.floor(rng() * 5);
      else ans[q.id] = q.options[Math.floor(rng() * q.options.length)].id;
    }
    const res = calculatePsychometrics(SEED_SCHEMAS.HARRY_POTTER_SCHEMA, ans);
    const name = res.characterMatch.topMatch.name;
    assert(!name.toLowerCase().includes("malfoid"), "Malfoid must never appear in Monte Carlo trials");
    hpUniformWins[name] = (hpUniformWins[name] || 0) + 1;
  }
  assert.strictEqual(Object.keys(hpUniformWins).length, 14, "Harry Potter uniform Monte Carlo must hit all 14 canon characters");

  // Realistic human-biased trials (positive-skewed Likert + prosocial option weighting)
  const pickWeightedLikert = (r) => (r < 0.08 ? 1 : r < 0.24 ? 2 : r < 0.5 ? 3 : r < 0.82 ? 4 : 5);
  const hpHumanWins = {};
  for (let i = 0; i < TRIALS; i++) {
    const ans = {};
    for (const q of hpQs) {
      if (q.type === "likert_5") {
        ans[q.id] = pickWeightedLikert(rng());
      } else {
        const weights = q.options.map((opt) => {
          const tw = opt.traitWeights || {};
          return (tw.empathy_growth ?? 0) <= -2 || (tw.loyalty ?? 0) <= -2 ? 0.25 : 1.0;
        });
        const totalW = weights.reduce((a, b) => a + b, 0);
        let pick = rng() * totalW;
        let chosen = q.options[0].id;
        for (let j = 0; j < q.options.length; j++) {
          pick -= weights[j];
          if (pick <= 0) {
            chosen = q.options[j].id;
            break;
          }
        }
        ans[q.id] = chosen;
      }
    }
    const res = calculatePsychometrics(SEED_SCHEMAS.HARRY_POTTER_SCHEMA, ans);
    const name = res.characterMatch.topMatch.name;
    hpHumanWins[name] = (hpHumanWins[name] || 0) + 1;
  }
  const ginnyPct = ((hpHumanWins["Ginny Weasley"] || 0) / TRIALS) * 100;
  assert(ginnyPct <= 20, `Ginny Weasley human-biased win rate ${ginnyPct.toFixed(2)}% exceeds 20% cap`);
  console.log(
    `✔ Harry Potter 5,000-trial gate passed (14/14 uniform canon hits; Ginny Weasley human-biased win rate: ${ginnyPct.toFixed(2)}% <= 20%)`
  );

  // 3. Moral Alignment & Dark Triad 5,000-trial coverage
  const moralQs = SEED_SCHEMAS.MORAL_ALIGNMENT_SCHEMA.steps.flatMap((s) => s.questions);
  const dtQs = SEED_SCHEMAS.DARK_TRIAD_SCHEMA.steps.flatMap((s) => s.questions);
  const moralHits = {};
  const dtHits = {};
  for (let i = 0; i < TRIALS; i++) {
    const mAns = {};
    for (const q of moralQs) mAns[q.id] = 1 + Math.floor(rng() * 5);
    const mRes = calculatePsychometrics(SEED_SCHEMAS.MORAL_ALIGNMENT_SCHEMA, mAns);
    moralHits[mRes.archetypeTitle] = (moralHits[mRes.archetypeTitle] || 0) + 1;

    const dAns = {};
    for (const q of dtQs) dAns[q.id] = 1 + Math.floor(rng() * 5);
    const dRes = calculatePsychometrics(SEED_SCHEMAS.DARK_TRIAD_SCHEMA, dAns);
    dtHits[dRes.archetypeTitle] = (dtHits[dRes.archetypeTitle] || 0) + 1;
  }
  assert.strictEqual(Object.keys(moralHits).length, 9, "Moral Alignment Monte Carlo must hit all 9 quadrants");
  assert.strictEqual(Object.keys(dtHits).length, 9, "Dark Triad Monte Carlo must hit all 9 typology vectors");
  console.log("✔ Moral Alignment (9/9) & Dark Triad (9/9) 5,000-trial coverage gates passed");
}

console.log("\n============================================================================");
console.log(">>> ALL 5 PSYCHOMETRIC & CHARACTER PIPELINES PASSED WITH 100% INTEGRITY <<<");
console.log("============================================================================");
