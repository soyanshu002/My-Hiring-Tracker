"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BookmarkPlus,
  FileText,
  ImagePlus,
  Link2,
  Loader2,
  Send,
  Share2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ChatGptProjectPromptCard } from "@/components/projects/ChatGptProjectPromptCard";
import { ReorderableProjectsList } from "@/components/projects/ReorderableProjectsList";
import {
  hasClientAiKey,
  runBrowserGeminiStructured,
} from "@/lib/ai/client-ai";
import {
  computeDefaultFollowUpDate,
  fallbackAnalyzeJd,
  findDuplicateApplication,
  normalizeProjectRankings,
} from "@/lib/ai/jd-analyzer";
import {
  JdAnalysisOutputSchema,
  type JdAnalysisOutput,
} from "@/lib/schemas";
import type {
  Application,
  ApplicationSource,
  ApplicationStatus,
  JdAnalysis,
} from "@/types/models";

type InputMode = "text" | "url" | "screenshot";

const SOURCES: ApplicationSource[] = [
  "LinkedIn",
  "Naukri",
  "Internshala",
  "Company Site",
  "Referral",
  "Other",
];

function AddJdInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { db, saveApplication, saveJdAnalysis, saveProject } = useApp();

  const [inputMode, setInputMode] = useState<InputMode>("text");
  const [jdText, setJdText] = useState("");
  const [jdUrl, setJdUrl] = useState("");
  const [source, setSource] = useState<ApplicationSource>("LinkedIn");
  const [stipend, setStipend] = useState("");
  const [loadedFromShare, setLoadedFromShare] = useState(false);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | undefined>();
  const [imageMimeType, setImageMimeType] = useState<string | undefined>();

  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [missingKey, setMissingKey] = useState(false);

  const [analysis, setAnalysis] = useState<JdAnalysisOutput | null>(null);
  const [companyEdit, setCompanyEdit] = useState("");
  const [roleEdit, setRoleEdit] = useState("");
  const [locationEdit, setLocationEdit] = useState("");
  const [selectedProjectIds, setSelectedProjectIds] = useState<string[]>([]);

  useEffect(() => {
    const isShared = searchParams.get("shared") === "1";
    if (!isShared) return;
    try {
      const raw = sessionStorage.getItem("applyeasy_shared_jd");
      if (raw) {
        const parsed = JSON.parse(raw) as {
          jdUrl?: string;
          jdText?: string;
          source?: ApplicationSource;
        };
        if (parsed.jdText) setJdText(parsed.jdText);
        if (parsed.jdUrl) setJdUrl(parsed.jdUrl);
        if (parsed.source) setSource(parsed.source);
        if (parsed.jdUrl && !parsed.jdText) setInputMode("url");
        setLoadedFromShare(true);
        sessionStorage.removeItem("applyeasy_shared_jd");
        return;
      }
    } catch {
      // Ignore storage failures
    }
    const qUrl = searchParams.get("url");
    const qSource = searchParams.get("source") as ApplicationSource | null;
    if (qUrl) {
      setJdUrl(qUrl);
      setInputMode("url");
      setLoadedFromShare(true);
    }
    if (qSource && SOURCES.includes(qSource)) {
      setSource(qSource);
    }
  }, [searchParams]);

  const duplicateMatch = useMemo(() => {
    if (!db) return undefined;
    return findDuplicateApplication(
      db.applications,
      companyEdit,
      roleEdit
    );
  }, [db, companyEdit, roleEdit]);

  async function handleFetchUrl() {
    setError(null);
    setFetchingUrl(true);
    try {
      const targetUrl = jdUrl.trim();
      let extracted: string | undefined;

      // 1) Try local/server route if running with Node backend
      try {
        const res = await fetch("/api/fetch-jd", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: targetUrl }),
        });
        if (res.status !== 404 && res.status !== 405) {
          const data = (await res.json()) as { jdText?: string; error?: string };
          if (!res.ok || !data.jdText) {
            throw new Error(data.error || "Could not fetch URL");
          }
          extracted = data.jdText;
        }
      } catch (err) {
        if (
          err instanceof Error &&
          !err.message.includes("Failed to fetch") &&
          !err.message.includes("Unexpected")
        ) {
          throw err;
        }
      }

      // 2) Static Firebase Hosting fallback: fetch readable text via Jina Reader
      if (!extracted) {
        const readerRes = await fetch(`https://r.jina.ai/${targetUrl}`);
        if (!readerRes.ok) {
          throw new Error(
            `Could not read job page (HTTP ${readerRes.status}). Paste the JD text or upload a screenshot instead.`
          );
        }
        const text = (await readerRes.text()).trim();
        if (text.length < 120) {
          throw new Error(
            "Page requires login or blocked scraping. Paste the JD text or upload a screenshot."
          );
        }
        extracted = text.slice(0, 15000);
      }

      setJdText(extracted);
      setInputMode("text");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch URL");
    } finally {
      setFetchingUrl(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) return;
      setImagePreview(result);
      const commaIdx = result.indexOf(",");
      setImageBase64(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      setImageMimeType(file.type || "image/png");
    };
    reader.readAsDataURL(file);
  }

  async function runAnalysis(allowDemoFallback = false) {
    if (!db) return;
    setError(null);
    setMissingKey(false);
    setAnalyzing(true);

    try {
      let result: JdAnalysisOutput | undefined;

      if (allowDemoFallback) {
        result = normalizeProjectRankings(
          fallbackAnalyzeJd(jdText, db.projects, db.profile),
          db.projects
        );
      } else {
        let serverMissingKey = false;
        try {
          const res = await fetch("/api/ai/analyze-jd", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jdText,
              imageBase64: inputMode === "screenshot" ? imageBase64 : undefined,
              imageMimeType:
                inputMode === "screenshot" ? imageMimeType : undefined,
              projects: db.projects,
              profile: db.profile,
              allowDemoFallback: false,
            }),
          });
          if (res.status !== 404 && res.status !== 405) {
            const data = (await res.json()) as {
              analysis?: JdAnalysisOutput;
              error?: string;
              code?: string;
            };
            if (res.ok && data.analysis) {
              result = data.analysis;
            } else if (data.code === "MISSING_GEMINI_KEY") {
              serverMissingKey = true;
            } else {
              throw new Error(data.error || "Failed to analyze JD");
            }
          } else {
            serverMissingKey = true;
          }
        } catch (err) {
          if (
            err instanceof Error &&
            !err.message.includes("Failed to fetch") &&
            !err.message.includes("Unexpected")
          ) {
            throw err;
          }
          serverMissingKey = true;
        }

        if (!result && serverMissingKey) {
          if (!hasClientAiKey()) {
            setMissingKey(true);
            throw new Error(
              "No AI API key configured. Add your free Gemini or Groq key in Profile, or use Offline Smart Analyzer below."
            );
          }

          const hasImage = Boolean(
            inputMode === "screenshot" && imageBase64 && imageMimeType
          );
          const compactProjects = db.projects.map((p) => ({
            id: p.id,
            title: p.title,
            category: p.category,
            summary: p.summary,
            tools: p.tools,
            results: p.results,
            bullets: p.bullets.technical,
          }));
          const compactProfile = {
            skills: db.profile.skills,
            coursework: db.profile.coursework,
            education: db.profile.education,
          };

          const rawAnalysis = await runBrowserGeminiStructured({
            systemInstruction:
              "Analyze the JD against the student's Profile and Project Bank. Return strict JSON: { extractedRole, company, location, seniority, mustHaveSkills, niceToHaveSkills, keywords, redFlags, matchScore, matchExplanation, skillGaps, projectRankings: [{ projectId, score, reason }], extractedJdText? }. Include EVERY project id in projectRankings.",
            prompt: hasImage
              ? `Analyze the attached JD screenshot and transcribe JD text into extractedJdText.\nPROFILE:\n${JSON.stringify(compactProfile)}\nPROJECT BANK:\n${JSON.stringify(compactProjects)}`
              : `Analyze this JD:\n${jdText}\n\nPROFILE:\n${JSON.stringify(compactProfile)}\nPROJECT BANK:\n${JSON.stringify(compactProjects)}`,
            schema: JdAnalysisOutputSchema,
            imageBase64: hasImage ? imageBase64 : undefined,
            imageMimeType: hasImage ? imageMimeType : undefined,
          });
          result = normalizeProjectRankings(rawAnalysis, db.projects);
        }
      }

      if (!result) {
        throw new Error("Failed to analyze JD");
      }

      setAnalysis(result);
      setCompanyEdit(result.company);
      setRoleEdit(result.extractedRole);
      setLocationEdit(result.location);

      if (result.extractedJdText && !jdText.trim()) {
        setJdText(result.extractedJdText);
      }

      const topIds = result.projectRankings
        .slice(0, Math.min(3, result.projectRankings.length))
        .map((r) => r.projectId);
      setSelectedProjectIds(topIds);
    } catch (err) {
      setError(err instanceof Error ? err.message : "JD analysis failed");
    } finally {
      setAnalyzing(false);
    }
  }

  function toggleProjectSelection(projectId: string) {
    setSelectedProjectIds((prev) =>
      prev.includes(projectId)
        ? prev.filter((id) => id !== projectId)
        : [...prev, projectId]
    );
  }

  async function handleSaveApplication(
    status: ApplicationStatus,
    goToResume = false
  ) {
    if (!analysis) return;
    setSaving(true);
    setError(null);
    try {
      const nowIso = new Date().toISOString();
      const today = nowIso.slice(0, 10);
      const appId = `app-${Date.now()}`;
      const isApplied = status === "Applied";

      const application: Application = {
        id: appId,
        company: companyEdit.trim() || analysis.company,
        role: roleEdit.trim() || analysis.extractedRole,
        jdText: jdText.trim(),
        jdUrl: jdUrl.trim(),
        location: locationEdit.trim() || analysis.location,
        source,
        status,
        dateSaved: today,
        dateApplied: isApplied ? today : null,
        followUpDate: isApplied ? computeDefaultFollowUpDate(nowIso) : null,
        selectedProjectIds,
        resumeVersionId: null,
        contactPerson: "",
        notes: "",
        stipendOrSalary: stipend.trim(),
        statusHistory: [{ status, changedAt: nowIso }],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const jdAnalysisRecord: JdAnalysis = {
        id: `jda-${Date.now()}`,
        applicationId: appId,
        extractedRole: roleEdit.trim() || analysis.extractedRole,
        company: companyEdit.trim() || analysis.company,
        location: locationEdit.trim() || analysis.location,
        seniority: analysis.seniority,
        mustHaveSkills: analysis.mustHaveSkills,
        niceToHaveSkills: analysis.niceToHaveSkills,
        keywords: analysis.keywords,
        matchScore: analysis.matchScore,
        matchExplanation: analysis.matchExplanation,
        skillGaps: analysis.skillGaps,
        redFlags: analysis.redFlags,
        projectRankings: analysis.projectRankings,
        createdAt: nowIso,
      };

      await saveApplication(application);
      await saveJdAnalysis(jdAnalysisRecord);
      router.push(
        goToResume
          ? `/tracker/resume?id=${encodeURIComponent(appId)}`
          : `/tracker/view?id=${encodeURIComponent(appId)}`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save application"
      );
      setSaving(false);
    }
  }

  const topProjectScore = useMemo(() => {
    if (!analysis || analysis.projectRankings.length === 0) return 0;
    return Math.max(...analysis.projectRankings.map((r) => r.score));
  }, [analysis]);

  return (
    <div className="space-y-4 pb-8">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Add & Analyze JD</h1>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Paste text, fetch a job URL, or upload a screenshot to match projects
          and spot skill gaps.
        </p>
      </div>

      {loadedFromShare && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
          <Share2 className="h-4 w-4 shrink-0" />
          <span>
            Loaded job details from Share menu ({source}). Tap Fetch JD or
            Analyze below!
          </span>
        </div>
      )}

      {/* Quick sample JDs */}
      {db && db.sampleJds.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
            Sample JDs:
          </span>
          {db.sampleJds.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => {
                setInputMode("text");
                setJdText(sample.jdText);
                setJdUrl(sample.jdUrl);
                setSource(sample.source);
                setCompanyEdit(sample.company);
                setRoleEdit(sample.role);
                setLocationEdit(sample.location);
              }}
              className="min-h-[34px] rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
            >
              {sample.company} · {sample.role}
            </button>
          ))}
        </div>
      )}

      {/* Input mode tabs */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl bg-neutral-900 p-1 dark:bg-neutral-800">
          <button
            type="button"
            onClick={() => setInputMode("text")}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold ${
              inputMode === "text"
                ? "bg-brand-600 text-white"
                : "text-neutral-400"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Paste Text
          </button>
          <button
            type="button"
            onClick={() => setInputMode("url")}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold ${
              inputMode === "url"
                ? "bg-brand-600 text-white"
                : "text-neutral-400"
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Job URL
          </button>
          <button
            type="button"
            onClick={() => setInputMode("screenshot")}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg text-xs font-semibold ${
              inputMode === "screenshot"
                ? "bg-brand-600 text-white"
                : "text-neutral-400"
            }`}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            Screenshot
          </button>
        </div>

        {inputMode === "url" && (
          <div className="mb-3 space-y-2">
            <label className="block text-xs font-medium text-neutral-400">
              Job Posting URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={jdUrl}
                onChange={(e) => setJdUrl(e.target.value)}
                placeholder="https://www.linkedin.com/jobs/view/..."
                className="min-h-[44px] flex-1 rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
              />
              <button
                type="button"
                disabled={fetchingUrl || !jdUrl.trim()}
                onClick={() => void handleFetchUrl()}
                className="min-h-[44px] rounded-xl bg-neutral-800 px-4 text-xs font-semibold text-white hover:bg-neutral-700 disabled:opacity-50"
              >
                {fetchingUrl ? "Fetching..." : "Fetch JD"}
              </button>
            </div>
          </div>
        )}

        {inputMode === "screenshot" && (
          <div className="mb-3 space-y-2">
            <label className="block text-xs font-medium text-neutral-400">
              Upload JD Screenshot (requires Gemini API key)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="block w-full text-xs text-neutral-400 file:mr-3 file:min-h-[40px] file:rounded-xl file:border-0 file:bg-brand-600 file:px-4 file:text-xs file:font-semibold file:text-white"
            />
            {imagePreview && (
              <img
                src={imagePreview}
                alt="JD screenshot preview"
                className="max-h-56 w-full rounded-xl border border-neutral-700 object-contain"
              />
            )}
          </div>
        )}

        {(inputMode === "text" || jdText.length > 0) && (
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              Job Description Text
            </label>
            <textarea
              rows={7}
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste the full job description here..."
              className="w-full rounded-xl border border-neutral-300 bg-transparent p-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>
        )}

        <div className="mt-3 grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-400">
              Source
            </label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as ApplicationSource)}
              className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-white px-2.5 text-xs dark:border-neutral-700 dark:bg-neutral-950"
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-400">
              Stipend / Salary (optional)
            </label>
            <input
              type="text"
              value={stipend}
              onChange={(e) => setStipend(e.target.value)}
              placeholder="e.g., 35k/mo"
              className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-xs outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
            <p>{error}</p>
            {(missingKey || jdText.trim().length >= 30) && jdText.trim().length >= 30 && (
              <button
                type="button"
                onClick={() => void runAnalysis(true)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30"
              >
                <Wand2 className="h-3.5 w-3.5" />
                Use Offline Smart Analyzer (Instant)
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          disabled={
            analyzing ||
            (jdText.trim().length < 30 && !(inputMode === "screenshot" && imageBase64))
          }
          onClick={() => void runAnalysis(false)}
          className="mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:opacity-50"
        >
          {analyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Analyzing JD & Ranking Projects...
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              Analyze JD & Match Projects
            </>
          )}
        </button>
      </div>

      {/* Duplicate Warning */}
      {duplicateMatch && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div className="space-y-1">
            <p className="font-bold text-amber-300">
              Possible Duplicate Application Detected
            </p>
            <p>
              You already have{" "}
              <strong>
                {duplicateMatch.company} — {duplicateMatch.role}
              </strong>{" "}
              ({duplicateMatch.status}, saved {duplicateMatch.dateSaved}).
            </p>
            <Link
              href={`/tracker/view?id=${encodeURIComponent(duplicateMatch.id)}`}
              className="inline-block font-semibold text-amber-300 underline"
            >
              View existing application
            </Link>
          </div>
        </div>
      )}

      {/* Analysis Output + Project Matching */}
      {analysis && (
        <div className="space-y-4">
          <section className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 space-y-2">
                <div className="grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="text-[11px] text-neutral-400">Company</label>
                    <input
                      type="text"
                      value={companyEdit}
                      onChange={(e) => setCompanyEdit(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-neutral-300 bg-transparent px-2.5 text-sm font-bold dark:border-neutral-700"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-neutral-400">Role</label>
                    <input
                      type="text"
                      value={roleEdit}
                      onChange={(e) => setRoleEdit(e.target.value)}
                      className="min-h-[38px] w-full rounded-lg border border-neutral-300 bg-transparent px-2.5 text-sm font-bold dark:border-neutral-700"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-400">
                  <input
                    type="text"
                    value={locationEdit}
                    onChange={(e) => setLocationEdit(e.target.value)}
                    className="min-h-[34px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                  />
                  <span className="rounded-full bg-neutral-800 px-2.5 py-1 text-[11px]">
                    {analysis.seniority}
                  </span>
                </div>
              </div>

              <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand-600/20 text-brand-300">
                <span className="text-xl font-extrabold">
                  {analysis.matchScore}
                </span>
                <span className="text-[10px] uppercase">Match</span>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-neutral-300">
              {analysis.matchExplanation}
            </p>

            {/* Skill Gaps */}
            <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
              <p className="text-xs font-bold text-amber-300">
                Skill Gaps ({analysis.skillGaps.length})
              </p>
              {analysis.skillGaps.length === 0 ? (
                <p className="mt-1 text-xs text-emerald-300">
                  All key JD skills are covered by your Profile & Project Bank!
                </p>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {analysis.skillGaps.map((gap) => (
                    <span
                      key={gap}
                      className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-medium text-amber-200"
                    >
                      {gap}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Red Flags */}
            {analysis.redFlags.length > 0 && (
              <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3">
                <p className="text-xs font-bold text-rose-300">Red Flags</p>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-rose-200">
                  {analysis.redFlags.map((flag, i) => (
                    <li key={i}>{flag}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Must-have & Nice-to-have */}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-semibold uppercase text-neutral-400">
                  Must-Have Skills
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {analysis.mustHaveSkills.map((s) => (
                    <span
                      key={s}
                      className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] text-emerald-300"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase text-neutral-400">
                  Nice-to-Have & Keywords
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {[...analysis.niceToHaveSkills, ...analysis.keywords]
                    .filter((v, i, a) => a.indexOf(v) === i)
                    .slice(0, 10)
                    .map((s) => (
                      <span
                        key={s}
                        className="rounded-full bg-neutral-800 px-2.5 py-0.5 text-[11px] text-neutral-300"
                      >
                        {s}
                      </span>
                    ))}
                </div>
              </div>
            </div>
          </section>

          {/* Project Matching Selection & Reorder */}
          <section className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold">
                  Matched Projects ({selectedProjectIds.length} selected)
                </h2>
                <p className="text-[11px] text-neutral-400">
                  Top 2-3 pre-selected. Toggle or reorder before saving.
                </p>
              </div>
            </div>

            <ReorderableProjectsList
              projects={db?.projects ?? []}
              selectedIds={selectedProjectIds}
              rankings={analysis.projectRankings}
              onToggleProject={toggleProjectSelection}
              onChangeOrder={setSelectedProjectIds}
            />

            {/* Save actions */}
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveApplication("Saved", false)}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-neutral-300 px-3 text-xs font-semibold hover:bg-neutral-900 dark:border-neutral-700 dark:hover:bg-neutral-800"
              >
                <BookmarkPlus className="h-4 w-4" />
                Save for Later
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveApplication("Applied", false)}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 text-xs font-semibold text-brand-400 hover:bg-brand-500/20"
              >
                <Send className="h-4 w-4" />
                Save as Applied
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveApplication("Saved", true)}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-brand-600 px-3 text-xs font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {saving ? "Saving..." : "Customize & Generate Resume"}
              </button>
            </div>
          </section>

          {/* ChatGPT Prompt Generator for Low Project Match / Skill Gaps */}
          <ChatGptProjectPromptCard
            company={companyEdit || analysis.company}
            role={roleEdit || analysis.extractedRole}
            mustHaveSkills={analysis.mustHaveSkills}
            niceToHaveSkills={analysis.niceToHaveSkills}
            keywords={analysis.keywords}
            skillGaps={analysis.skillGaps}
            topProjectScore={topProjectScore}
            matchScore={analysis.matchScore}
            existingProjects={db?.projects ?? []}
            templateId={db?.profile.preferredTemplate ?? "template_1"}
            onProjectSaved={async (project) => {
              await saveProject(project);
              setSelectedProjectIds((prev) =>
                prev.includes(project.id) ? prev : [project.id, ...prev]
              );
              setAnalysis((prev) =>
                prev
                  ? {
                      ...prev,
                      projectRankings: [
                        {
                          projectId: project.id,
                          score: 92,
                          reason:
                            "Added from ChatGPT JD prompt to cover target skills.",
                        },
                        ...prev.projectRankings.filter(
                          (r) => r.projectId !== project.id
                        ),
                      ],
                    }
                  : prev
              );
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function AddJdPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-neutral-400">
          Loading Add JD...
        </div>
      }
    >
      <AddJdInner />
    </Suspense>
  );
}
