import type {
  SurveySchemaDefinition,
  PsychometricResult,
  TraitScoreDefinition,
  CharacterMatchProfile,
} from "../types/survey";

function getLevel(score: number): "Very Low" | "Low" | "Average" | "High" | "Very High" {
  if (score < 25) return "Very Low";
  if (score < 45) return "Low";
  if (score < 65) return "Average";
  if (score < 85) return "High";
  return "Very High";
}

export function calculatePsychometrics(
  schema: SurveySchemaDefinition,
  answers: Record<string, any>
): PsychometricResult | null {
  const testType = schema.testType;
  if (!testType || testType === "standard_survey") {
    return null;
  }

  // 0. MBTI 16 PERSONALITIES ASSESSMENT
  if (testType === "mbti_16") {
    const mbtiAxes = [
      {
        key: "ei",
        firstPole: "E",
        secondPole: "I",
        firstName: "Extraverted (E)",
        secondName: "Introverted (I)",
        name: "Energy Direction (E vs I)",
        color: "#D97706",
        summaryFirst: "You recharge through conversation, lively rooms, and thinking out loud with others.",
        summarySecond: "You recharge through quiet focus, deep reflection, and selective one-on-one connection.",
      },
      {
        key: "sn",
        firstPole: "S",
        secondPole: "N",
        firstName: "Observant / Sensing (S)",
        secondName: "Intuitive (N)",
        name: "Information Lens (S vs N)",
        color: "#059669",
        summaryFirst: "You trust concrete facts, practical experience, and what is directly observable.",
        summarySecond: "You gravitate toward hidden patterns, future possibilities, and abstract subtext.",
      },
      {
        key: "tf",
        firstPole: "T",
        secondPole: "F",
        firstName: "Thinking (T)",
        secondName: "Feeling (F)",
        name: "Decision Compass (T vs F)",
        color: "#2563EB",
        summaryFirst: "You prioritize objective logic, consistency, and candid truth even when it stings.",
        summarySecond: "You weigh human impact, emotional harmony, and personal values when choosing.",
      },
      {
        key: "jp",
        firstPole: "J",
        secondPole: "P",
        firstName: "Judging (J)",
        secondName: "Perceiving (P)",
        name: "Structure & Rhythm (J vs P)",
        color: "#7C3AED",
        summaryFirst: "You prefer settled plans, clear milestones, and wrapping loose ends early.",
        summarySecond: "You stay adaptable, keep options open, and thrive in spontaneous pivots.",
      },
    ];

    const MBTI_CORE_TIEBREAK_IDS = new Set([
      "q_mbti_ei1",
      "q_mbti_ei3",
      "q_mbti_ei6",
      "q_mbti_ei8",
      "q_mbti_sn1",
      "q_mbti_sn3",
      "q_mbti_sn4",
      "q_mbti_sn6",
      "q_mbti_tf1",
      "q_mbti_tf5",
      "q_mbti_tf4",
      "q_mbti_tf8",
      "q_mbti_jp1",
      "q_mbti_jp5",
      "q_mbti_jp2",
      "q_mbti_jp8",
    ]);

    const axisLeansFirst: boolean[] = [];

    const traits: TraitScoreDefinition[] = mbtiAxes.map((axis, idx) => {
      let rawSum = 0;
      let count = 0;
      let weightedNet = 0;

      for (const step of schema.steps) {
        for (const q of step.questions) {
          if (q.traitKey === axis.key) {
            let val = Number(answers[q.id]);
            if (!isNaN(val) && val >= 1 && val <= 5) {
              if (q.isReverse) {
                val = 6 - val;
              }
              rawSum += val;
              count++;
              const tieWeight = MBTI_CORE_TIEBREAK_IDS.has(q.id) ? 1.25 : 1.0;
              weightedNet += (val - 3) * tieWeight;
            }
          }
        }
      }

      const avg = count > 0 ? rawSum / count : 3;
      const firstPoleScore = Math.round(((avg - 1) / 4) * 100);
      // Break ties using unrounded axis average first, then core-item subscore, then alternating poles across axes
      let leansFirst: boolean;
      if (avg > 3.0 + 1e-9) {
        leansFirst = true;
      } else if (avg < 3.0 - 1e-9) {
        leansFirst = false;
      } else if (weightedNet > 1e-9) {
        leansFirst = true;
      } else if (weightedNet < -1e-9) {
        leansFirst = false;
      } else {
        leansFirst = idx % 2 === 0;
      }
      axisLeansFirst.push(leansFirst);

      return {
        key: axis.key,
        name: axis.name,
        score: firstPoleScore,
        level: getLevel(firstPoleScore),
        color: axis.color,
        summary: leansFirst ? axis.summaryFirst : axis.summarySecond,
      };
    });

    const letters = axisLeansFirst.map((leansFirst, idx) => {
      const cfg = mbtiAxes[idx];
      return leansFirst ? cfg.firstPole : cfg.secondPole;
    });
    const mbtiCode = letters.join("");

    interface MbtiProfileDef {
      title: string;
      group: string;
      subtitle: string;
      coreIdentity: string;
      strengths: string;
      blindSpots: string;
      workAndDecisions: string;
      relationships: string;
    }

    const MBTI_16_ARCHETYPES: Record<string, MbtiProfileDef> = {
      INTJ: {
        title: "The Architect (INTJ)",
        group: "Analysts (NT)",
        subtitle: "Strategic, independent, and always three moves ahead—now you know WhatKind of blueprint runs your mind.",
        coreIdentity:
          "You lead with quiet foresight and systems-level clarity. Rather than accepting how things have always been done, you naturally dismantle complex problems into underlying principles and rebuild them into cleaner, long-term designs.",
        strengths:
          "Your greatest edge is independent strategic judgment. You spot structural flaws early, hold high standards without needing external applause, and stay composed when executing multi-step plans that would overwhelm less patient thinkers.",
        blindSpots:
          "Under heavy stress, you can grow overly detached, dismissive of ideas that lack immediate rigor, or stuck perfecting a private blueprint instead of inviting early feedback from the people who will live with it.",
        workAndDecisions:
          "At work, you thrive when given autonomy, clear objectives, and room to optimize systems rather than micromanaged busywork. You decide by weighing long-range consequences and logical consistency over short-term consensus.",
        relationships:
          "In relationships, you value depth, intellectual honesty, and loyalty over small talk. Sharing your reasoning—and occasionally your feelings—before you reach a final verdict helps others feel included rather than managed.",
      },
      INTP: {
        title: "The Logician (INTP)",
        group: "Analysts (NT)",
        subtitle: "Endless curiosity meets razor-sharp skepticism—the exact WhatKind of thinker who questions the rulebook itself.",
        coreIdentity:
          "You are driven by an insatiable need to understand how things actually work beneath the surface. You treat ideas as living puzzles, constantly testing assumptions and refining your own mental models.",
        strengths:
          "Original analysis and intellectual flexibility set you apart. You see non-obvious connections, stay calm in theoretical ambiguity, and rarely fall for groupthink when the evidence does not add up.",
        blindSpots:
          "Your gift for endless exploration can turn into analysis paralysis or unfinished projects once the core puzzle is solved. Under pressure, you may retreat into your head and overlook the emotional urgency of a moment.",
        workAndDecisions:
          "You do your best work in environments that reward curiosity, root-cause thinking, and unconventional solutions. You decide by stress-testing logic for internal coherence, even if that means revising your own view mid-stream.",
        relationships:
          "You connect best with people who enjoy playful debate, respect your need for solo recharge, and appreciate subtle humor. Remembering to voice appreciation directly—not just assume it is obvious—keeps close bonds warm.",
      },
      ENTJ: {
        title: "The Commander (ENTJ)",
        group: "Analysts (NT)",
        subtitle: "Decisive, ambitious, and built to organize chaos into momentum—a formidable WhatKind of leader.",
        coreIdentity:
          "You naturally step into the driver's seat when direction is missing. Your mind scans for inefficiency, sets ambitious targets, and rallies people and resources around a clear path forward.",
        strengths:
          "Decisive execution, strategic confidence, and high-tempo leadership are your hallmarks. You turn vague concepts into concrete milestones and stay energized by tough challenges that require bold coordination.",
        blindSpots:
          "Moving fast can make you impatient with slower processors or overly blunt when critiquing weak plans. When stretched thin, you risk equating constant productivity with personal worth.",
        workAndDecisions:
          "You excel in leadership, strategy, and high-stakes operations where clear ownership matters. You make calls quickly using objective criteria and expect accountability from yourself and your team.",
        relationships:
          "You show care by solving problems, protecting loved ones, and pushing people toward their potential. Slowing down to listen without immediately fixing things deepens trust with more sensitive partners and friends.",
      },
      ENTP: {
        title: "The Debater (ENTP)",
        group: "Analysts (NT)",
        subtitle: "Quick-witted, contrarian, and energized by sparring ideas—never a dull WhatKind of mind.",
        coreIdentity:
          "You see the world as an open-ended playground of possibilities and perspectives. Challenging sacred cows isn't about picking fights—it's how you discover stronger truths and spark fresh momentum.",
        strengths:
          "Rapid synthesis, persuasive wit, and fearless adaptability give you an edge in fast-changing rooms. You generate creative pivots on the fly and spot opportunities others miss because they are too attached to routine.",
        blindSpots:
          "Starting ten exciting threads is easier for you than finishing the last ten percent of one. You can also unintentionally wear people down if every conversation turns into a debate when they just want empathy.",
        workAndDecisions:
          "You thrive in brainstorming, entrepreneurship, and strategy roles with variety and room to experiment. You decide by exploring angles and testing reactions rather than locking into rigid dogma.",
        relationships:
          "You bring humor, curiosity, and lively banter to every circle. Pairing your quick mind with steady follow-through on promises turns your charm into lasting reliability.",
      },
      INFJ: {
        title: "The Advocate (INFJ)",
        group: "Diplomats (NF)",
        subtitle: "Quietly intense, deeply perceptive, and guided by an inner moral compass—a rare WhatKind of idealist.",
        coreIdentity:
          "You combine deep emotional insight with a quiet, determined vision for how things could be better. You read unspoken dynamics effortlessly and care deeply about living in alignment with your principles.",
        strengths:
          "Empathy paired with foresight makes you a natural confidant and purpose-driven planner. You see both the human story and the long-term trajectory, allowing you to guide others with rare tact.",
        blindSpots:
          "Absorbing everyone else's feelings without firm boundaries can leave you quietly burned out. You may also hold yourself and others to unspoken ideals, pulling away abruptly when trust feels broken.",
        workAndDecisions:
          "You flourish in meaningful, mission-aligned work—mentoring, writing, design, or strategy—where quality and human impact matter. You decide by balancing intuitive pattern-reading with core values.",
        relationships:
          "You seek authentic, loyal connections rather than surface-level socializing. Letting trusted people see your unfiltered needs, instead of always being the steady listener, brings real relief.",
      },
      INFP: {
        title: "The Mediator (INFP)",
        group: "Diplomats (NF)",
        subtitle: "Poetic, principled, and fiercely loyal to your inner values—a soulful WhatKind of dreamer.",
        coreIdentity:
          "Your compass is anchored in authenticity, empathy, and personal meaning. Beneath a gentle exterior lives a remarkably firm set of convictions about kindness, fairness, and staying true to yourself.",
        strengths:
          "Deep emotional resonance, creative originality, and non-judgmental listening draw people to you. You notice subtle beauty and human nuance that faster, louder personalities often overlook.",
        blindSpots:
          "When reality clashes sharply with your ideals, you can feel discouraged or put off practical decisions. Taking criticism personally or avoiding necessary conflict can also leave issues unresolved too long.",
        workAndDecisions:
          "You thrive in creative, human-centered, or independent roles where your work feels personally meaningful. You make decisions from the inside out—checking whether a choice feels true to who you are.",
        relationships:
          "You offer rare warmth, patience, and devotion to the people in your inner circle. Practicing clear, direct boundary-setting helps you stay open-hearted without overextending yourself.",
      },
      ENFJ: {
        title: "The Protagonist (ENFJ)",
        group: "Diplomats (NF)",
        subtitle: "Warm, charismatic, and wired to lift the room around you—the unifying WhatKind of catalyst.",
        coreIdentity:
          "You are energized by helping people grow and bringing groups together around shared purpose. You naturally sense what motivates others and know how to turn potential into collective confidence.",
        strengths:
          "Emotional intelligence, persuasive communication, and natural mentorship make you a magnet for trust. You rally teams effortlessly and remember the human details that make people feel genuinely seen.",
        blindSpots:
          "Putting everyone else's harmony first can lead you to neglect your own limits or over-function for people who need to carry their own weight. You may also take group tension too personally.",
        workAndDecisions:
          "You shine in leadership, coaching, community building, and collaborative strategy. You decide by weighing how choices affect people's growth, morale, and long-term alignment.",
        relationships:
          "You are generous, attentive, and deeply invested in the people you love. Giving yourself permission to rest—and letting others care for you—keeps your warmth sustainable.",
      },
      ENFP: {
        title: "The Campaigner (ENFP)",
        group: "Diplomats (NF)",
        subtitle: "Infectious enthusiasm paired with big-picture imagination—an electric WhatKind of explorer.",
        coreIdentity:
          "You move through life looking for spark, meaning, and genuine human connection. Your mind leaps easily between people, stories, and possibilities, turning ordinary moments into shared adventures.",
        strengths:
          "Contagious optimism, creative storytelling, and social warmth are your superpowers. You help others see fresh possibilities and bring energy to stale rooms without forcing it.",
        blindSpots:
          "Chasing every inspiring new thread can scatter your focus and make routine follow-through feel draining. Under stress, you can overthink social signals or feel boxed in by rigid schedules.",
        workAndDecisions:
          "You thrive in dynamic, people-rich, or creative environments with room to improvise and inspire. You decide based on values, gut resonance, and whether an option opens new horizons.",
        relationships:
          "You are affectionate, curious, and fiercely loyal to the people who get your spirit. Grounding your big ideas with small, reliable habits shows partners they can count on you in the details too.",
      },
      ISTJ: {
        title: "The Logistician (ISTJ)",
        group: "Sentinels (SJ)",
        subtitle: "Grounded, dependable, and allergic to flaky excuses—the rock-solid WhatKind of anchor.",
        coreIdentity:
          "You believe trust is built through consistency, preparation, and doing what you said you would do. While others chase hype, you quietly keep the essential machinery of life running smoothly.",
        strengths:
          "Reliability, sharp recall for practical detail, and calm follow-through make you indispensable. You spot operational risks early and deliver steady results even when conditions get chaotic.",
        blindSpots:
          "Strong respect for proven methods can occasionally make you skeptical of unfamiliar approaches before they've had a fair test. Under stress, you may shoulder too much alone rather than delegating.",
        workAndDecisions:
          "You excel in structured roles—operations, finance, engineering, or project delivery—where accuracy and accountability count. You decide using verified facts, past precedent, and clear rules.",
        relationships:
          "You show love through steady acts of service, loyalty, and keeping your word. Making space for spontaneous detours and vocalizing appreciation helps softer personalities feel your warmth.",
      },
      ISFJ: {
        title: "The Defender (ISFJ)",
        group: "Sentinels (SJ)",
        subtitle: "Attentive, steady, and quietly protective of the people you care for—a devoted WhatKind of guardian.",
        coreIdentity:
          "You notice the small details that make people feel safe, remembered, and cared for. Your strength isn't loud; it's the quiet, unwavering presence that holds families, teams, and friendships together.",
        strengths:
          "Practical empathy, patience, and conscientious follow-through define your style. You remember what matters to people and follow through on commitments long after others lose interest.",
        blindSpots:
          "Saying yes to keep the peace can leave you quietly overloaded and resentful if your effort goes unacknowledged. You may also hesitate to rock the boat even when a boundary is overdue.",
        workAndDecisions:
          "You thrive in supportive, detail-oriented, and service-driven environments with clear expectations. You decide by considering both practical realities and how your choice affects the people involved.",
        relationships:
          "You are deeply loyal, thoughtful, and protective of your inner circle. Practicing asking for help directly—before you hit exhaustion—lets the people who love you show up in return.",
      },
      ESTJ: {
        title: "The Executive (ESTJ)",
        group: "Sentinels (SJ)",
        subtitle: "Structured, candid, and allergic to wasted time—a no-nonsense WhatKind of organizer.",
        coreIdentity:
          "You bring order to ambiguity by setting clear standards, defining roles, and getting everyone moving in step. You value competence, directness, and results you can actually measure.",
        strengths:
          "Decisive organization, practical realism, and dependable leadership keep projects on track. You don't shy away from tough calls and you hold yourself to the same high bar you set for others.",
        blindSpots:
          "When efficiency is your top priority, you can come across as overly rigid or impatient with people who need more emotional processing time. Letting go of control on low-stakes details can save energy.",
        workAndDecisions:
          "You excel in management, operations, law, and execution-heavy leadership. You decide swiftly using proven benchmarks, clear logic, and tangible outcomes.",
        relationships:
          "You are fiercely protective, loyal, and straightforward—people always know where they stand with you. Softening delivery during sensitive moments helps your good intentions land cleanly.",
      },
      ESFJ: {
        title: "The Consul (ESFJ)",
        group: "Sentinels (SJ)",
        subtitle: "Hospitable, observant, and tuned into every social nuance—the community-minded WhatKind.",
        coreIdentity:
          "You are naturally attuned to the social fabric around you, noticing who feels included, what traditions matter, and how to turn a group of individuals into a supportive community.",
        strengths:
          "Warmth, practical coordination, and social attentiveness make you the glue in most rooms. You organize people effortlessly and follow through on the thoughtful touches others forget.",
        blindSpots:
          "Caring deeply about harmony and social feedback can make you overly sensitive to criticism or hesitant to voice unpopular truths. Remember that you cannot—and should not—please everyone.",
        workAndDecisions:
          "You thrive in collaborative, client-facing, or community-centered roles with clear structure. You decide by weighing practical impact alongside group morale and shared values.",
        relationships:
          "You are generous, affectionate, and deeply committed to your people. Carving out guilt-free time for your own needs keeps your caregiving joyful rather than draining.",
      },
      ISTP: {
        title: "The Virtuoso (ISTP)",
        group: "Explorers (SP)",
        subtitle: "Cool-headed, hands-on, and calm under pressure—the resourceful WhatKind who fixes things fast.",
        coreIdentity:
          "You learn best by taking things apart, testing how they respond, and staying level-headed when everyone else panics. You value autonomy, real-world competence, and zero unnecessary drama.",
        strengths:
          "Crisp troubleshooting, physical or technical adaptability, and calm crisis response set you apart. You cut straight to what works in the moment without getting bogged down in theory.",
        blindSpots:
          "Because you prize independence and brevity, others can misread your calm detachment as indifference. Long-term routine or overly emotional debates can also make you check out fast.",
        workAndDecisions:
          "You do your best work in hands-on, technical, or tactical roles with freedom to solve real problems on the fly. You decide using direct observation, logic, and immediate practicality.",
        relationships:
          "You show care through practical help, shared activities, and steady loyalty without smothering anyone. Sharing a bit more of your inner thoughts helps partners stay connected to you.",
      },
      ISFP: {
        title: "The Adventurer (ISFP)",
        group: "Explorers (SP)",
        subtitle: "Aesthetic, present-focused, and quietly independent—an authentic WhatKind of creator.",
        coreIdentity:
          "You experience life vividly through sensory detail, personal values, and creative expression. Rather than preaching how others should live, you quietly embody authenticity in your own choices.",
        strengths:
          "Artistic sensitivity, gentle empathy, and adaptable presence make you refreshing to be around. You notice beauty in small moments and respond to people with warmth and zero pretense.",
        blindSpots:
          "Disliking rigid structure or confrontation can make long-range planning feel confining and cause you to bottle up frustration until you suddenly pull away.",
        workAndDecisions:
          "You thrive in creative, tactile, or flexible environments where you can work at your own rhythm and see tangible results. You decide by trusting your values and immediate sense of what feels right.",
        relationships:
          "You are tender, observant, and deeply loyal to people who respect your space. Practicing speaking up early when something bothers you keeps small tensions from quietly building.",
      },
      ESTP: {
        title: "The Entrepreneur (ESTP)",
        group: "Explorers (SP)",
        subtitle: "Bold, observant, and wired for real-time action—the high-tempo WhatKind of risk-taker.",
        coreIdentity:
          "You come alive when the stakes are real and the pace is fast. Sharp situational awareness lets you read rooms, spot openings, and act decisively while others are still debating.",
        strengths:
          "Bold initiative, persuasive energy, and tactical adaptability give you an edge in negotiations and crises. You stay grounded in facts and pivot effortlessly when plans shift.",
        blindSpots:
          "Craving immediate momentum can tempt you to skip long-term consequences or grow restless during slow, repetitive follow-up. Blunt honesty can also catch more sensitive folks off guard.",
        workAndDecisions:
          "You shine in sales, leadership, emergency response, or fast-moving ventures where quick judgment pays off. You decide based on real-time evidence, leverage, and immediate impact.",
        relationships:
          "You bring excitement, humor, and generous spontaneity to your circle. Slowing down occasionally for deeper emotional check-ins strengthens the foundation beneath the fun.",
      },
      ESFP: {
        title: "The Entertainer (ESFP)",
        group: "Explorers (SP)",
        subtitle: "Spontaneous, expressive, and magnetic in live rooms—the vibrant WhatKind who brings life to the party.",
        coreIdentity:
          "You meet life head-on with warmth, curiosity, and an instinct for turning ordinary gatherings into memorable experiences. You are deeply tuned into the energy of the present moment.",
        strengths:
          "Charismatic presence, practical warmth, and emotional openness make people feel instantly welcome around you. You read social energy effortlessly and bring levity when tension runs high.",
        blindSpots:
          "Focusing on what feels exciting right now can make long-term budgeting, tedious admin, or uncomfortable conversations easy to postpone. You may also take coldness from others too personally.",
        workAndDecisions:
          "You thrive in interactive, people-first, or performance-oriented roles where energy and adaptability shine. You decide by checking what feels genuine, helpful, and alive in the moment.",
        relationships:
          "You are affectionate, playful, and fiercely loyal to your friends and partners. Pairing your spontaneity with a few steady commitments keeps your closest bonds grounded.",
      },
    };

    const profile = MBTI_16_ARCHETYPES[mbtiCode] || MBTI_16_ARCHETYPES.INTJ;

    const describeMargin = (pct: number, winName: string, loseName: string) => {
      if (pct >= 70) {
        return `${winName} at ${pct}% (a clear, consistent preference that shows up reliably even under pressure)`;
      }
      if (pct >= 63) {
        return `${winName} at ${pct}% (a steady preference that guides your default habits)`;
      }
      return `${winName} at ${pct}% (a balanced, flexible lean—you can comfortably flex toward ${loseName} when a situation calls for it)`;
    };

    const marginNotes = traits.map((t, idx) => {
      const cfg = mbtiAxes[idx];
      const winsFirst = axisLeansFirst[idx];
      const pct = winsFirst ? t.score : 100 - t.score;
      const winName = winsFirst ? cfg.firstName : cfg.secondName;
      const loseName = winsFirst ? cfg.secondName : cfg.firstName;
      return describeMargin(pct, winName, loseName);
    });

    const p1 = `Turns out this is the exact WhatKind of personality blueprint you run on: ${profile.title}, part of the ${profile.group} family. ${profile.coreIdentity}`;
    const p2 = `Looking at how your four preferences balance out, you leaned toward ${marginNotes[0]}, ${marginNotes[1]}, ${marginNotes[2]}, and ${marginNotes[3]}. Notice that higher percentages reflect automatic defaults, while scores in the 50%–62% band give you built-in range to adapt between styles.`;
    const p3 = `Natural Strengths & Edge: ${profile.strengths}`;
    const p4 = `Blind Spots & Stress Triggers: ${profile.blindSpots}`;
    const p5 = `Work Style & Relationships: ${profile.workAndDecisions} ${profile.relationships} That combination is what makes your ${mbtiCode} profile uniquely yours.`;

    const detailedAnalysis = [p1, p2, p3, p4, p5].join("\n\n");

    return {
      testType: "mbti_16",
      archetypeTitle: profile.title,
      archetypeSubtitle: profile.subtitle,
      primaryMetricLabel: "MBTI Type",
      primaryMetricValue: mbtiCode,
      traits,
      detailedAnalysis,
    };
  }

  // 1. BIG FIVE PERSONALITY TEST (OCEAN) — legacy fallback
  if (testType === "big_five") {
    const traitsConfig = [
      {
        key: "openness",
        name: "Curiosity & Openness (Openness)",
        color: "#D97706", // Burnt Amber
        summary: "Shows how much you enjoy new ideas, creative hobbies, and trying new things.",
      },
      {
        key: "conscientiousness",
        name: "Planning & Follow-Through (Conscientiousness)",
        color: "#059669", // Emerald
        summary: "Shows how organized you are, how well you plan ahead, and how reliably you finish what you start.",
      },
      {
        key: "extraversion",
        name: "Social Energy & Boldness (Extraversion)",
        color: "#C2410C", // Terracotta
        summary: "Shows how much energy you get from being around people, speaking up, and taking the lead.",
      },
      {
        key: "agreeableness",
        name: "Kindness & Teamwork (Agreeableness)",
        color: "#2563EB", // Royal Blue
        summary: "Shows how warm, helpful, trusting, and easy to get along with you are around other people.",
      },
      {
        key: "emotional_stability",
        name: "Calmness Under Stress (Emotional Stability)",
        color: "#7C3AED", // Violet
        summary: "Shows how calm and steady you stay when things get stressful, and how well you bounce back from worry.",
      },
    ];

    const traits: TraitScoreDefinition[] = traitsConfig.map((config) => {
      let rawSum = 0;
      let count = 0;

      for (const step of schema.steps) {
        for (const q of step.questions) {
          if (q.traitKey === config.key) {
            let val = Number(answers[q.id]);
            if (!isNaN(val) && val >= 1 && val <= 5) {
              if (q.isReverse) {
                val = 6 - val;
              }
              rawSum += val;
              count++;
            }
          }
        }
      }

      // Convert 1-5 scale average to 0-100%
      const avg = count > 0 ? rawSum / count : 3;
      const score = Math.round(((avg - 1) / 4) * 100);

      return {
        key: config.key,
        name: config.name,
        score,
        level: getLevel(score),
        color: config.color,
        summary: config.summary,
      };
    });

    // Determine Archetype based on top 2 dominant traits (Full 20-Archetype Permutation Matrix)
    const sorted = [...traits].sort((a, b) => b.score - a.score);
    const dominant = sorted[0];
    const secondary = sorted[1];

    const BIG_FIVE_ARCHETYPES: Record<string, { title: string; subtitle: string }> = {
      openness_conscientiousness: {
        title: "The Creative Planner",
        subtitle: "You pair big, fresh ideas with careful planning and follow-through.",
      },
      openness_extraversion: {
        title: "The Lively Idea Maker",
        subtitle: "You come up with creative ideas and get other people excited about them.",
      },
      openness_agreeableness: {
        title: "The Kind Dreamer",
        subtitle: "You use your imagination and open mind to help people and bring groups together.",
      },
      openness_emotional_stability: {
        title: "The Calm Explorer",
        subtitle: "You love exploring deep questions and new ideas while staying calm and steady.",
      },
      conscientiousness_openness: {
        title: "The Organized Builder",
        subtitle: "You bring strong habits and clear plans to fresh, creative projects.",
      },
      conscientiousness_extraversion: {
        title: "The Driven Leader",
        subtitle: "You combine strong self-discipline with confident leadership to get things done fast.",
      },
      conscientiousness_agreeableness: {
        title: "The Dependable Helper",
        subtitle: "You take your promises seriously and work hard because you genuinely care about others.",
      },
      conscientiousness_emotional_stability: {
        title: "The Steady Rock",
        subtitle: "You stay organized, stick with hard tasks, and keep a cool head even when things go wrong.",
      },
      extraversion_openness: {
        title: "The Bold Adventurer",
        subtitle: "You bring high energy and a curious spirit to new places, people, and projects.",
      },
      extraversion_conscientiousness: {
        title: "The Go-Getter",
        subtitle: "You motivate people around you and back it up with hard work and clear goals.",
      },
      extraversion_agreeableness: {
        title: "The Warm People-Person",
        subtitle: "You bring warm, friendly energy to groups and love helping everyone feel included.",
      },
      extraversion_emotional_stability: {
        title: "The Confident Spark",
        subtitle: "You stay upbeat, calm, and ready to take action even when plans change.",
      },
      agreeableness_openness: {
        title: "The Thoughtful Listener",
        subtitle: "You care deeply about others and stay open-minded to different views and ideas.",
      },
      agreeableness_conscientiousness: {
        title: "The Caring Teammate",
        subtitle: "You look out for other people's well-being and show up reliably to do your part.",
      },
      agreeableness_extraversion: {
        title: "The Friendly Bridge-Builder",
        subtitle: "You are warm, easy to talk to, and great at helping people trust and connect with each other.",
      },
      agreeableness_emotional_stability: {
        title: "The Gentle Peacekeeper",
        subtitle: "You offer steady kindness, patience, and a calming presence when others are upset.",
      },
      emotional_stability_openness: {
        title: "The Quiet Thinker",
        subtitle: "Your calm, steady mind lets you think clearly and explore big ideas without getting rattled.",
      },
      emotional_stability_conscientiousness: {
        title: "The Unshakeable Worker",
        subtitle: "You stay calm under pressure, keep your habits steady, and never give up easily.",
      },
      emotional_stability_extraversion: {
        title: "The Calm Leader",
        subtitle: "You feel comfortable around people and handle tough or noisy situations with ease.",
      },
      emotional_stability_agreeableness: {
        title: "The Peaceful Supporter",
        subtitle: "You stay calm inside and treat other people with patience, kindness, and understanding.",
      },
    };

    const pairKey = `${dominant.key}_${secondary.key}`;
    const archetype = BIG_FIVE_ARCHETYPES[pairKey] || {
      title: "The Balanced All-Rounder",
      subtitle: "You have a well-rounded mix of personality traits that helps you handle many different situations.",
    };

    const archetypeTitle = archetype.title;
    const archetypeSubtitle = archetype.subtitle;

    const detailedAnalysis = `Your top personality trait is ${dominant.name} (${dominant.score}%, ${dominant.level}), closely backed by ${secondary.name} (${secondary.score}%, ${secondary.level}). ${dominant.summary} Together, these two strengths shape how you handle daily tasks, work with others, and make decisions.`;

    return {
      testType,
      archetypeTitle,
      archetypeSubtitle,
      primaryMetricLabel: "Top Personality Trait",
      primaryMetricValue: dominant.name,
      traits,
      detailedAnalysis,
    };
  }

  // 2. COGNITIVE IQ & PROGRESSIVE MATRIX ASSESSMENT
  if (testType === "cognitive_iq") {
    let totalQuestions = 0;
    let correctCount = 0;

    // Sub-domain tracking (Cattell-Horn-Carroll Gf, Gv, Gq, Gc)
    const subDomainStats: Record<string, { correct: number; total: number }> = {
      fluid_reasoning: { correct: 0, total: 0 },
      spatial_reasoning: { correct: 0, total: 0 },
      quantitative_logic: { correct: 0, total: 0 },
      verbal_deduction: { correct: 0, total: 0 },
    };

    for (const step of schema.steps) {
      for (const q of step.questions) {
        if (q.type === "cognitive_puzzle" || q.correctOptionId) {
          totalQuestions++;
          const trait = q.traitKey || "fluid_reasoning";
          if (!subDomainStats[trait]) {
            subDomainStats[trait] = { correct: 0, total: 0 };
          }
          subDomainStats[trait].total++;

          if (String(answers[q.id]) === String(q.correctOptionId)) {
            correctCount++;
            subDomainStats[trait].correct++;
          }
        }
      }
    }

    // Accurate IQ Psychometric Scaling (Standard Deviation sigma = 15, Mean mu = 100)
    // Calibrated for 36 items: 50% (18/36) = 100, 75% (27/36) = 120, 100% (36/36) = 144
    let estimatedIq = 100;
    const R = correctCount;
    const N = totalQuestions || 36;
    const ratio = totalQuestions > 0 ? correctCount / totalQuestions : 0.5;

    if (N === 36) {
      if (R <= 9) {
        estimatedIq = Math.round(65 + (R / 9) * 10);
      } else if (R <= 18) {
        estimatedIq = Math.round(75 + ((R - 9) / 9) * 25);
      } else if (R <= 27) {
        estimatedIq = Math.round(100 + ((R - 18) / 9) * 20);
      } else if (R <= 34) {
        estimatedIq = Math.round(120 + ((R - 27) / 7) * 15);
      } else {
        estimatedIq = Math.round(135 + ((R - 34) / 2) * 9);
      }
    } else {
      // General proportional scaling for arbitrary puzzle count
      if (ratio <= 0.25) {
        estimatedIq = Math.round(65 + (ratio / 0.25) * 10);
      } else if (ratio <= 0.5) {
        estimatedIq = Math.round(75 + ((ratio - 0.25) / 0.25) * 25);
      } else if (ratio <= 0.75) {
        estimatedIq = Math.round(100 + ((ratio - 0.5) / 0.25) * 20);
      } else {
        estimatedIq = Math.round(120 + ((ratio - 0.75) / 0.25) * 24);
      }
    }

    // Standard Error of Measurement (SEM <= 4.5 pts with N >= 35)
    const sem = 4;
    const lowerCi = Math.max(60, estimatedIq - sem);
    const upperCi = Math.min(145, estimatedIq + sem);
    const confidenceInterval = `${lowerCi} – ${upperCi}`;

    // Cumulative normal distribution percentile approximation
    const z = (estimatedIq - 100) / 15;
    // Numerical approximation of error function erf(z / sqrt(2))
    const t = 1 / (1 + 0.2316419 * Math.abs(z));
    const d = 0.3989423 * Math.exp((-z * z) / 2);
    const prob =
      d *
      t *
      (0.3193815 +
        t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    const cdf = z >= 0 ? 1 - prob : prob;
    const percentile = Math.min(99.9, Math.max(0.1, Math.round(cdf * 1000) / 10));

    // Mensa & WAIS Clinical Classification (Plain Everyday Terms)
    let classification = "Average (Typical Adult Range)";
    let archetypeTitle = "Practical Problem Solver";
    if (estimatedIq >= 130) {
      classification = "Far Above Average (Top 2% — Mensa Level)";
      archetypeTitle = "Master Problem Solver";
    } else if (estimatedIq >= 120) {
      classification = "Well Above Average (Top 9%)";
      archetypeTitle = "Sharp Pattern Builder";
    } else if (estimatedIq >= 110) {
      classification = "Above Average";
      archetypeTitle = "Clear Logical Thinker";
    } else if (estimatedIq >= 90) {
      classification = "Average (Typical Adult Range)";
      archetypeTitle = "Practical Problem Solver";
    } else {
      classification = "Below Average / Hands-On Thinker";
      archetypeTitle = "Creative Everyday Thinker";
    }

    const archetypeSubtitle = `Estimated IQ: about ${estimatedIq} (give or take ${sem} points, likely range ${confidenceInterval}) • Higher than ${percentile}% of adults`;

    // 4 Cattell-Horn-Carroll Cognitive Sub-Dimensions
    const subDomainConfigs = [
      {
        key: "fluid_reasoning",
        name: "Pattern & Puzzle Logic (Gf)",
        color: "#D97706", // Amber
        summary: "Spotting new patterns, finding what rule connects shapes, and solving visual puzzles.",
      },
      {
        key: "spatial_reasoning",
        name: "Shapes & Mental Pictures (Gv)",
        color: "#2563EB", // Blue
        summary: "Turning shapes around in your head, picturing how pieces fit, and seeing symmetry.",
      },
      {
        key: "quantitative_logic",
        name: "Numbers & Sequences (Gq)",
        color: "#059669", // Emerald
        summary: "Finding the next number in a list, cracking simple code shifts, and working through number patterns.",
      },
      {
        key: "verbal_deduction",
        name: "Word & Rule Reasoning (Gc)",
        color: "#7C3AED", // Violet
        summary: "Using clues and clear rules to rule out wrong choices and find what must be true.",
      },
    ];

    const traits: TraitScoreDefinition[] = subDomainConfigs.map((cfg) => {
      const stats = subDomainStats[cfg.key];
      const count = stats?.total || 0;
      const correct = stats?.correct || 0;
      const subScore = count > 0 ? Math.round((correct / count) * 100) : 50;

      return {
        key: cfg.key,
        name: cfg.name,
        score: subScore,
        level: getLevel(subScore),
        color: cfg.color,
        summary: `${cfg.summary} (Got ${correct} out of ${count} right.)`,
      };
    });

    const sortedDomains = [...traits].sort((a, b) => b.score - a.score);
    const strongestDomain = sortedDomains[0];
    const lowestDomain = sortedDomains[sortedDomains.length - 1];
    const domainSpread = strongestDomain.score - lowestDomain.score;

    const domainBreakdown = subDomainConfigs
      .map((cfg) => {
        const stats = subDomainStats[cfg.key] || { correct: 0, total: 0 };
        const pct = stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 50;
        return `${cfg.name}: ${stats.correct}/${stats.total} (${pct}%)`;
      })
      .join("; ");

    let balanceCommentary =
      "Your scores sit close together across all four areas, pointing to a remarkably even cognitive toolkit with no sharp blind spots.";
    if (domainSpread > 30) {
      balanceCommentary = `There is a noticeable ${domainSpread}-point gap between your top area and your lowest area, which is classic for a specialized thinker who leans heavily on preferred mental shortcuts.`;
    } else if (domainSpread > 15) {
      balanceCommentary = `A moderate ${domainSpread}-point spread separates your strongest and lowest areas, showing clear go-to strengths alongside solid supporting skills.`;
    }

    let realWorldStyle =
      "In everyday problem-solving, you learn best by grounding abstract ideas in concrete examples, breaking big tasks into clear steps, and double-checking assumptions with hands-on practice.";
    if (estimatedIq >= 130) {
      realWorldStyle =
        "In real-world problem-solving, you spot hidden structure quickly, connect distant concepts without step-by-step hand-holding, and stay calm when juggling multi-layered rules under time pressure.";
    } else if (estimatedIq >= 120) {
      realWorldStyle =
        "In real-world problem-solving, you rapidly decode unfamiliar systems, filter out irrelevant noise, and pivot cleanly when an initial hypothesis fails.";
    } else if (estimatedIq >= 110) {
      realWorldStyle =
        "In real-world problem-solving, you combine steady logical deduction with practical judgment, making you reliable at untangling multi-step workflows and spotting inconsistencies others miss.";
    } else if (estimatedIq >= 90) {
      realWorldStyle =
        "In real-world problem-solving, you rely on steady, practical reasoning—working best when you can pair clear rules with real examples rather than rushing purely abstract guesswork.";
    }

    const iqP1 = `Your thinking assessment yields an estimated IQ of ${estimatedIq} (standard error of measurement ±${sem} points, placing your likely true range between ${confidenceInterval}). Across adult norms, this sits at the ${percentile}th percentile—meaning you scored higher than roughly ${percentile}% of adults—and falls within the "${classification}" band as a ${archetypeTitle}.`;
    const iqP2 = `Across the four cognitive domains (${correctCount}/${N} total puzzles solved), your accuracy broke down as follows: ${domainBreakdown}. Each domain measures a distinct mental gear, from visual pattern recognition to rule-based verbal elimination.`;
    const iqP3 = `Your strongest domain was ${strongestDomain.name} at ${strongestDomain.score}%, while your lowest was ${lowestDomain.name} at ${lowestDomain.score}%. ${balanceCommentary}`;
    const iqP4 = `${realWorldStyle}`;
    const iqP5 = `WhatKind Cognitive Takeaway: Lean on ${strongestDomain.name} as your anchor when tackling tough decisions, and deliberately stretch ${lowestDomain.name} with low-stakes puzzles or unfamiliar formats to round out your mental range.`;

    const detailedAnalysis = [iqP1, iqP2, iqP3, iqP4, iqP5].join("\n\n");

    return {
      testType,
      archetypeTitle,
      archetypeSubtitle,
      primaryMetricLabel: "Estimated IQ",
      primaryMetricValue: `~${estimatedIq}`,
      traits,
      detailedAnalysis,
      iqScore: estimatedIq,
      sem,
      confidenceInterval,
      percentile,
      classification,
    };
  }

  // 3. MORAL ALIGNMENT MATRIX (D&D Archetypes)
  if (testType === "moral_alignment") {
    let lawfulnessSum = 0;
    let lawfulnessCount = 0;
    let moralitySum = 0;
    let moralityCount = 0;

    for (const step of schema.steps) {
      for (const q of step.questions) {
        const val = Number(answers[q.id]);
        if (!isNaN(val) && val >= 1 && val <= 5) {
          if (q.traitKey === "order" || q.traitKey === "lawful_chaotic") {
            const score = q.isReverse ? 6 - val : val;
            lawfulnessSum += score;
            lawfulnessCount++;
          } else if (q.traitKey === "morality" || q.traitKey === "good_evil") {
            const score = q.isReverse ? 6 - val : val;
            moralitySum += score;
            moralityCount++;
          }
        }
      }
    }

    const lawScore = lawfulnessCount > 0 ? Math.round(((lawfulnessSum / lawfulnessCount - 1) / 4) * 100) : 50;
    const goodScore = moralityCount > 0 ? Math.round(((moralitySum / moralityCount - 1) / 4) * 100) : 50;

    // Determine Axis Keys based on calibrated psychometric thresholds (<=43, 44-56, >=57)
    const lawAxis = lawScore >= 57 ? "lawful" : lawScore <= 43 ? "chaotic" : "neutral";
    const goodAxis = goodScore >= 57 ? "good" : goodScore <= 43 ? "evil" : "neutral";
    const alignmentKey = `${lawAxis}_${goodAxis}`;

    interface AlignmentProfileDef {
      title: string;
      subtitle: string;
      decisionStyle: string;
      strengths: string;
      blindSpots: string;
      everydayTakeaway: string;
    }

    const ALIGNMENT_PROFILES: Record<string, AlignmentProfileDef> = {
      lawful_good: {
        title: "Rule-Following & Kind (Lawful Good)",
        subtitle: "The Honest Helper: You follow rules and keep your promises while always trying to do what is kind and fair for others.",
        decisionStyle:
          "When faced with a tough call, you look for the path that protects people without breaking trust or cutting corners. You believe fair systems and personal integrity are how communities stay safe.",
        strengths:
          "Dependability, moral courage, and principled consistency are your core strengths. People trust your word because you hold yourself to the same standard you expect from everyone else.",
        blindSpots:
          "Your biggest tension comes when an official rule clashes with human kindness—you can feel torn, or hold yourself to impossibly rigid standards when a messy compromise is needed.",
        everydayTakeaway:
          "In daily life and relationships, you are the anchor people call when they need fair advice and steady protection. Remembering that bending a minor rule for compassion doesn't compromise your integrity keeps you balanced.",
      },
      neutral_good: {
        title: "Balanced & Kind (Neutral Good)",
        subtitle: "The Caring Giver: You focus on helping people and doing the right thing, whether or not a rule tells you to.",
        decisionStyle:
          "When making tough calls, you put human well-being first and treat rules as helpful tools rather than sacred commands. If a policy helps people, you follow it; if it causes needless harm, you quietly work around it.",
        strengths:
          "Practical empathy, flexibility, and genuine goodwill define your approach. You focus on real outcomes for real people instead of getting trapped in turf wars or ego.",
        blindSpots:
          "Because you prioritize harmony and helping others, you can overextend yourself trying to rescue everyone or hesitate to take a firm stand when two good people want opposite things.",
        everydayTakeaway:
          "In everyday relationships, you bring warmth without dogma—people feel safe around you. Setting clear personal boundaries ensures your generosity stays sustainable.",
      },
      chaotic_good: {
        title: "Free-Spirited & Kind (Chaotic Good)",
        subtitle: "The Kind Rebel: You care deeply about people and freedom, and you are willing to break unfair rules to help others.",
        decisionStyle:
          "In hard moments, you trust your conscience over any handbook. Bureaucracy, gatekeeping, and hollow tradition carry zero weight with you if someone in front of you needs help right now.",
        strengths:
          "Moral independence, fierce compassion, and fearless advocacy set you apart. You challenge unfair systems early and act decisively when others are still waiting for permission.",
        blindSpots:
          "Moving fast on gut conviction can sometimes create collateral friction with teammates who rely on predictable process—and occasionally a rule exists for a safety reason you didn't pause to check.",
        everydayTakeaway:
          "In daily life, you are the friend who shows up when it counts and speaks up for the underdog. Pairing your rebellious heart with a little patience for coordination multiplies your impact.",
      },
      lawful_neutral: {
        title: "Rule-Following & Neutral (Lawful Neutral)",
        subtitle: "The Fair Judge: You believe rules, order, and keeping your word matter most, and you apply them steadily to everyone.",
        decisionStyle:
          "When making tough calls, you lean on clear principles, precedent, and impartiality. You believe fairness means applying the same standard to friends and strangers alike, regardless of mood.",
        strengths:
          "Objectivity, reliability, and steady structure are your greatest assets. In chaotic rooms, you are the calm voice asking what was actually agreed upon and how to keep things fair.",
        blindSpots:
          "Leaning too hard on procedure can come across as cold when someone simply needs empathy first—or leave you slow to adapt when an outdated rule no longer fits reality.",
        everydayTakeaway:
          "In everyday decisions, your consistency builds deep long-term trust. Checking in on the human story alongside the rulebook keeps your fairness warm rather than mechanical.",
      },
      neutral_neutral: {
        title: "Balanced Middle Ground (True Neutral)",
        subtitle: "The Practical Balancer: You prefer a balanced middle path, stay independent, and decide things case by case rather than taking extreme sides.",
        decisionStyle:
          "You resist ideological extremes and weigh each dilemma on its own facts. Rather than defaulting to blind obedience or reflexive rebellion, you ask what is practical, proportionate, and sustainable.",
        strengths:
          "Grounded perspective, adaptability, and low-drama judgment make you a natural mediator. You see merit on multiple sides and keep a cool head when others polarize.",
        blindSpots:
          "Staying carefully balanced can occasionally look like fence-sitting when a moment demands an unmistakable moral stand or decisive commitment.",
        everydayTakeaway:
          "In daily relationships, you offer calm, non-judgmental space. Knowing which core values you will never negotiate helps you step off the fence when it truly matters.",
      },
      chaotic_neutral: {
        title: "Free-Spirited & Neutral (Chaotic Neutral)",
        subtitle: "The Free Spirit: You value your own freedom above all else, follow your instincts, and dislike being tied down by strict rules.",
        decisionStyle:
          "When choosing, your top priority is preserving autonomy and staying true to your immediate instincts. You resist rigid expectations, unsolicited authority, and one-size-fits-all obligations.",
        strengths:
          "Authentic independence, adaptability, and creative spontaneity keep you nimble. You rarely get trapped in sunk-cost routines or social conformity.",
        blindSpots:
          "Prized freedom can drift into flakiness or self-centeredness if commitments to close friends and teammates get treated as optional whenever your mood shifts.",
        everydayTakeaway:
          "In everyday life, you bring fresh air and honest individuality. Keeping a few ironclad promises to the people you love lets you stay free without burning bridges.",
      },
      lawful_evil: {
        title: "Rule-Following & Self-First (Lawful Evil)",
        subtitle: "The Strict Controller: You carefully use rules, rank, and systems to gain power and put your own goals first.",
        decisionStyle:
          "You treat rules, hierarchy, and contracts as strategic instruments. When facing a dilemma, you look for the leverage point inside the system that advances your position while keeping your hands technically clean.",
        strengths:
          "Disciplined ambition, sharp institutional awareness, and calculated follow-through give you strong command over complex environments.",
        blindSpots:
          "Viewing people primarily through leverage and rank breeds quiet resentment—and once others sense you only honor the letter of a deal, genuine loyalty disappears.",
        everydayTakeaway:
          "In everyday interactions, your strategic clarity can achieve big goals, but building real reciprocity and caring about outcomes beyond your own win is what turns influence into lasting respect.",
      },
      neutral_evil: {
        title: "Practical & Self-First (Neutral Evil)",
        subtitle: "The Self-First Opportunist: You look out for number one above everything else, and bend or drop loyalties whenever it helps you get ahead.",
        decisionStyle:
          "Your compass is purely pragmatic self-interest: you follow rules when convenient, break them when the risk is low, and evaluate commitments by what they return to you.",
        strengths:
          "Clear-eyed realism, self-preservation, and freedom from naive sentimentality mean you rarely get exploited or blindsided by wishful thinking.",
        blindSpots:
          "Treating every relationship as transactional leaves you isolated when you actually need someone in your corner without a price tag.",
        everydayTakeaway:
          "In daily life, protecting your own interests is healthy—but practicing uncalculated generosity with trusted people builds the safety net that pure opportunism never can.",
      },
      chaotic_evil: {
        title: "Rule-Breaking & Self-First (Chaotic Evil)",
        subtitle: "The Reckless Rule-Breaker: You act on sudden urges and self-interest with little care for rules or how your choices hurt other people.",
        decisionStyle:
          "In the heat of the moment, impulse and personal appetite override both social norms and long-term consequences. You push boundaries just to see what you can get away with.",
        strengths:
          "Unfiltered nerve and refusal to be intimidated mean you don't freeze up in high-friction moments or bow to empty pressure.",
        blindSpots:
          "Unchecked impulse and disregard for others' boundaries reliably trigger backlash, broken trust, and self-sabotage that costs far more than the short-term thrill.",
        everydayTakeaway:
          "In everyday life, pausing long enough to weigh tomorrow's fallout—and noticing the real impact on the people around you—turns raw nerve into constructive agency.",
      },
    };

    const profile = ALIGNMENT_PROFILES[alignmentKey] || ALIGNMENT_PROFILES.neutral_neutral;

    const archetypeTitle = profile.title;
    const archetypeSubtitle = profile.subtitle;

    const traits: TraitScoreDefinition[] = [
      {
        key: "order",
        name: "Following Rules & Order",
        score: lawScore,
        level: getLevel(lawScore),
        color: "#059669",
        summary: "How strongly you value clear rules, authority, duty, and keeping written promises.",
      },
      {
        key: "morality",
        name: "Kindness & Helping Others",
        score: goodScore,
        level: getLevel(goodScore),
        color: "#D97706",
        summary: "How willing you are to give up your own comfort to protect and help other people.",
      },
    ];

    const describeOrderLean = (s: number) => {
      if (s >= 75) return `a strong lean toward Rules & Order (${s}%)`;
      if (s >= 57) return `a clear lean toward Rules & Order (${s}%)`;
      if (s <= 25) return `a strong lean toward personal freedom over rules (${s}% Order)`;
      if (s <= 43) return `a clear independent lean against rigid rules (${s}% Order)`;
      return `a balanced middle-ground stance between rules and autonomy (${s}% Order)`;
    };

    const describeMoralLean = (s: number) => {
      if (s >= 75) return `a strong commitment to Kindness & Helping Others (${s}%)`;
      if (s >= 57) return `a clear lean toward Kindness & Helping Others (${s}%)`;
      if (s <= 25) return `a strong self-first focus (${s}% Kindness)`;
      if (s <= 43) return `a clear self-interest priority (${s}% Kindness)`;
      return `a pragmatic balance between self-interest and altruism (${s}% Kindness)`;
    };

    const moralP1 = `Your ethical compass places you in "${archetypeTitle}". On the two-axis map, you registered ${describeOrderLean(lawScore)} paired with ${describeMoralLean(goodScore)}. Together, these two dimensions reveal both how you view shared rules and structure and how heavily you weigh other people's well-being against your own interests when real-world trade-offs get personal, costly, or uncomfortable in everyday life, work, and close relationships. Reading both axes side by side shows not just what you believe in theory, but what you default to under pressure.`;
    const moralP2 = `How You Make Tough Calls: ${profile.decisionStyle}`;
    const moralP3 = `Core Moral Strengths: ${profile.strengths}`;
    const moralP4 = `Ethical Tensions & Blind Spots: ${profile.blindSpots}`;
    const moralP5 = `WhatKind Takeaway: ${profile.everydayTakeaway}`;

    const detailedAnalysis = [moralP1, moralP2, moralP3, moralP4, moralP5].join("\n\n");

    return {
      testType,
      archetypeTitle,
      archetypeSubtitle,
      primaryMetricLabel: "Moral Style",
      primaryMetricValue: `Order ${lawScore}% · Good ${goodScore}%`,
      traits,
      detailedAnalysis,
    };
  }

  // 4. DARK TRIAD BEHAVIORAL TRAITS (9-Vector Elevation Typology)
  if (testType === "dark_triad") {
    const traitsConfig = [
      {
        key: "machiavellianism",
        name: "Strategic Manipulation (Machiavellianism)",
        color: "#C2410C", // Terracotta
        summary: "Using careful planning, reading people's weak spots, and staying emotionally cool to get what you want.",
      },
      {
        key: "narcissism",
        name: "Need for Admiration & Status (Narcissism)",
        color: "#D97706", // Amber
        summary: "Wanting praise, high status, special treatment, and being seen as the person in charge.",
      },
      {
        key: "psychopathy",
        name: "Cold Calmness & Risk-Taking (Psychopathy)",
        color: "#44403C", // Charcoal
        summary: "Staying unfazed by stress or conflict, taking big risks, and not worrying much about breaking social rules.",
      },
    ];

    const traits: TraitScoreDefinition[] = traitsConfig.map((config) => {
      let rawSum = 0;
      let count = 0;

      for (const step of schema.steps) {
        for (const q of step.questions) {
          if (q.traitKey === config.key) {
            let val = Number(answers[q.id]);
            if (!isNaN(val) && val >= 1 && val <= 5) {
              if (q.isReverse) val = 6 - val;
              rawSum += val;
              count++;
            }
          }
        }
      }

      const avg = count > 0 ? rawSum / count : 2.5;
      const score = Math.round(((avg - 1) / 4) * 100);

      return {
        key: config.key,
        name: config.name,
        score,
        level: getLevel(score),
        color: config.color,
        summary: config.summary,
      };
    });

    const mScore = traits.find((t) => t.key === "machiavellianism")?.score ?? 40;
    const nScore = traits.find((t) => t.key === "narcissism")?.score ?? 40;
    const pScore = traits.find((t) => t.key === "psychopathy")?.score ?? 40;

    // 9-Vector Elevation Typology Matrix (Elevated >= 58%, Low <= 40%)
    const mHigh = mScore >= 58;
    const nHigh = nScore >= 58;
    const pHigh = pScore >= 58;
    const allLow = mScore <= 40 && nScore <= 40 && pScore <= 40;

    let archetypeTitle = "The Balanced Realist";
    let archetypeSubtitle = "You stay in a healthy middle range—able to protect your own interests while still caring genuinely about other people.";

    if (mHigh && nHigh && pHigh) {
      archetypeTitle = "The Bold Power-Seeker";
      archetypeSubtitle = "You score high on all three traits: careful scheming, wanting status and praise, and fearless risk-taking.";
    } else if (mHigh && nHigh && !pHigh) {
      archetypeTitle = "The Ambitious Strategist";
      archetypeSubtitle = "You combine clever social planning with a strong drive for status, praise, and leadership.";
    } else if (mHigh && pHigh && !nHigh) {
      archetypeTitle = "The Cold Tactician";
      archetypeSubtitle = "You pair cool, practical plotting with fearless calm under pressure and very little emotional hesitation.";
    } else if (nHigh && pHigh && !mHigh) {
      archetypeTitle = "The Fearless Attention-Seeker";
      archetypeSubtitle = "You have a big sense of self-importance along with bold thrill-seeking and a willingness to clash with others.";
    } else if (mHigh && !nHigh && !pHigh) {
      archetypeTitle = "The Quiet Planner";
      archetypeSubtitle = "You think several steps ahead and use quiet leverage in deals, without needing the spotlight or acting recklessly.";
    } else if (nHigh && !mHigh && !pHigh) {
      archetypeTitle = "The Spotlight Seeker";
      archetypeSubtitle = "You strongly want praise, status, and admiration while still mostly sticking to everyday moral limits.";
    } else if (pHigh && !mHigh && !nHigh) {
      archetypeTitle = "The Fearless Rule-Bender";
      archetypeSubtitle = "You stay calm in tough spots and love big risks, without sneaking around or chasing praise.";
    } else if (allLow) {
      archetypeTitle = "The Open & Caring Helper";
      archetypeSubtitle = "You are warm, honest, and humble, and you avoid playing mind games or using people.";
    }

    const avgDark = Math.round(traits.reduce((acc, t) => acc + t.score, 0) / traits.length);

    interface DarkTriadVectorDef {
      identity: string;
      advantages: string;
      watchOuts: string;
      takeaway: string;
    }

    const DARK_TRIAD_VECTORS: Record<string, DarkTriadVectorDef> = {
      "The Bold Power-Seeker": {
        identity:
          "All three Dark Triad dimensions are elevated together—a rare combination of long-range calculation, high-visibility ambition, and low hesitation under pressure.",
        advantages:
          "Your practical edge is formidable drive in competitive, high-stakes arenas: you negotiate hard, project confidence, and rarely freeze when conflict escalates.",
        watchOuts:
          "The primary interpersonal risk is burning through trust quickly. When people feel managed, outshone, or pushed aside, allies turn into quiet adversaries.",
        takeaway:
          "Channel your intensity into transparent, win-win leadership where your ambition lifts the room rather than treating relationships as disposable stepping stones.",
      },
      "The Ambitious Strategist": {
        identity:
          "You pair elevated strategic planning with a strong appetite for status and recognition, while keeping impulsive risk-taking in check.",
        advantages:
          "You excel at reading organizational politics, building visible wins, and advancing through structured influence rather than reckless disruption.",
        watchOuts:
          "Watch out for appearing overly image-conscious or transactional—people may respect your competence while wondering whether your warmth is genuine.",
        takeaway:
          "Pairing your strategic drive with sincere credit-sharing and steady empathy turns short-term status into durable, loyal influence.",
      },
      "The Cold Tactician": {
        identity:
          "You combine cool, deliberate strategy with calm detachment under stress, without chasing applause or needing the spotlight.",
        advantages:
          "In crises, tough negotiations, or messy turnarounds, you stay remarkably level-headed—immune to flattery, panic, or emotional manipulation.",
        watchOuts:
          "Your detached precision can feel chilly or unreadable to teammates and partners who rely on emotional warmth to feel safe.",
        takeaway:
          "Letting trusted people see your intentions openly—and softening delivery in close relationships—keeps your calm edge from creating unnecessary distance.",
      },
      "The Fearless Attention-Seeker": {
        identity:
          "High status drive meets bold risk-taking, without heavy behind-the-scenes scheming. You play visibly, loudly, and unapologetically.",
        advantages:
          "Charismatic presence, bold initiative, and willingness to take big swings make you memorable in entrepreneurial, creative, or leadership settings.",
        watchOuts:
          "Chasing the spotlight while brushing past social guardrails can spark avoidable drama, overpromising, or friction with quieter collaborators.",
        takeaway:
          "Grounding your boldness with active listening and steady follow-through ensures people cheer for your wins instead of bracing for fallout.",
      },
      "The Quiet Planner": {
        identity:
          "Only strategic calculation is elevated—you think several moves ahead and protect your leverage quietly, without ego-driven grandstanding or recklessness.",
        advantages:
          "You are sharp at spotting hidden incentives, avoiding naive traps, and guiding outcomes behind the scenes without triggering ego battles.",
        watchOuts:
          "Over-relying on guardedness or indirect maneuvering can make close colleagues feel kept at arm's length when directness would build faster trust.",
        takeaway:
          "Use your foresight to protect boundaries and solve complex problems, while letting candor lead in low-stakes everyday relationships.",
      },
      "The Spotlight Seeker": {
        identity:
          "Your drive for admiration, status, and leadership stands out, while your strategic manipulation and risk-taking remain in everyday ranges.",
        advantages:
          "Natural confidence, persuasive energy, and desire to excel push you to take initiative and inspire momentum when others hesitate.",
        watchOuts:
          "Taking criticism too hard or hogging credit in group wins can quietly erode goodwill among peers who want shared recognition.",
        takeaway:
          "When you pair your healthy ambition with genuine curiosity about others, your confidence becomes magnetic rather than competitive.",
      },
      "The Fearless Rule-Bender": {
        identity:
          "Calmness under stress and appetite for bold risk are elevated, without calculated scheming or vanity.",
        advantages:
          "You handle pressure, uncertainty, and high-tempo pivots effortlessly—staying composed when standard playbooks fall apart.",
        watchOuts:
          "Low sensitivity to caution can lead you to underestimate emotional fallout or skip rules that protect long-term stability.",
        takeaway:
          "Keep a trusted sounding board around for high-stakes calls so your nerve stays an asset rather than an unforced risk.",
      },
      "The Open & Caring Helper": {
        identity:
          "All three traits sit at or below the low threshold—indicating high sincerity, humility, and genuine concern for others' well-being.",
        advantages:
          "People instinctively trust you. You build deep, low-drama relationships and collaborate without hidden agendas or ego friction.",
        watchOuts:
          "Because you assume good faith and dislike confrontation, high-leverage negotiators or manipulative personalities may try to test your boundaries.",
        takeaway:
          "Your warmth is a genuine strength—just remember that saying 'no' firmly and reading incentives clearly doesn't make you cynical, it keeps you safe.",
      },
      "The Balanced Realist": {
        identity:
          "Your scores sit in a healthy, adaptable middle band—balancing self-advocacy with genuine care and social awareness.",
        advantages:
          "You can negotiate firmly and protect your interests when needed, without losing warmth, humility, or emotional connection.",
        watchOuts:
          "Depending on the room, you may occasionally hesitate between asserting yourself hard and keeping harmony—knowing which gear fits the moment is key.",
        takeaway:
          "Your balanced profile gives you rare range: lean on your realism in tough negotiations and your empathy in close relationships.",
      },
    };

    const vectorProfile = DARK_TRIAD_VECTORS[archetypeTitle] || DARK_TRIAD_VECTORS["The Balanced Realist"];

    const normComparison =
      avgDark <= 25
        ? `well below the ~35% population average`
        : avgDark <= 40
          ? `right around the ~35% population average`
          : avgDark <= 55
            ? `moderately above the ~35% population average`
            : `notably above the ~35% population average`;

    const describeMach = (s: number, lvl: string) =>
      s >= 58
        ? `Strategic Manipulation (${s}%, ${lvl}) shows strong long-range calculation and guarded realism in negotiations`
        : s >= 41
          ? `Strategic Manipulation (${s}%, ${lvl}) reflects practical awareness of incentives without constant scheming`
          : `Strategic Manipulation (${s}%, ${lvl}) shows straightforward, transparent communication over mind games`;

    const describeNarc = (s: number, lvl: string) =>
      s >= 58
        ? `Status & Admiration Drive (${s}%, ${lvl}) points to strong confidence, leadership hunger, and sensitivity to recognition`
        : s >= 41
          ? `Status & Admiration Drive (${s}%, ${lvl}) reflects healthy self-assurance balanced with humility`
          : `Status & Admiration Drive (${s}%, ${lvl}) shows low ego attachment and comfort sharing the spotlight`;

    const describePsych = (s: number, lvl: string) =>
      s >= 58
        ? `Calmness & Risk-Taking (${s}%, ${lvl}) indicates high stress tolerance, bold nerve, and low fear of friction`
        : s >= 41
          ? `Calmness & Risk-Taking (${s}%, ${lvl}) shows steady composure without reckless impulse`
          : `Calmness & Risk-Taking (${s}%, ${lvl}) reflects strong conscientiousness and care for how choices affect others`;

    const dtP1 = `Your composite Dark Triad index is ${avgDark}%, placing you ${normComparison}. Taken together, your pattern maps to "${archetypeTitle}"—${vectorProfile.identity} Rather than treating these three traits as a moral label, this breakdown looks at how strategy, ego drive, and emotional detachment combine in your everyday decisions, negotiations, and relationships. Understanding where each lever runs high—and where it stays restrained—helps you use your strengths without creating avoidable friction.`;
    const dtP2 = `Trait-by-Trait Dynamics: ${describeMach(mScore, traits[0].level)}; ${describeNarc(nScore, traits[1].level)}; and ${describePsych(pScore, traits[2].level)}.`;
    const dtP3 = `Practical Advantages & Social Edge: ${vectorProfile.advantages}`;
    const dtP4 = `Interpersonal Watch-Outs: ${vectorProfile.watchOuts}`;
    const dtP5 = `Balanced Takeaway: ${vectorProfile.takeaway}`;

    const detailedAnalysis = [dtP1, dtP2, dtP3, dtP4, dtP5].join("\n\n");

    return {
      testType,
      archetypeTitle,
      archetypeSubtitle,
      primaryMetricLabel: "Overall Score",
      primaryMetricValue: `${avgDark}%`,
      traits,
      detailedAnalysis,
    };
  }

  // 5. HARRY POTTER CHARACTER MATCH (14 Book-Canon Characters)
  if (testType === "harry_potter") {
    const HP_TRAITS_CONFIG = [
      {
        key: "bravery",
        name: "Bravery & Nerve",
        color: "#C2410C", // Terracotta
        summary: "How ready you are to face danger, speak up, and step in when things get scary.",
      },
      {
        key: "wisdom",
        name: "Logic & Book Smarts",
        color: "#2563EB", // Royal Blue
        summary: "How much you rely on planning ahead, learning, and thinking carefully before acting.",
      },
      {
        key: "ambition",
        name: "Drive & Pride",
        color: "#059669", // Emerald
        summary: "How strongly you chase big goals, status, winning, and standing out from the crowd.",
      },
      {
        key: "loyalty",
        name: "Loyalty & Friendship",
        color: "#D97706", // Amber
        summary: "How fiercely you stand by the people you care about and keep your promises.",
      },
      {
        key: "rebellion",
        name: "Rule-Breaking & Independence",
        color: "#7C3AED", // Violet
        summary: "How willing you are to question authority, bend unfair rules, and go your own way.",
      },
      {
        key: "empathy_growth",
        name: "Kindness & Personal Growth",
        color: "#E11D48", // Rose
        summary: "How deeply you care about others' feelings, admit when you are wrong, and try to grow.",
      },
    ];

    interface InternalCharacterDef extends Omit<CharacterMatchProfile, "similarity"> {
      howYouMatch: string;
      watchOut: string;
    }

    const CHARACTER_ROSTER: InternalCharacterDef[] = [
      {
        id: "harry_potter",
        name: "Harry Potter",
        house: "Gryffindor",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The brave protector who runs toward trouble to save the people they love.",
        summary: "You lead with gut instinct, fierce loyalty, and real courage when it counts.",
        howYouMatch:
          "Just like Harry, you do not sit back when someone is being treated unfairly. You trust your instincts in fast moments, put your friends first, and push back against rules that get in the way of doing what is right.",
        watchOut:
          "Because you act fast and feel things deeply, you can sometimes rush into trouble without a full plan or carry too much weight on your own shoulders.",
        traits: { bravery: 96, wisdom: 48, ambition: 42, loyalty: 92, rebellion: 82, empathy_growth: 80 },
      },
      {
        id: "hermione_granger",
        name: "Hermione Granger",
        house: "Gryffindor",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The sharp planner who backs up big loyalty with preparation and logic.",
        summary: "You solve hard problems by reading, preparing, and refusing to give up.",
        howYouMatch:
          "Like Hermione, you like having the facts before you act. You respect rules when they make sense, work harder than almost anyone in the room, and use your brain to protect the people you care about.",
        watchOut:
          "You can sometimes stress too much over getting everything right, or get frustrated when other people wing it instead of preparing.",
        traits: { bravery: 78, wisdom: 98, ambition: 68, loyalty: 86, rebellion: 36, empathy_growth: 74 },
      },
      {
        id: "ron_weasley",
        name: "Ron Weasley",
        house: "Gryffindor",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The steady, ride-or-die friend who shows up even when they feel unsure.",
        summary: "You value real friendship, humor, and sticking together through thick and thin.",
        howYouMatch:
          "Just like Ron, you are the person friends can count on when life gets messy. You do not need to be the smartest or most polished person in the room—your warmth, humor, and loyalty hold the group together.",
        watchOut:
          "You can sometimes doubt yourself or compare yourself to louder people, even though your steady presence is what others rely on most.",
        traits: { bravery: 76, wisdom: 36, ambition: 44, loyalty: 96, rebellion: 60, empathy_growth: 68 },
      },
      {
        id: "albus_dumbledore",
        name: "Albus Dumbledore",
        house: "Gryffindor",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The calm big-picture thinker who sees several moves ahead and believes in second chances.",
        summary: "You blend deep wisdom, quiet warmth, and long-term planning.",
        howYouMatch:
          "Like Dumbledore, you look past surface drama to see the bigger pattern. People come to you for advice because you stay calm, think deeply, and believe that people can learn from their mistakes.",
        watchOut:
          "Because you carry big plans in your head, you can sometimes keep too many secrets or seem distant to the people trying to help you.",
        traits: { bravery: 74, wisdom: 98, ambition: 82, loyalty: 54, rebellion: 64, empathy_growth: 84 },
      },
      {
        id: "severus_snape",
        name: "Severus Snape",
        house: "Slytherin",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The guarded strategist who keeps deep loyalty hidden behind a tough shell.",
        summary: "You are sharp, disciplined, and willing to do hard things without asking for applause.",
        howYouMatch:
          "Like Snape, you do not wear your heart on your sleeve. You rely on sharp observation, keep your promises long after others forget, and handle high-pressure situations with a cool, controlled face.",
        watchOut:
          "Holding onto old grudges or keeping your feelings locked away can make you seem harsher than you really are and push away people who mean well.",
        traits: { bravery: 82, wisdom: 90, ambition: 76, loyalty: 84, rebellion: 32, empathy_growth: 20 },
      },
      {
        id: "draco_malfoy",
        name: "Draco Malfoy",
        house: "Slytherin",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The status-driven competitor who cares deeply about pride, image, and winning.",
        summary: "You are ambitious, sharp-tongued, and very aware of where you stand in any room.",
        howYouMatch:
          "Like canon Draco Malfoy, you care a lot about status, family expectations, and coming out on top. You prefer clever leverage and social position over reckless risk, and you protect your own comfort and pride.",
        watchOut:
          "Focusing too much on status or what other people think can trap you into choices you do not actually want to make.",
        traits: { bravery: 24, wisdom: 60, ambition: 95, loyalty: 40, rebellion: 42, empathy_growth: 20 },
      },
      {
        id: "luna_lovegood",
        name: "Luna Lovegood",
        house: "Ravenclaw",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The gentle, original thinker who never pretends to be anyone else.",
        summary: "You are open-minded, deeply kind, and completely comfortable standing apart from the crowd.",
        howYouMatch:
          "Like Luna, you notice things other people miss and you do not chase popularity or status. You speak the truth calmly, stay loyal to your friends, and treat even awkward or misunderstood people with real kindness.",
        watchOut:
          "Because you march to your own beat, practical people may sometimes underestimate you—remember to ground your best ideas so others can follow them.",
        traits: { bravery: 68, wisdom: 80, ambition: 16, loyalty: 84, rebellion: 92, empathy_growth: 94 },
      },
      {
        id: "neville_longbottom",
        name: "Neville Longbottom",
        house: "Gryffindor",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The quiet, kindhearted fighter who grows stronger every time it matters.",
        summary: "You are humble, loyal, and braver than you give yourself credit for.",
        howYouMatch:
          "Just like Neville, you do not brag or chase the spotlight. You care deeply about doing right by your friends, grow steadily through hard moments, and find real courage whenever someone you love is in danger.",
        watchOut:
          "You may underestimate your own strength at first—trust that your quiet steadiness is a rare kind of power.",
        traits: { bravery: 86, wisdom: 44, ambition: 24, loyalty: 94, rebellion: 30, empathy_growth: 92 },
      },
      {
        id: "sirius_black",
        name: "Sirius Black",
        house: "Gryffindor",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The fearless rebel who values freedom and loyalty above any rulebook.",
        summary: "You are bold, independent, and fiercely protective of the people you choose as family.",
        howYouMatch:
          "Like Sirius, you hate feeling boxed in by unfair rules or stuffy traditions. You bring high energy, total honesty, and fearless loyalty to the people you love, and you are never afraid to break away from the crowd.",
        watchOut:
          "Your love of action and dislike of limits can sometimes make you impatient or overly reckless when a slower plan would work better.",
        traits: { bravery: 92, wisdom: 50, ambition: 38, loyalty: 90, rebellion: 98, empathy_growth: 48 },
      },
      {
        id: "ginny_weasley",
        name: "Ginny Weasley",
        house: "Gryffindor",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The bold, competitive firebrand who speaks her mind and never backs down.",
        summary: "You combine fierce courage, sharp independence, and real drive to win.",
        howYouMatch:
          "Like Ginny, you are confident, quick on your feet, and not easily intimidated by anyone. You stand up for your friends, enjoy friendly competition, and bounce back fast from tough moments.",
        watchOut:
          "Your fiery independence is a strength, though slowing down to listen before firing back can help keep small disagreements from escalating.",
        traits: { bravery: 92, wisdom: 42, ambition: 80, loyalty: 76, rebellion: 86, empathy_growth: 44 },
      },
      {
        id: "remus_lupin",
        name: "Remus Lupin",
        house: "Gryffindor",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The thoughtful, empathetic mentor who brings calm and kindness to tense rooms.",
        summary: "You are wise, patient, and deeply understanding of what other people are going through.",
        howYouMatch:
          "Just like Lupin, you listen carefully, teach by example, and treat people with patience even when life has been hard on you. You value wisdom, quiet loyalty, and kindness far more than fame or power.",
        watchOut:
          "You can sometimes be too hard on yourself or pull back when you are worried about being a burden—let your friends show up for you too.",
        traits: { bravery: 64, wisdom: 90, ambition: 22, loyalty: 82, rebellion: 38, empathy_growth: 96 },
      },
      {
        id: "cedric_diggory",
        name: "Cedric Diggory",
        house: "Hufflepuff",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The fair-minded, hardworking leader who wins the right way.",
        summary: "You pair strong drive and courage with honesty, fairness, and respect for others.",
        howYouMatch:
          "Like Cedric, you work hard for your goals without stepping on other people to get ahead. You respect fair play, stay loyal to your team, and show real grace whether you win or lose.",
        watchOut:
          "Because you always try to play fair and follow the rules, watch out for people who may not play by the same honest standards.",
        traits: { bravery: 80, wisdom: 72, ambition: 64, loyalty: 92, rebellion: 16, empathy_growth: 88 },
      },
      {
        id: "bellatrix_lestrange",
        name: "Bellatrix Lestrange",
        house: "Slytherin",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The intense, fearless zealot who goes all-in with zero hesitation.",
        summary: "You have extreme nerve, fierce devotion to your cause, and zero interest in playing it safe.",
        howYouMatch:
          "Like Bellatrix, you do nothing halfway. You have high nerve, strong ambition, and intense loyalty to your chosen side, and you are completely unbothered by breaking social rules.",
        watchOut:
          "When intensity and pride are not balanced by empathy, it becomes easy to steamroll others or get swept up in extremes.",
        traits: { bravery: 88, wisdom: 42, ambition: 86, loyalty: 82, rebellion: 78, empathy_growth: 6 },
      },
      {
        id: "tom_riddle",
        name: "Tom Riddle (Lord Voldemort)",
        house: "Slytherin",
        isCanon: true,
        originLabel: "Book Canon",
        tagline: "The hyper-ambitious lone strategist focused purely on power, control, and winning.",
        summary: "You rely on sharp intellect, total self-reliance, and relentless drive.",
        howYouMatch:
          "Like Tom Riddle, your answers lean heavily toward extreme ambition, strategic thinking, and total independence—preferring to rely on your own cleverness rather than trusting others or following anyone else's rules.",
        watchOut:
          "Pushing everyone away and treating relationships purely as tools leaves you isolated—real strength grows when you let trust and empathy in.",
        traits: { bravery: 56, wisdom: 92, ambition: 99, loyalty: 8, rebellion: 84, empathy_growth: 5 },
      },
    ];

    // Calculate 6 trait scores combining likert_5 and single_choice traitWeights
    const userScores: Record<string, number> = {};
    const traits: TraitScoreDefinition[] = HP_TRAITS_CONFIG.map((cfg) => {
      let weightedSum = 0;
      let totalWeight = 0;

      for (const step of schema.steps) {
        for (const q of step.questions) {
          const ans = answers[q.id];
          if (ans === undefined || ans === null || ans === "") continue;

          if (q.type === "likert_5" || (!q.type && q.traitKey)) {
            if (q.traitKey === cfg.key) {
              let val = Number(ans);
              if (!isNaN(val) && val >= 1 && val <= 5) {
                if (q.isReverse) val = 6 - val;
                const normalized = ((val - 1) / 4) * 100;
                const w = q.weight ?? 1;
                weightedSum += normalized * w;
                totalWeight += w;
              }
            }
          } else if (q.type === "single_choice" && Array.isArray(q.options)) {
            const chosen = q.options.find((opt) => opt.id === String(ans));
            const rawWeight = chosen?.traitWeights?.[cfg.key];
            if (typeof rawWeight === "number" && !isNaN(rawWeight)) {
              // Map traitWeight in [-2, +2] to [0, 100]
              const normalized = Math.max(0, Math.min(100, ((rawWeight + 2) / 4) * 100));
              const w = q.weight ?? 1;
              weightedSum += normalized * w;
              totalWeight += w;
            }
          }
        }
      }

      const score = totalWeight > 0 ? Math.max(0, Math.min(100, Math.round(weightedSum / totalWeight))) : 50;
      userScores[cfg.key] = score;

      return {
        key: cfg.key,
        name: cfg.name,
        score,
        level: getLevel(score),
        color: cfg.color,
        summary: cfg.summary,
      };
    });

    // Blend normalized Euclidean proximity with mean-centered profile-shape cosine alignment
    // so positive-leaning respondents match their distinct profile shape rather than an average centroid.
    const maxDistance = 100 * Math.sqrt(HP_TRAITS_CONFIG.length);
    const userVec = HP_TRAITS_CONFIG.map((cfg) => userScores[cfg.key] ?? 50);
    const userMean = userVec.reduce((sum, v) => sum + v, 0) / userVec.length;
    const userCentered = userVec.map((v) => v - userMean);
    const userNorm = Math.sqrt(userCentered.reduce((sum, v) => sum + v * v, 0));

    const ranked = CHARACTER_ROSTER.map((char) => {
      const charVec = HP_TRAITS_CONFIG.map((cfg) => char.traits[cfg.key] ?? 50);
      const charMean = charVec.reduce((sum, v) => sum + v, 0) / charVec.length;
      const charCentered = charVec.map((v) => v - charMean);
      const charNorm = Math.sqrt(charCentered.reduce((sum, v) => sum + v * v, 0));

      let sqSum = 0;
      let dot = 0;
      for (let i = 0; i < HP_TRAITS_CONFIG.length; i++) {
        const diff = userVec[i] - charVec[i];
        sqSum += diff * diff;
        dot += userCentered[i] * charCentered[i];
      }

      const dist = Math.sqrt(sqSum);
      const euclideanProximity = 1 - dist / maxDistance;
      const cosSim = userNorm > 1e-9 && charNorm > 1e-9 ? dot / (userNorm * charNorm) : 0;
      const shapeAlignment = (cosSim + 1) / 2;
      const blendedScore =
        userNorm > 1e-9 ? 0.45 * euclideanProximity + 0.55 * shapeAlignment : euclideanProximity;
      const similarity = Math.max(0, Math.min(100, Math.round(blendedScore * 100)));

      return { char, dist, blendedScore, similarity };
    }).sort((a, b) => (b.blendedScore !== a.blendedScore ? b.blendedScore - a.blendedScore : a.dist - b.dist));

    const best = ranked[0];
    const topMatches: CharacterMatchProfile[] = ranked.slice(0, 3).map(({ char, similarity }) => ({
      id: char.id,
      name: char.name,
      house: char.house,
      isCanon: char.isCanon,
      originLabel: char.originLabel,
      similarity,
      tagline: char.tagline,
      summary: char.summary,
      traits: char.traits,
    }));

    const topMatch = topMatches[0];
    const runnerUp1 = topMatches[1];
    const runnerUp2 = topMatches[2];

    // Find the 2 closest matching traits between user and topMatch
    const closestTraits = [...HP_TRAITS_CONFIG]
      .map((cfg) => ({
        name: cfg.name,
        userScore: userScores[cfg.key] ?? 50,
        charScore: best.char.traits[cfg.key] ?? 50,
        diff: Math.abs((userScores[cfg.key] ?? 50) - (best.char.traits[cfg.key] ?? 50)),
      }))
      .sort((a, b) => a.diff - b.diff);

    const HOUSE_ETHOS: Record<string, string> = {
      Gryffindor:
        "Gryffindor prizes nerve, moral courage, and stepping forward when it would be easier to stay quiet.",
      Slytherin:
        "Slytherin prizes ambition, resourcefulness, sharp strategy, and knowing how to turn pressure into leverage.",
      Ravenclaw:
        "Ravenclaw prizes curiosity, independent thought, originality, and seeing patterns others miss.",
      Hufflepuff:
        "Hufflepuff prizes fairness, steady loyalty, hard work, and showing up honestly for your people.",
    };

    const strongestUserTrait = [...traits].sort((a, b) => b.score - a.score)[0];
    const growthUserTrait = [...traits].sort((a, b) => a.score - b.score)[0];
    const houseEthos = HOUSE_ETHOS[best.char.house] || HOUSE_ETHOS.Gryffindor;

    const hpP1 = `Your top Wizarding World match is ${best.char.name} at ${best.similarity}% similarity, representing ${best.char.house}. ${houseEthos} ${topMatch.summary}`;
    const hpP2 = `Why Your Traits Line Up: ${best.char.howYouMatch} Your highest personal score was ${strongestUserTrait.name} (${strongestUserTrait.score}%), and your profile aligned most closely with ${best.char.name} on ${closestTraits[0].name} (you: ${closestTraits[0].userScore}% vs. ${best.char.name}: ${closestTraits[0].charScore}%) and ${closestTraits[1].name} (you: ${closestTraits[1].userScore}% vs. ${best.char.name}: ${closestTraits[1].charScore}%).`;
    const hpP3 = `Blind Spot & Growth Edge: ${best.char.watchOut} Paying attention to your lowest-scoring dimension—${growthUserTrait.name} (${growthUserTrait.score}%)—gives you a practical lever to stay balanced when your default instincts kick into overdrive.`;
    const hpP4 = `Your Runner-Up Matches: Right behind ${best.char.name}, your #2 match is ${runnerUp1.name} (${runnerUp1.house}, ${runnerUp1.similarity}% match)—"${runnerUp1.tagline}"—and your #3 match is ${runnerUp2.name} (${runnerUp2.house}, ${runnerUp2.similarity}% match)—"${runnerUp2.tagline}"`;
    const hpP5 = `WhatKind Wizarding Takeaway: Whether you are leading with ${strongestUserTrait.name} or channeling ${best.char.house} energy in everyday decisions, your ${best.char.name} blueprint shows exactly how you show up when stakes rise, rules bend, and loyalty is tested.`;

    const detailedAnalysis = [hpP1, hpP2, hpP3, hpP4, hpP5].join("\n\n");

    return {
      testType,
      archetypeTitle: best.char.name,
      archetypeSubtitle: `${best.char.house} — ${best.char.tagline}`,
      primaryMetricLabel: "Character Match",
      primaryMetricValue: `${best.similarity}%`,
      traits,
      detailedAnalysis,
      characterMatch: {
        topMatch,
        topMatches,
        characterTraits: best.char.traits,
      },
    };
  }

  return null;
}
