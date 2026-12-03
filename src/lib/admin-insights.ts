import type { SurveyQuestion } from "@/types/survey";

/**
 * STRICTLY SERVER-ONLY ADMIN INSIGHT DECODER.
 * Never import this file into any client component, public page, or schemaJson.
 * Only resolved server-side inside answer-logs.ts during submission and stored
 * in Response.answerLogsJson for admin-authenticated review and exports.
 */

const CHOICE_INSIGHTS: Record<string, Record<string, string>> = {
  q_hp_s2: {
    opt_a: "Attachment-driven; deeply values safe belonging & fears losing close people",
    opt_b: "Craves external recognition, prestige, and visible respect from peers",
    opt_c: "Craves autonomy & novelty; resists routine or external expectations",
    opt_d: "Intellectual pride; values competence, foresight, and hidden truth",
  },
  q_hp_s4: {
    opt_a: "Outcome & opportunity-driven; willing to bet on timing and high-stakes luck",
    opt_b: "High trust skepticism; fears being lied to or manipulated by people around them",
    opt_c: "Carries lingering regret/emotional sting; seeks internal peace over confrontation",
    opt_d: "Boundary-pushing curiosity; drawn to insider access beyond normal rules",
  },
  q_hp_s5: {
    opt_a: "High internalized conscience & fairness even when completely unobserved",
    opt_b: "Pragmatic opportunist; takes unguarded advantages when detection risk is zero",
    opt_c: "Selective relational ethics; puts inner circle's needs above abstract rules",
    opt_d: "Analytical observer; prioritizes information & pattern-hunting over immediate gain",
  },
  q_hp_s7: {
    opt_a: "Recharges through safe intimacy, closeness, and low-pressure companionship",
    opt_b: "Solitary processor; retreats into knowledge and self-control when overwhelmed",
    opt_c: "Converts stress into self-reliance, defensive strength, and hyper-competence",
    opt_d: "Stress triggers escapism and a strong need for personal freedom from authority",
  },
  q_hp_s9: {
    opt_a: "Confrontational protector; willingly sacrifices social approval for loyal defense",
    opt_b: "High verbal poise; uses sharp wit and social leverage to defuse/win conflict",
    opt_c: "Quiet de-escalator; prioritizes emotional comfort over public ego battles",
    opt_d: "Status-preserving; avoids risking social standing even when peers are mocked",
  },
  q_hp_s10: {
    opt_a: "Values unseen autonomy, privacy, and slipping past external constraints",
    opt_b: "Driven by hidden knowledge, secret advantage, and intellectual mastery",
    opt_c: "Protective attachment vigilance; anxious about loved ones' safety",
    opt_d: "Drawn to overt influence, authority, and commanding respect from others",
  },
  q_hp_s11: {
    opt_a: "Core sensitivity to rejection, betrayal, and sudden abandonment by allies",
    opt_b: "Core sensitivity to inadequacy, mediocrity, or losing social standing",
    opt_c: "Core sensitivity to entrapment, monotonous routine, and loss of agency",
    opt_d: "Core sensitivity to helplessness and failing to protect people they care about",
  },
};

const LIKERT_INSIGHTS: Record<
  string,
  { high: string; low: string; neutral: string }
