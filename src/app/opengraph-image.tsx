import { ImageResponse } from "next/og";

export const runtime = "edge";

export const alt = "WhatKind — Personality, Thinking & Values Quizzes";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FBF9F5",
          padding: "64px 72px",
          border: "12px solid #E7E2D8",
          color: "#1C1917",
          fontFamily: "system-ui, -apple-system, sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              padding: "10px 22px",
              borderRadius: "999px",
              border: "2px solid #D97706",
              backgroundColor: "#FEF3C7",
              color: "#92400E",
              fontSize: "24px",
              fontWeight: 700,
            }}
          >
            WhatKind
          </div>
          <div style={{ fontSize: "22px", color: "#57534E", fontWeight: 600 }}>
            Personality · IQ · Ethics · Fandom
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "980px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#1C1917",
            }}
          >
            Discover WhatKind of Mind Runs Your Choices.
          </div>
          <div
            style={{
              fontSize: "28px",
              lineHeight: 1.4,
              color: "#57534E",
            }}
          >
            Short, sharp quizzes on personality, logic, values, and character matches with instant charts and detailed breakdowns.
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
          {[
            "MBTI 16 Types",
            "Cognitive IQ",
            "Moral Alignment",
            "Dark Triad",
            "Harry Potter Match",
          ].map((item) => (
            <div
              key={item}
              style={{
                padding: "10px 20px",
                borderRadius: "10px",
                backgroundColor: "#FFFFFF",
                border: "2px solid #E7E2D8",
                fontSize: "22px",
                fontWeight: 600,
                color: "#292524",
              }}
            >
              {item}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
