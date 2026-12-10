"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Briefcase,
  FolderGit2,
  Home,
  KanbanSquare,
  Moon,
  PlusCircle,
  Sun,
  UserCircle2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { PwaManager } from "@/components/pwa/PwaManager";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/add-jd", label: "Add JD", icon: PlusCircle },
  { href: "/tracker", label: "Tracker", icon: KanbanSquare },
  { href: "/projects", label: "Projects", icon: FolderGit2 },
  { href: "/profile", label: "Profile", icon: UserCircle2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, theme, toggleTheme, error, clearError } = useApp();

  return (
    <div className="min-h-screen pb-safe-nav">
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-md dark:border-neutral-800 dark:bg-[#09090B]/95">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-neutral-950 text-white shadow-sm dark:bg-brand-600">
              <Briefcase className="h-4 w-4" />
            </div>
            <span className="text-base font-extrabold tracking-tight text-neutral-950 dark:text-white">
              ApplyEasy
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <span className="rounded-full border border-brand-500/25 bg-brand-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-brand-600 dark:text-brand-300">
              {user?.mode === "firebase" ? "Firebase" : "Local Dev"}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-900"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-3 px-4 py-4">
        <PwaManager />
        {error && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            <span>{error}</span>
            <button
              type="button"
              onClick={clearError}
              className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold hover:bg-rose-500/20"
            >
              Dismiss
            </button>
          </div>
        )}
        {children}
      </main>

      <nav
        aria-label="Bottom Navigation"
        className="bottom-nav-safe fixed inset-x-0 bottom-0 z-40 border-t border-neutral-200 bg-white/95 backdrop-blur-md dark:border-neutral-800 dark:bg-[#09090B]/95"
      >
        <div className="mx-auto grid max-w-3xl grid-cols-5">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition ${
                  active
                    ? "text-brand-600 dark:text-brand-400"
                    : "text-neutral-500 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-neutral-100"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${active ? "stroke-[2.4]" : "stroke-[1.8]"}`}
                />
                <span>{label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
