"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  FileUp,
  KeyRound,
  LayoutTemplate,
  Loader2,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  getClientGeminiKey,
  getClientGeminiModel,
  getClientGroqKey,
  hasClientAiKey,
  setClientGeminiKey,
  setClientGeminiModel,
  setClientGroqKey,
} from "@/lib/ai/client-ai";
import { GEMINI_MODEL_OPTIONS } from "@/lib/ai/models";
import {
  MissingClientAiKeyError,
  parseResumesClient,
  readResumeFileForParsing,
  type UploadedResumeFile,
} from "@/lib/ai/parse-resumes-client";
import {
  buildProfileAndProjectsFromParsed,
  mergeProfileAndProjects,
} from "@/lib/ai/resume-parser";
import type { Profile, Project, ResumeTemplateId } from "@/types/models";

interface OnboardingWizardProps {
  mode?: "onboarding" | "merge";
  onCancel?: () => void;
  onMerged?: (summaryText: string) => void;
}

export function OnboardingWizard({
  mode = "onboarding",
  onCancel,
  onMerged,
}: OnboardingWizardProps) {
  const { user, db, completeOnboarding, mergeProfileFromResumes, resetToSeedData } =
    useApp();

  const isMergeMode = mode === "merge";

  const [step, setStep] = useState<1 | 2 | 3>(() =>
    mode === "merge" && hasClientAiKey(user?.uid) ? 2 : 1
  );
  const [geminiKey, setGeminiKey] = useState(() =>
    getClientGeminiKey(user?.uid)
  );
  const [geminiModel, setGeminiModel] = useState(() =>
    getClientGeminiModel(user?.uid)
  );
  const [groqKey, setGroqKey] = useState(() => getClientGroqKey(user?.uid));
  const [files, setFiles] = useState<UploadedResumeFile[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [preferredTemplate, setPreferredTemplate] =
    useState<ResumeTemplateId>("template_1");

  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missingKey, setMissingKey] = useState(false);

  const [draftProfile, setDraftProfile] = useState<Profile | null>(null);
  const [draftProjects, setDraftProjects] = useState<Project[]>([]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files ?? []);
    if (list.length === 0) return;
    setError(null);
    try {
      const remainingSlots = Math.max(0, 3 - files.length);
      const selected = list.slice(0, remainingSlots);
      const loaded = await Promise.all(selected.map(readResumeFileForParsing));
      setFiles((prev) => [...prev, ...loaded].slice(0, 3));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to read file");
    }
    e.target.value = "";
  }

  async function handleAnalyzeResumes(allowDemoFallback = false) {
    setError(null);
    setMissingKey(false);
    setAnalyzing(true);
    setAnalysisStatus("Preparing resumes...");

    if (user?.uid) {
      if (geminiKey.trim()) setClientGeminiKey(geminiKey.trim(), user.uid);
      setClientGeminiModel(geminiModel, user.uid);
      if (groqKey.trim()) setClientGroqKey(groqKey.trim(), user.uid);
    }

    try {
      const parsed = await parseResumesClient({
        files,
        pastedText,
        uid: user?.uid,
        fallbackName: user?.displayName ?? "Student",
        fallbackEmail: user?.email ?? "",
        allowDemoFallback,
        onStatus: setAnalysisStatus,
      });

      const built = buildProfileAndProjectsFromParsed(
        parsed,
        user?.email ?? "",
        user?.displayName ?? "",
        preferredTemplate
      );
      setDraftProfile(built.profile);
      setDraftProjects(built.projects);
      setStep(3);
    } catch (err) {
      if (err instanceof MissingClientAiKeyError) {
        setMissingKey(true);
      }
      setError(err instanceof Error ? err.message : "Resume analysis failed");
    } finally {
      setAnalyzing(false);
      setAnalysisStatus("");
    }
  }

  async function handleFinishOnboarding() {
    if (!draftProfile) return;
    setSaving(true);
    setError(null);
    try {
      if (isMergeMode) {
        const stats = await mergeProfileFromResumes(draftProfile, draftProjects);
        const summaryText = stats
          ? `Added +${stats.addedSkills} skill(s), +${stats.addedProjects} project(s), +${stats.addedExperience} experience(s), +${stats.addedCoursework} coursework (skipped ${stats.skippedDuplicateProjects} duplicate project(s) & ${stats.skippedSkills} existing skill(s)).`
          : "Merged new details into your profile.";
        if (onMerged) onMerged(summaryText);
        if (onCancel) onCancel();
      } else {
        await completeOnboarding(
          { ...draftProfile, preferredTemplate },
          draftProjects
        );
        if (onCancel) onCancel();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save profile"
      );
    } finally {
      setSaving(false);
    }
  }

  const mergePreview =
    isMergeMode && db && draftProfile
      ? mergeProfileAndProjects(
          db.profile,
          db.projects,
          draftProfile,
          draftProjects
        )
      : null;

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <div className="rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-400">
              {isMergeMode ? "Expand Your Profile" : "Welcome to ApplyEasy"}
            </p>
            <h1 className="mt-0.5 text-xl font-bold">
              {isMergeMode
                ? "Add Skills, Projects & Experiences"
                : "Set Up Your Personal Workspace"}
            </h1>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl border border-neutral-800 px-3 py-1.5 text-xs font-semibold text-neutral-300"
            >
              Close
            </button>
          )}
        </div>

        {/* Stepper */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
          <div
            className={`rounded-xl py-2 ${
              step === 1
                ? "bg-brand-600 text-white"
                : "bg-black text-neutral-400"
            }`}
          >
            1. Gemini Key
          </div>
          <div
            className={`rounded-xl py-2 ${
              step === 2
                ? "bg-brand-600 text-white"
                : "bg-black text-neutral-400"
            }`}
          >
            2. Upload Resumes
          </div>
          <div
            className={`rounded-xl py-2 ${
              step === 3
                ? "bg-brand-600 text-white"
                : "bg-black text-neutral-400"
            }`}
          >
            3. Review & Format
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          <p>{error}</p>
          {step === 2 && (missingKey || files.length > 0 || pastedText.trim().length > 0) && (
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleAnalyzeResumes(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600/30 px-3 py-1.5 text-xs font-semibold text-brand-300 hover:bg-brand-600/40"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Retry AI
              </button>
              <button
                type="button"
                onClick={() => void handleAnalyzeResumes(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Use Offline Smart Parser (Instant)
              </button>
            </div>
          )}
        </div>
      )}

      {/* Step 1: Gemini API Key */}
      {step === 1 && (
        <section className="space-y-4 rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-brand-400" />
            <h2 className="text-base font-bold">
              Connect Your Own Free Gemini API Key
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-neutral-400">
            ApplyEasy uses your own Google Gemini API key (free tier from{" "}
            <a
              href="https://aistudio.google.com/apikey"
              target="_blank"
              rel="noreferrer"
              className="text-brand-400 underline"
            >
              aistudio.google.com/apikey
            </a>
            ) to parse your resumes, analyze JDs, and tailor bullets. Your key
            is stored locally in your browser for your account only.
          </p>

          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="AIzaSy... (Google AI Studio key)"
            className="min-h-[46px] w-full rounded-xl border border-neutral-700 bg-black px-3.5 text-sm outline-none focus:border-brand-500"
          />

          <div className="space-y-3 rounded-xl border border-neutral-800 bg-black/70 p-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-300">
                Gemini Model (Auto rotates on 503 traffic spikes)
              </label>
              <select
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                className="min-h-[40px] w-full rounded-xl border border-neutral-700 bg-black px-3 text-xs text-neutral-200 outline-none focus:border-brand-500"
              >
                {GEMINI_MODEL_OPTIONS.map((opt) => (
                  <option key={opt.value || "auto"} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-300">
                Optional Free Backup: Groq API Key (Used automatically if Gemini returns 503)
              </label>
              <input
                type="password"
                value={groqKey}
                onChange={(e) => setGroqKey(e.target.value)}
                placeholder="gsk_... (free at console.groq.com/keys, no card)"
                className="min-h-[40px] w-full rounded-xl border border-neutral-700 bg-black px-3 text-xs outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                if (user?.uid) {
                  if (geminiKey.trim()) {
                    setClientGeminiKey(geminiKey.trim(), user.uid);
                  }
                  setClientGeminiModel(geminiModel, user.uid);
                  if (groqKey.trim()) {
                    setClientGroqKey(groqKey.trim(), user.uid);
                  }
                }
                setStep(2);
              }}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-500"
            >
              {geminiKey.trim() || groqKey.trim() ? "Save Key & Continue" : "Continue"}
            </button>
          </div>

          <div className="border-t border-neutral-800 pt-3 text-center">
            <button
              type="button"
              onClick={() => void resetToSeedData()}
              className="text-xs text-neutral-400 underline hover:text-neutral-200"
            >
              Or load Soyanshu Demo Profile to explore immediately
            </button>
          </div>
        </section>
      )}

      {/* Step 2: Upload 2-3 Initial Resumes */}
      {step === 2 && (
        <section className="space-y-4 rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
          <div className="flex items-center gap-2">
            <FileUp className="h-5 w-5 text-brand-400" />
            <h2 className="text-base font-bold">
              Upload 2–3 of Your Existing Resumes
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-neutral-400">
            Upload different versions of your resume (PDF, TXT, or LaTeX `.tex`).
            AI will merge all your education, work experience, projects, skills,
            certifications, and extracurriculars into one verified Project Bank.
          </p>

          <label className="flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-neutral-700 bg-black p-4 text-center transition hover:border-brand-500">
            <FileUp className="h-6 w-6 text-brand-400" />
            <span className="text-xs font-semibold text-neutral-200">
              Tap to select up to 3 resumes (.pdf, .txt, .tex)
            </span>
            <span className="text-[11px] text-neutral-500">
              {files.length}/3 files selected
            </span>
            <input
              type="file"
              multiple
              accept=".pdf,.txt,.tex,.md,application/pdf,text/plain"
              onChange={(e) => void handleFileSelect(e)}
              className="hidden"
            />
          </label>

          {files.length > 0 && (
            <div className="space-y-2">
              {files.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-neutral-800 bg-black px-3 py-2 text-xs"
                >
                  <span className="truncate font-medium text-neutral-200">
                    {f.name} ({Math.max(1, Math.round(f.size / 1024))} KB)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setFiles((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              Or paste resume text / LaTeX source directly (optional)
            </label>
            <textarea
              rows={4}
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              placeholder="Paste resume content if you don't have a file handy..."
              className="w-full rounded-xl border border-neutral-700 bg-black p-3 text-xs outline-none focus:border-brand-500"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-[46px] rounded-xl border border-neutral-700 px-4 text-xs font-semibold"
            >
              Back
            </button>
            <button
              type="button"
              disabled={
                analyzing || (files.length === 0 && pastedText.trim().length < 30)
              }
              onClick={() => void handleAnalyzeResumes(false)}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="truncate">
                    {analysisStatus || "Analyzing & Building Profile..."}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Build My Profile & Project Bank
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Step 3: Review & Pick Default Resume Format */}
      {step === 3 && draftProfile && (
        <section className="space-y-4 rounded-2xl border border-neutral-800 bg-neutral-950 p-5">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-bold">
              {isMergeMode
                ? "Review New Additions (Duplicates Filtered)"
                : "Review Extracted Profile & Choose Format"}
            </h2>
          </div>

          {mergePreview && (
            <div className="rounded-xl border border-brand-500/30 bg-brand-500/10 p-3 text-xs">
              <p className="font-bold text-brand-400">
                Duplicate Check Summary
              </p>
              <p className="mt-1 text-neutral-300">
                Will add{" "}
                <strong>+{mergePreview.stats.addedSkills} skills</strong>,{" "}
                <strong>+{mergePreview.stats.addedProjects} projects</strong>,{" "}
                <strong>
                  +{mergePreview.stats.addedExperience} experience
                </strong>
                ,{" "}
                <strong>
                  +{mergePreview.stats.addedCoursework} coursework
                </strong>
                ,{" "}
                <strong>
                  +{mergePreview.stats.addedAchievements} achievements
                </strong>
                , and{" "}
                <strong>
                  +{mergePreview.stats.addedCertifications} certifications
                </strong>
                .
              </p>
              {(mergePreview.stats.skippedDuplicateProjects > 0 ||
                mergePreview.stats.skippedSkills > 0) && (
                <p className="mt-1 text-[11px] text-neutral-400">
                  Auto-skipped{" "}
                  {mergePreview.stats.skippedDuplicateProjects} duplicate
                  project(s) and {mergePreview.stats.skippedSkills} existing
                  skill(s) already in your profile.
                </p>
              )}
            </div>
          )}

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">
                Full Name
              </label>
              <input
                type="text"
                value={draftProfile.name}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, name: e.target.value })
                }
                className="min-h-[40px] w-full rounded-xl border border-neutral-700 bg-black px-3 text-xs font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">
                Email
              </label>
              <input
                type="email"
                value={draftProfile.email}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, email: e.target.value })
                }
                className="min-h-[40px] w-full rounded-xl border border-neutral-700 bg-black px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">
                LinkedIn
              </label>
              <input
                type="text"
                value={draftProfile.linkedin}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, linkedin: e.target.value })
                }
                className="min-h-[40px] w-full rounded-xl border border-neutral-700 bg-black px-3 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-neutral-400">
                GitHub
              </label>
              <input
                type="text"
                value={draftProfile.github}
                onChange={(e) =>
                  setDraftProfile({ ...draftProfile, github: e.target.value })
                }
                className="min-h-[40px] w-full rounded-xl border border-neutral-700 bg-black px-3 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-black p-3 text-center text-xs">
            <div>
              <p className="text-base font-bold">
                {draftProfile.education.length}
              </p>
              <p className="text-[11px] text-neutral-400">Education</p>
            </div>
            <div>
              <p className="text-base font-bold">
                {draftProfile.experience.length}
              </p>
              <p className="text-[11px] text-neutral-400">Experience</p>
            </div>
            <div>
              <p className="text-base font-bold">
                {draftProfile.skills.flatMap((s) => s.items).length}
              </p>
              <p className="text-[11px] text-neutral-400">Skills</p>
            </div>
          </div>

          {/* Extracted Projects */}
          <div className="space-y-2">
            <p className="text-xs font-bold">
              Extracted Projects ({draftProjects.length})
            </p>
            {draftProjects.map((p) => (
              <div
                key={p.id}
                className="flex items-start justify-between gap-2 rounded-xl border border-neutral-800 bg-black p-3 text-xs"
              >
                <div>
                  <p className="font-bold">{p.title}</p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    {p.summary}
                  </p>
                  <p className="mt-1 text-[10px] text-emerald-400">
                    {p.tools.join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraftProjects((prev) =>
                      prev.filter((item) => item.id !== p.id)
                    )
                  }
                  className="text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Preferred Resume Format (only during initial onboarding) */}
          {!isMergeMode && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <LayoutTemplate className="h-4 w-4 text-brand-400" />
                <span>Default Resume Format (You can switch anytime)</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPreferredTemplate("template_1")}
                  className={`rounded-xl border p-3 text-left text-xs transition ${
                    preferredTemplate === "template_1"
                      ? "border-brand-500 bg-brand-600/15"
                      : "border-neutral-800 bg-black"
                  }`}
                >
                  <p className="font-bold">Template 1: Classic Blue (A4)</p>
                  <p className="mt-1 text-[11px] text-neutral-400">
                    Navy-blue section headings, compact sub-project blocks,
                    tabular skills.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setPreferredTemplate("template_2")}
                  className={`rounded-xl border p-3 text-left text-xs transition ${
                    preferredTemplate === "template_2"
                      ? "border-brand-500 bg-brand-600/15"
                      : "border-neutral-800 bg-black"
                  }`}
                >
                  <p className="font-bold">
                    Template 2: Jake&apos;s Academic (Letter)
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-400">
                    Black bold small-caps rules, 3-column coursework, underlined
                    links & certifications.
                  </p>
                </button>
              </div>
            </div>
          )}

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="min-h-[46px] rounded-xl border border-neutral-700 px-4 text-xs font-semibold"
            >
              Back
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleFinishOnboarding()}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : isMergeMode ? (
                "Add Non-Duplicates to Profile"
              ) : (
                "Save & Enter ApplyEasy"
              )}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
