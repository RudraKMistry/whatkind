import type { Metadata } from "next";
import "./globals.css";

function resolveMetadataBase(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) {
    return new URL(explicit);
  }
  if (process.env.VERCEL_URL) {
    return new URL(`https://${process.env.VERCEL_URL}`);
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: "WhatKind | Personality, Thinking & Values Quizzes",
    template: "%s | WhatKind",
  },
  description:
    "Discover WhatKind of thinker, strategist, and human you are through short personality, IQ, ethics, and character quizzes.",
  openGraph: {
    type: "website",
    siteName: "WhatKind",
    title: "WhatKind | Personality, Thinking & Values Quizzes",
    description:
      "Short, sharp quizzes on personality, cognitive IQ, moral alignment, and character matches—built to reveal WhatKind drives your choices.",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "WhatKind | Personality, Thinking & Values Quizzes",
    description:
      "Discover WhatKind of mind runs your choices with instant charts and deep personalized breakdowns.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-canvas text-charcoal-900 font-sans selection:bg-primary-soft selection:text-primary-active">
        <div className="flex min-h-screen flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