> = {
  q_hp_a1: {
    high: "Strong status sensitivity & quiet pull toward elite/high-prestige groups",
    low: "Low prestige hunger; comfortable outside competitive status hierarchies",
    neutral: "Balanced view toward prestige vs personal fit",
  },
  q_hp_l2: {
    high: "Conditional loyalty under pressure; prioritizes self-preservation when stakes rise",
    low: "Ride-or-die attachment; stays loyal even under shared risk",
    neutral: "Situational balance between self-protection and group loyalty",
  },
  q_hp_r1: {
    high: "Anti-authoritarian streak; favors clever workarounds over strict rule compliance",
    low: "Institutional trust; respects established rules and boundaries",
    neutral: "Pragmatic stance toward rules depending on context",
  },
  q_hp_e4: {
    high: "High emotional armor; guards vulnerability closely due to trust caution",
    low: "Emotionally open; comfortable showing authentic feelings to trusted allies",
    neutral: "Selective vulnerability depending on relationship depth",
  },
  q_hp_b2: {
    high: "Conflict-avoidant under sudden hostility; prefers low visibility over confrontation",
    low: "Direct confrontation instinct; steps forward rather than retreating in tension",
    neutral: "Measured response to sudden confrontation",
  },
  q_hp_w2: {
    high: "Impulsive sensation-seeker; acts on immediate temptation before analyzing risk",
    low: "Cautious & deliberate; researches and weighs risk before acting",
    neutral: "Balanced impulse control vs curiosity",
  },
  q_hp_a2: {
    high: "Low fame drive; genuinely prefers peaceful privacy over public spotlight",
    low: "High drive for visibility, distinction, and making a recognized mark",
    neutral: "Moderate desire for recognition vs quiet life",
  },
  q_hp_e2: {
    high: "Low forgiveness / strong grudge retention once trust is broken",
    low: "High forgiveness capacity; open to second chances after conflict",
    neutral: "Conditional forgiveness based on future behavior",
  },
  // MBTI 16 Personalities subtle/projective items (13)
  q_mbti_ei2: {
    high: "Low social stamina in unfamiliar crowds; prefers quiet retreats or early exits",
    low: "High social energy; energized by mingling in large, unfamiliar gatherings",
    neutral: "Selective socializer; comfortable in crowds for limited windows",
  },
  q_mbti_ei3: {
    high: "Decisive natural initiator; steps into leadership vacuums immediately",
    low: "Deferential group member; prefers others to set plans and direction",
    neutral: "Situational leader; steps up when needed without forcing control",
  },
  q_mbti_ei6: {
    high: "Low vocal assertiveness in groups; self-censors dissent to preserve harmony",
    low: "Outspoken & socially bold; voices dissent openly regardless of group pressure",
    neutral: "Context-dependent voice; speaks up selectively when stakes feel high",
  },
  q_mbti_ei8: {
    high: "Strong solitude preference; feels quiet relief when social obligations cancel",
    low: "Extraverted momentum; genuinely disappointed when group plans fall through",
    neutral: "Balanced need for solo recovery and social plans",
  },
  q_mbti_sn2: {
    high: "Pattern-scanning forward thinker; instinctively anticipates ripple effects & subtext",
    low: "Step-by-step executor; anchors directly on concrete instructions in front of them",
    neutral: "Balances immediate step execution with big-picture awareness",
  },
  q_mbti_sn3: {
    high: "Familiarity-anchored; prioritizes proven comfort and predictability over novelty",
    low: "Novelty-seeking explorer; actively chooses unfamiliar experiences over safe defaults",
    neutral: "Balanced appetite for trusted favorites alongside occasional new picks",
  },
  q_mbti_sn5: {
    high: "Pragmatic realist; strongly prefers concrete facts over abstract speculation",
    low: "Abstract thinker; energized by hypothetical debates and conceptual exploration",
    neutral: "Grounded curiosity; engages with big ideas when tied to real outcomes",
  },
  q_mbti_tf2: {
    high: "Emotionally permeable listener; absorbs others' emotional intensity quickly",
    low: "Emotionally detached listener; stays cool and analytical around others' drama",
    neutral: "Measured empathy; listens supportively without over-absorbing tension",
  },
  q_mbti_tf3: {
    high: "Blunt vindication drive; struggles to hold back 'I told you so' remarks",
    low: "Gracious & supportive under friction; protects friends' dignity after mistakes",
    neutral: "Mixed restraint; occasionally points out foresight depending on closeness",
  },
  q_mbti_tf5: {
    high: "Guarded interpersonal trust; instinctively screens sudden praise for hidden agendas",
    low: "High baseline trust; accepts unexpected generosity at face value",
    neutral: "Cautiously receptive; notices sudden flattery without immediate suspicion",
  },
  q_mbti_jp2: {
    high: "Urgency-driven procrastinator; relies on last-minute pressure to activate focus",
    low: "Proactive planner; maintains steady momentum well ahead of distant deadlines",
    neutral: "Moderate pacing; balances early prep with occasional bursts near deadlines",
  },
  q_mbti_jp4: {
    high: "Spontaneous pivot-friendly; embraces sudden detours without attachment to plans",
    low: "Schedule-anchored; feels noticeable friction when established plans change abruptly",
    neutral: "Adaptable within reason; handles small detours without losing stride",
  },
  q_mbti_jp5: {
    high: "Persistent contingency vigilance; tracks loose ends and future prep silently",
    low: "Present-focused ease; rarely preoccupied by unscheduled background contingencies",
    neutral: "Occasional future-oriented prep balanced by day-to-day composure",
  },
  // Moral Alignment upgraded projective items (10)
  q_order_2: {
    high: "Pragmatic rule-bender; bypasses inefficient or unenforced procedures without hesitation",
    low: "Consistent rule-keeper; follows established protocols even without active enforcement",
    neutral: "Flexible compliance; weighs convenience against official expectations",
  },
  q_morality_2: {
    high: "Zero-sum self-interest; prioritizes personal gain first in scarce competitions",
    low: "Cooperative fairness ethic; avoids winning at others' direct expense",
    neutral: "Pragmatic competitor; balances self-advocacy with basic fairness",
  },
  q_morality_3: {
    high: "Opportunistic ethics toward institutions; rationalizes unflagged windfalls from big entities",
    low: "Strict personal integrity; corrects billing errors even when anonymous and undetected",
    neutral: "Situational honesty; conflicted between windfall convenience and strict fairness",
  },
  q_order_4: {
    high: "Relational loyalty over institutional duty; protects close allies before official rules",
    low: "Duty-bound impartiality; upholds formal reporting rules even over personal ties",
    neutral: "Torn between personal loyalty and institutional obligation",
  },
  q_order_6: {
    high: "High institutional skepticism; views traditional norms as gatekeeping power structures",
    low: "Traditionalist trust; sees inherited social norms as stabilizing and fair",
    neutral: "Nuanced view of tradition; recognizes both stability and gatekeeping",
  },
  q_morality_6: {
    high: "Cynical merit/victim-blaming lens; views exploitation as a failure of vigilance",
    low: "High protective compassion; places responsibility on exploiters rather than victims",
    neutral: "Mixed attribution; values street-smarts without excusing exploitation",
  },
  q_order_8: {
    high: "Principled impartiality; enforces agreed terms consistently regardless of personal pleas",
    low: "Compassionate flexibility; bends formal agreements to accommodate human hardship",
    neutral: "Balances contractual fairness with situational empathy",
  },
  q_morality_9: {
    high: "Preemptive political operator; uses reputational leverage defensively against rivals",
    low: "Clean-play ethic; refuses covert sabotage or gossip even under rivalry",
    neutral: "Cautious competitor; weighs defensive maneuvering against fair play",
  },
  q_order_12: {
    high: "High autonomy / spontaneity drive; experiences rigid structure as suffocating",
    low: "Structure-oriented; finds security and calm in predictable schedules",
    neutral: "Balanced need for loose structure with room for spontaneity",
  },
  q_morality_12: {
    high: "Retributive deterrence mindset; insists on clear consequences to prevent repeat harm",
    low: "Merciful / restorative stance; willing to forgive without demanding payback",
    neutral: "Measured accountability; weighs deterrence against grace",
  },
  // Dark Triad upgraded projective items (11)
  q_dt_m1: {
    high: "Calculated social chameleon; uses mood-reading and mirroring as persuasion leverage",
    low: "Unfiltered authenticity; avoids strategic mirroring to manufacture agreement",
    neutral: "Tactful communicator; adapts tone lightly without deliberate manipulation",
  },
  q_dt_n1: {
    high: "High social centrality self-image; expects natural deference and authority in groups",
    low: "Egalitarian self-view; blends comfortably without expecting group deference",
    neutral: "Moderate leadership confidence; occasionally steps into central roles",
  },
  q_dt_m2: {
    high: "Strategic intelligence-gatherer; catalogs others' vulnerabilities for negotiation leverage",
    low: "Open-book negotiator; avoids mining personal insecurities for tactical advantage",
    neutral: "Observant listener; notices cues without systematically weaponizing them",
  },
  q_dt_p2: {
    high: "High sensation & risk appetite; seeks adrenaline and high-stakes volatility",
    low: "Risk-averse & steady; prefers safe, predictable paths over high-stakes thrills",
    neutral: "Moderate thrill tolerance; enjoys calculated risk without chasing chaos",
  },
  q_dt_n4: {
    high: "Grandiose destiny drive; rejects ordinary paths in favor of exceptional status",
    low: "Grounded contentment; comfortable with an ordinary, balanced life",
    neutral: "Healthy ambition; aspires to growth without feeling superior to ordinary life",
  },
  q_dt_p4: {
    high: "Cold grudge retention; masks resentment with politeness while withholding forgiveness",
    low: "Low vindictiveness; resolves betrayal openly or releases grudges over time",
    neutral: "Guarded boundary-setter; polite externally while staying cautious after betrayal",
  },
  q_dt_m5: {
    high: "Utilitarian diplomacy; maintains strategic warmth purely for future utility",
    low: "Direct transparency; struggles to fake warmth toward people they dislike",
    neutral: "Pragmatic civility; keeps peace without heavy strategic calculation",
  },
  q_dt_n7: {
    high: "Strong exclusivity & status gratification; energized by velvet-rope prestige",
    low: "Low elitism drive; indifferent to exclusive status markers or VIP circles",
    neutral: "Mild appreciation for earned access without strong status fixation",
  },
  q_dt_p7: {
    high: "Unencumbered execution bias; dismisses social approval to push outcomes through",
    low: "Consensus-sensitive actor; weighs social impact and approval carefully before acting",
    neutral: "Pragmatic balance between moving fast and checking stakeholder buy-in",
  },
  q_dt_m8: {
    high: "Indirect tactical patience; lets rivals overextend and self-sabotage quietly",
    low: "Direct engagement style; prefers straightforward debate over quiet traps",
    neutral: "Selective restraint; picks battles rather than always confronting head-on",
  },
  q_dt_p8: {
    high: "High emotional detachment under crisis; stays coldly analytical amid others' distress",
    low: "High affective resonance; feels immediate emotional empathy during crises",
    neutral: "Controlled composure; stays steady without shutting off empathy",
  },
};

/**
 * Resolves a concise admin-only psychological takeaway for selected survey items.
 * Returns undefined for questions without custom hidden signals.
 */
export function resolveAdminInsight(
  question: SurveyQuestion,
  selectedValue: unknown
): string | undefined {
  if (selectedValue === undefined || selectedValue === null || selectedValue === "") {
    return undefined;
  }

  const choiceMap = CHOICE_INSIGHTS[question.id];
  if (choiceMap) {
    return choiceMap[String(selectedValue)];
  }

  const likertEntry = LIKERT_INSIGHTS[question.id];
  if (likertEntry && question.type === "likert_5") {
    const num = Number(selectedValue);
    if (Number.isNaN(num)) return undefined;
    if (num >= 4) return likertEntry.high;
    if (num <= 2) return likertEntry.low;
    return likertEntry.neutral;
  }

  return undefined;
}
