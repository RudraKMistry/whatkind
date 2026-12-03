import React from "react";
import Link from "next/link";
import { isAuthenticatedAdmin } from "@/lib/auth";
import { AdminNavLinks } from "@/components/admin/AdminNavLinks";
import { ApertureIrisMark } from "@/components/admin/ApertureReveal";
import "@/components/admin/admin-atelier.css";
import { LogOut, ExternalLink, Download, FileJson } from "lucide-react";

export const dynamic = "force-dynamic";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isAuth = isAuthenticatedAdmin();

  if (!isAuth) {
    return (
      <div className="atelier-admin min-h-screen flex flex-col">
        <main className="flex-1 w-full">{children}</main>
      </div>
    );
  }

  return (
    <div className="atelier-admin min-h-screen flex flex-col">
      {/* Top Administrative Masthead */}
      <header className="atelier-shelf border-b sticky top-0 z-40">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex items-center justify-between gap-4">
          {/* Brand & Section Navigation */}
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <Link
              href="/admin"
              className="flex items-center gap-2.5 py-2.5 shrink-0 group"
            >
              <ApertureIrisMark size={28} label="WhatKind Admin Iris" />
              <div className="hidden sm:block leading-tight">
                <span className="atelier-display font-semibold text-[#201E1B] text-sm block">
                  WhatKind
                </span>
                <span className="atelier-mono text-[10px] uppercase tracking-[0.14em] text-[#595247] block">
                  Admin Atelier
                </span>
              </div>
            </Link>

            <span
              aria-hidden="true"
              className="h-5 w-px bg-[#D8D0C1] hidden sm:block shrink-0"
            />

            <AdminNavLinks />
          </div>

          {/* Quick Utility Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <a
              href="/api/export?format=csv"
              download
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#D8D0C1] bg-[#F5F1E8] hover:bg-[#FAF7F2] text-[#201E1B] text-xs font-medium transition-colors"
              title="Download all quiz answers in CSV format"
            >
              <Download className="h-3.5 w-3.5 text-[#8C4A32]" />
              <span className="hidden lg:inline atelier-mono text-[11px] tracking-wide">
                CSV
              </span>
            </a>

            <a
              href="/api/export?format=json"
              download
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#D8D0C1] bg-[#F5F1E8] hover:bg-[#FAF7F2] text-[#201E1B] text-xs font-medium transition-colors"
              title="Download all quiz answers in JSON format"
            >
              <FileJson className="h-3.5 w-3.5 text-[#595247]" />
              <span className="hidden lg:inline atelier-mono text-[11px] tracking-wide">
                JSON
              </span>
            </a>

            <span
              aria-hidden="true"
              className="h-4 w-px bg-[#D8D0C1] hidden sm:block"
            />

            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-[#595247] hover:text-[#201E1B] transition-colors p-2 rounded hover:bg-[#F5F1E8]"
              title="Open Public Home Page"
              aria-label="Open Public Home Page"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <form action="/api/admin/logout" method="POST">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 text-xs text-[#595247] hover:text-[#B33F32] transition-colors px-2 py-1.5 rounded hover:bg-[#F5F1E8]"
                title="Sign out"
                aria-label="Sign out of Admin"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden xl:inline text-[11px] font-medium">
                  Sign Out
                </span>
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Admin Content Viewport */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-12 py-8 lg:py-10">
        {children}
      </main>
    </div>
  );
}
