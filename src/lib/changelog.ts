export const CURRENT_APP_VERSION = "1.0";

export interface UpdateLogRelease {
  version: string;
  date: string;
  title: string;
  items: readonly string[];
}

export const UPDATE_LOG_RELEASES: readonly UpdateLogRelease[] = [
  {
    version: "1.0",
    date: "Dec 2026",
    title: "WhatKind Initial Launch",
    items: [
      "Five quizzes ready to explore: MBTI 16, Pattern & Logic IQ, Moral Values, Dark Triad, and Harry Potter Character Match.",
      "Instant visual result charts paired with clear, everyday explanations.",
      "Shareable result links with rich preview cards so friends see your actual charts before trying the test.",
      "Interactive welcome scroll showcase with smoother card animations across desktop and mobile.",
      "One-time account setup, a keyboard-friendly dashboard tour for new users, and an in-app update log.",
    ],
  },
];
