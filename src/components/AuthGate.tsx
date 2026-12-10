"use client";

import React, { useState } from "react";
import { Briefcase, Loader2, LogIn, Sparkles, UserPlus } from "lucide-react";
import { LOCAL_DEMO_USER, useApp } from "@/components/AppProvider";
import { AppShell } from "@/components/AppShell";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const {
    user,
    db,
    authLoading,
    dataLoading,
    firebaseEnabled,
    signInLocal,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
  } = useApp();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localName, setLocalName] = useState("");
  const [localEmail, setLocalEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  if (authLoading || (user && dataLoading && !db)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#f7f7fa] text-neutral-800 dark:bg-[#09090b] dark:text-neutral-200">
        <Loader2 className="h-8 w-8 animate-spin text-brand-600 dark:text-brand-400" />
        <p className="text-sm text-neutral-500 dark:text-neutral-400">
          Loading ApplyEasy...
        </p>
      </div>
    );
  }

  if (user) {
    if (db && db.profile.onboardingCompleted === false) {
      return (
        <div className="min-h-screen bg-[#f7f7fa] text-neutral-950 dark:bg-[#09090b] dark:text-neutral-100">
          <OnboardingWizard />
        </div>
      );
    }
    return <AppShell>{children}</AppShell>;
  }

  async function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setSubmitting(true);
    try {
      if (mode === "signin") {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Authentication failed"
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogle() {
    setAuthError(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Google Sign-In failed"
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleLocalNewTenant(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = localEmail.trim() || "user@example.com";
    const cleanName = localName.trim() || "New User";
    const slug =
      cleanEmail
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || `user-${Date.now()}`;
    signInLocal({
      uid: `local-${slug}`,
      email: cleanEmail,
      displayName: cleanName,
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f7fa] px-4 py-8 dark:bg-[#09090b]">
      <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-neutral-800 dark:bg-[#131317] dark:shadow-xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-neutral-950 text-white dark:bg-brand-600">
            <Briefcase className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-neutral-950 dark:text-white">
              ApplyEasy
            </h1>
            <p className="text-xs text-neutral-500 dark:text-neutral-400">
              Multi-User Job Application Assistant
            </p>
          </div>
        </div>

        {!firebaseEnabled ? (
          <div className="space-y-4">
            <form
              onSubmit={handleLocalNewTenant}
              className="space-y-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-black"
            >
              <p className="text-xs font-bold text-brand-600 dark:text-brand-400">
                Sign In / Create Local Workspace
              </p>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Enter your name & email to create an isolated workspace and
                upload your own 2–3 resumes.
              </p>
              <input
                type="text"
                required
                value={localName}
                onChange={(e) => setLocalName(e.target.value)}
                placeholder="Your Full Name"
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-brand-600 dark:border-neutral-700 dark:bg-transparent dark:text-white"
              />
              <input
                type="email"
                required
                value={localEmail}
                onChange={(e) => setLocalEmail(e.target.value)}
                placeholder="your.email@example.com"
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none focus:border-brand-600 dark:border-neutral-700 dark:bg-transparent dark:text-white"
              />
              <button
                type="submit"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-500"
              >
                <UserPlus className="h-4 w-4" />
                Start / Open My Workspace
              </button>
            </form>

            <button
              type="button"
              onClick={() => signInLocal(LOCAL_DEMO_USER)}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-xs font-semibold text-neutral-800 transition hover:bg-neutral-50 dark:border-neutral-700 dark:bg-transparent dark:text-neutral-200 dark:hover:bg-neutral-900"
            >
              <Sparkles className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              Continue with Demo Account (Soyanshu)
            </button>
          </div>
        ) : (
          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {authError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                {authError}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-neutral-950 outline-none focus:border-brand-600 dark:border-neutral-700 dark:bg-transparent dark:text-white"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
                Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-white px-3.5 text-sm text-neutral-950 outline-none focus:border-brand-600 dark:border-neutral-700 dark:bg-transparent dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === "signin" ? (
                <LogIn className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              {mode === "signin" ? "Sign In" : "Create Account"}
            </button>

            <button
              type="button"
              onClick={handleGoogle}
              disabled={submitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm font-semibold text-neutral-900 transition hover:bg-neutral-50 dark:border-neutral-700 dark:bg-transparent dark:text-white dark:hover:bg-neutral-900"
            >
              Continue with Google
            </button>

            <p className="text-center text-xs text-neutral-500 dark:text-neutral-400">
              {mode === "signin"
                ? "First time here?"
                : "Already have an account?"}{" "}
              <button
                type="button"
                onClick={() =>
                  setMode((m) => (m === "signin" ? "signup" : "signin"))
                }
                className="font-semibold text-brand-600 hover:underline dark:text-brand-400"
              >
                {mode === "signin" ? "Create account" : "Sign in"}
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
