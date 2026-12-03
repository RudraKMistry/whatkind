import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, FileText } from "lucide-react";
import { DEFAULT_TC_VERSION, DEFAULT_TERMS_AND_CONDITIONS } from "@/lib/terms";

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-charcoal-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-canvas-subtle border border-border font-mono text-[12px] text-charcoal-900"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function renderLegalBlocks(markdown: string): React.ReactNode[] {
  const lines = markdown.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let listBuffer: string[] = [];
  let paragraphBuffer: string[] = [];

  const flushParagraph = (key: string) => {
    if (paragraphBuffer.length === 0) return;
    const joined = paragraphBuffer.join(" ").trim();
    paragraphBuffer = [];
    if (joined) {
      nodes.push(
        <p key={key} className="text-sm text-charcoal-700 leading-relaxed">
          {renderInlineFormatting(joined)}
        </p>
      );
    }
  };

  const flushList = (key: string) => {
    if (listBuffer.length === 0) return;
    const items = listBuffer;
    listBuffer = [];
    nodes.push(
      <ul key={key} className="list-disc pl-5 space-y-2 text-sm text-charcoal-700 leading-relaxed">
        {items.map((item, idx) => (
          <li key={`${key}-${idx}`}>{renderInlineFormatting(item)}</li>
        ))}
      </ul>
    );
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();

    if (!line) {
      flushParagraph(`p-${idx}`);
      flushList(`ul-${idx}`);
      return;
    }

    if (line === "---") {
      flushParagraph(`p-${idx}`);
      flushList(`ul-${idx}`);
      nodes.push(<hr key={`hr-${idx}`} className="border-border my-4" />);
      return;
    }

    if (line.startsWith("# ")) {
      flushParagraph(`p-${idx}`);
      flushList(`ul-${idx}`);
      nodes.push(
        <h1 key={`h1-${idx}`} className="text-xl sm:text-2xl font-bold text-charcoal-900 tracking-tight pt-1">
          {renderInlineFormatting(line.slice(2))}
        </h1>
      );
      return;
    }

    if (line.startsWith("## ")) {
      flushParagraph(`p-${idx}`);
      flushList(`ul-${idx}`);
      nodes.push(
        <h2 key={`h2-${idx}`} className="text-base sm:text-lg font-bold text-charcoal-900 pt-3 border-b border-border/60 pb-1.5">
          {renderInlineFormatting(line.slice(3))}
        </h2>
      );
      return;
    }

    if (line.startsWith("- ")) {
      flushParagraph(`p-${idx}`);
      listBuffer.push(line.slice(2));
      return;
    }

    flushList(`ul-${idx}`);
    paragraphBuffer.push(line);
  });

  flushParagraph("p-end");
  flushList("ul-end");
  return nodes;
}

export default function TermsPage() {
  return (
    <main className="flex-1 bg-canvas px-4 py-8 sm:py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-border bg-surface hover:bg-canvas-subtle text-xs sm:text-sm font-semibold text-charcoal-900 shadow-warm-xs transition-colors"
          >
            <ArrowLeft className="h-4 w-4 text-primary" />
            <span>Back to Portal</span>
          </Link>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-border bg-surface text-xs font-mono font-semibold text-charcoal-700 shadow-warm-xs">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            <span>Version {DEFAULT_TC_VERSION}</span>
          </div>
        </div>

        <article className="rounded-tactile border border-border bg-surface p-6 sm:p-10 shadow-warm-xl space-y-4">
          <div className="flex items-center gap-2.5 text-primary text-xs font-semibold uppercase tracking-wider border-b border-border pb-3">
            <FileText className="h-4 w-4 shrink-0" />
            <span>Legal Agreement &amp; Privacy Disclosure</span>
          </div>

          <div className="space-y-3.5">
            {renderLegalBlocks(DEFAULT_TERMS_AND_CONDITIONS)}
          </div>
        </article>

        <div className="flex justify-center pb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-semibold shadow-warm-sm transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Return to WhatKind Quizzes</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
