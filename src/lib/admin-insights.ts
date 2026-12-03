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
  q_hp_s8: {
    opt_a: "High relational integrity; rejects status advancement that requires betraying trust",
    opt_b: "Public whistleblower instinct; confronts corrupt power openly regardless of blowback",
    opt_c: "Strategic problem-solver; protects allies while still showcasing competence",
    opt_d: "Transactional climber; willing to sacrifice a peer for rapid institutional advancement",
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
    high: "Pride-guarded; views admitting mistakes to rivals as weakness",
    low: "Emotionally mature; willing to own mistakes even toward rivals",
    neutral: "Selective humility depending on relationship and stakes",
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
    high: "Social icebreaker; initiates conversation in quiet rooms with acquaintances",
    low: "Quiet observer; waits for others to start group conversation",
    neutral: "Situational conversationalist; breaks the ice occasionally",
  },
  q_mbti_ei6: {
    high: "Low-key socializer; prefers intimate one-on-one time or solitude over big crowds",
    low: "Crowd-energized; prefers bustling group gatherings over quiet nights",
    neutral: "Balanced comfort between quiet nights and lively groups",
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
    high: "Concrete observer; recalls tangible details (colors, layouts, exact words) vividly",
    low: "Abstract pattern-scanner; retains overall atmosphere and deeper meaning over details",
    neutral: "Balances concrete recall with big-picture impressions",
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
    high: "Principle-first arbiter; weighs agreed rules and logic ahead of hurt feelings in disputes",
    low: "Harmony-first mediator; prioritizes emotional impact before rule enforcement",
    neutral: "Balances fair logic with emotional care during conflicts",
  },
  q_mbti_tf5: {
    high: "Mechanics-first evaluator; tests numbers and logic before considering emotional impact",
    low: "People-first evaluator; considers human impact before technical mechanics",
    neutral: "Weighs practical mechanics alongside interpersonal impact",
  },
  q_mbti_jp2: {
    high: "Spontaneous scheduler; prefers open weekends and in-the-moment choices",
    low: "Advance planner; prefers locking in plans days ahead",
    neutral: "Mixes loose advance structure with spontaneous room",
  },
  q_mbti_jp4: {
    high: "High friction tolerance for shifting plans; adapts smoothly without attachment to prior agreements",
    low: "Expectation-anchored; feels clear internal friction when agreed plans shift last minute",
    neutral: "Adaptable within reason; handles minor detours without losing stride",
  },
  q_mbti_jp5: {
    high: "Methodical organizer; naturally breaks goals into step-by-step checklists upfront",
    low: "Organic improvisor; dives into goals without pre-built checklists",
    neutral: "Uses light checklists for complex goals",
  },
  // Moral Alignment upgraded projective items (10)
  q_order_2: {
    high: "Pragmatic rule-bender; bypasses inefficient or unenforced procedures without hesitation",
    low: "Consistent rule-keeper; follows established protocols even without active enforcement",
    neutral: "Flexible compliance; weighs convenience against official expectations",
  },
  q_morality_2: {
    high: "Sabotage-tolerant competitor; willing to undermine rivals' reputations to win",
    low: "Clean-play ethic; refuses covert sabotage even in tight competitions",
    neutral: "Competitive edge tempered by reluctance to cross ethical lines",
  },
  q_morality_3: {
    high: "Exploitative ethics toward individuals; pockets accidental change from small vendors",
    low: "Strict personal honesty; returns accidental over-change even when unnoticed",
    neutral: "Situational honesty; conflicted between windfall convenience and fairness",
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
    high: "Exploitative opportunism; knowingly accepts unfairly lopsided deals without warning others",
    low: "Protective fairness; flags lopsided errors rather than taking advantage",
    neutral: "Mixed restraint on lopsided deals depending on context",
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
    high: "High anti-codification autonomy; invents own rules rather than following formal codes",
    low: "Code-respecting; anchors choices to formal expectations and established standards",
    neutral: "Balances personal discretion with respect for formal codes",
  },
  q_morality_12: {
    high: "Disproportionate vengeance drive; seeks to make wrongdoers suffer more in return",
    low: "Restorative restraint; rejects disproportionate retaliation after conflict",
    neutral: "Measured accountability without disproportionate payback",
  },
  // Dark Triad upgraded projective items (11)
  q_dt_m1: {
    high: "Calculated flattery & emotional mirroring used deliberately as persuasion leverage",
    low: "Unfiltered authenticity; avoids strategic flattery to manufacture compliance",
    neutral: "Tactful communicator; adapts tone lightly without deliberate manipulation",
  },
  q_dt_n1: {
    high: "Authority entitlement; feels frustrated when groups do not defer to them",
    low: "Egalitarian team member; comfortable sharing or stepping back from authority",
    neutral: "Moderate leadership preference without entitlement frustration",
  },
  q_dt_m2: {
    high: "Strategic intelligence-gatherer; catalogs others' vulnerabilities for negotiation leverage",
    low: "Open-book negotiator; avoids mining personal insecurities for tactical advantage",
    neutral: "Observant listener; notices cues without systematically weaponizing them",
  },
  q_dt_p2: {
    high: "Reckless thrill-seeking; pushes limits even when warned others could get hurt",
    low: "Cautious & harm-aware; avoids reckless risks when others' safety is warned",
    neutral: "Moderate risk tolerance without disregarding warnings of harm",
  },
  q_dt_n4: {
    high: "Grandiose superiority belief; views self as more gifted and destined than ordinary peers",
    low: "Grounded egalitarianism; feels no innate superiority over ordinary peers",
    neutral: "Healthy ambition without grandiose superiority over others",
  },
  q_dt_p4: {
    high: "Vindictive retaliation drive; ensures anyone who crosses them pays for it",
    low: "Low vindictiveness; releases slights without pursuing payback",
    neutral: "Guarded boundary-setter without active retaliation",
  },
  q_dt_m5: {
    high: "Purely extractive networking; stays close to disliked people solely to use them later",
    low: "Genuine relationship filter; refuses fake closeness purely for extraction",
    neutral: "Pragmatic civility without heavy extractive intent",
  },
  q_dt_n7: {
    high: "Strong exclusivity & status gratification; energized by velvet-rope prestige",
    low: "Low elitism drive; indifferent to exclusive status markers or VIP circles",
    neutral: "Mild appreciation for earned access without strong status fixation",
  },
  q_dt_p7: {
    high: "Callous outcome bias; dismisses harm or bent rules as mere slowdowns",
    low: "Conscientious actor; refuses results that require bending rules or hurting people",
    neutral: "Pragmatic balance between moving fast and respecting boundaries",
  },
  q_dt_m8: {
    high: "Indirect tactical patience; lets rivals overextend and self-sabotage quietly",
    low: "Direct engagement style; prefers straightforward debate over quiet traps",
    neutral: "Selective restraint; picks battles rather than always confronting head-on",
  },
  q_dt_p8: {
    high: "Callous emotional irritation; feels annoyed rather than sympathetic when others panic or cry",
    low: "High affective empathy; feels natural care when others are distressed",
    neutral: "Controlled composure without irritation at others' distress",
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
