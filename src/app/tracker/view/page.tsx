"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarPlus,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileUp,
  Loader2,
  Save,
  Trash2,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ChatGptProjectPromptCard } from "@/components/projects/ChatGptProjectPromptCard";
import { ReorderableProjectsList } from "@/components/projects/ReorderableProjectsList";
import { ResumePreviewSheet } from "@/components/resume/ResumePreviewSheet";
import { fallbackAnalyzeJd } from "@/lib/ai/jd-analyzer";
import { buildFollowUpIcs } from "@/lib/analytics/insights";
import { getCachedPdfBlob } from "@/lib/offline/idb-cache";
import {
  attachUploadedPdfToApplication,
  downloadSavedResumeVersion,
} from "@/lib/resume/client-pdf";
import { buildResumeFilename } from "@/lib/resume/pdf-exporter";
import type {
  Application,
  ApplicationStatus,
  ResumeVersion,
} from "@/types/models";

const STATUSES: ApplicationStatus[] = [
  "Saved",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
];

function ApplicationDetailInner() {
  const searchParams = useSearchParams();
  const appId = searchParams.get("id") ?? "";
  const router = useRouter();
  const {
    db,
    saveApplication,
    saveJdAnalysis,
    saveProject,
    saveResumeVersion,
    updateApplicationStatus,
    deleteApplication,
  } = useApp();

  const app = useMemo(
    () => db?.applications.find((a) => a.id === appId) ?? null,
    [db?.applications, appId]
  );

  const analysis = useMemo(
    () => db?.jdAnalyses.find((j) => j.applicationId === appId) ?? null,
    [db?.jdAnalyses, appId]
  );

  const promptSource = useMemo(() => {
    if (!app || !db) return null;
    if (analysis) {
      const topScore =
        analysis.projectRankings.length > 0
          ? Math.max(...analysis.projectRankings.map((r) => r.score))
          : 0;
      return {
        mustHaveSkills: analysis.mustHaveSkills,
        niceToHaveSkills: analysis.niceToHaveSkills,
        keywords: analysis.keywords,
        skillGaps: analysis.skillGaps,
        topProjectScore: topScore,
        matchScore: analysis.matchScore,
      };
    }
    const derived = fallbackAnalyzeJd(
      app.jdText || `${app.role} at ${app.company}`,
      db.projects,
      db.profile
    );
    const topScore =
      derived.projectRankings.length > 0
        ? Math.max(...derived.projectRankings.map((r) => r.score))
        : 0;
    return {
      mustHaveSkills: derived.mustHaveSkills,
      niceToHaveSkills: derived.niceToHaveSkills,
      keywords: derived.keywords,
      skillGaps: derived.skillGaps,
      topProjectScore: topScore,
      matchScore: derived.matchScore,
    };
  }, [app, db, analysis]);

  const resumeVersion = useMemo(
    () =>
      db?.resumeVersions.find(
        (r) => r.id === app?.resumeVersionId || r.applicationId === appId
      ) ?? null,
    [db?.resumeVersions, app?.resumeVersionId, appId]
  );

  const otherSavedResumes = useMemo(() => {
    if (!db || !app) return [];
    const appById = new Map(db.applications.map((a) => [a.id, a]));
    return db.resumeVersions
      .filter((r) => r.applicationId !== app.id)
      .map((r) => ({
        version: r,
        sourceApp: appById.get(r.applicationId),
      }));
  }, [db, app]);

  const [contactPerson, setContactPerson] = useState("");
  const [stipend, setStipend] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [notes, setNotes] = useState("");
  const [jdExpanded, setJdExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [hasOfflinePdf, setHasOfflinePdf] = useState(false);
  const [downloadingResume, setDownloadingResume] = useState(false);
  const [attachingPdf, setAttachingPdf] = useState(false);
  const [resumeNotice, setResumeNotice] = useState<string | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [showResumePreview, setShowResumePreview] = useState(false);
  const [cachedPdfPreviewUrl, setCachedPdfPreviewUrl] = useState<string | null>(
    null
  );
  const [copyFromId, setCopyFromId] = useState("");

  useEffect(() => {
    if (app) {
      setContactPerson(app.contactPerson);
      setStipend(app.stipendOrSalary);
      setFollowUpDate(app.followUpDate ?? "");
      setNotes(app.notes);
    }
  }, [app]);

  useEffect(() => {
    if (!resumeVersion?.pdfFileName) {
      setHasOfflinePdf(false);
      return;
    }
    void getCachedPdfBlob(resumeVersion.pdfFileName).then((entry) => {
      setHasOfflinePdf(Boolean(entry));
    });
  }, [resumeVersion?.pdfFileName]);

  if (!app) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center dark:border-neutral-800 dark:bg-neutral-950">
        <p className="text-sm text-neutral-400">Application not found.</p>
        <Link
          href="/tracker"
          className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-brand-600 px-4 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Tracker
        </Link>
      </div>
    );
  }

  async function handleSaveDetails() {
    if (!app) return;
    setSaving(true);
    setSavedNotice(null);
    try {
      const updated: Application = {
        ...app,
        contactPerson: contactPerson.trim(),
        stipendOrSalary: stipend.trim(),
        followUpDate: followUpDate.trim() || null,
        notes,
      };
      await saveApplication(updated);
      setSavedNotice("Details saved.");
    } finally {
      setSaving(false);
    }
  }

  function handleDownloadIcs() {
    if (!app) return;
    const ics = buildFollowUpIcs({
      ...app,
      followUpDate: followUpDate.trim() || app.followUpDate,
      contactPerson: contactPerson.trim() || app.contactPerson,
    });
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${app.company.replace(/[^a-z0-9]+/gi, "_")}_followup.ics`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  useEffect(() => {
    return () => {
      if (cachedPdfPreviewUrl) {
        URL.revokeObjectURL(cachedPdfPreviewUrl);
      }
    };
  }, [cachedPdfPreviewUrl]);

  async function handleDownloadSubmittedPdf() {
    if (!resumeVersion) return;
    setDownloadingResume(true);
    setResumeError(null);
    setResumeNotice(null);
    try {
      const res = await downloadSavedResumeVersion(resumeVersion);
      setHasOfflinePdf(true);
      setResumeNotice(
        res.source === "cached"
          ? `Downloaded saved PDF: ${res.filename}`
          : `Rebuilt & downloaded PDF from saved resume: ${res.filename}`
      );
    } catch (err) {
      setResumeError(
        err instanceof Error ? err.message : "Failed to download PDF"
      );
    } finally {
      setDownloadingResume(false);
    }
  }

  async function handleTogglePreview() {
    if (!resumeVersion) return;
    setResumeError(null);
    if (showResumePreview) {
      setShowResumePreview(false);
      return;
    }
    if (resumeVersion.pdfFilePath.startsWith("uploaded://")) {
      const entry = await getCachedPdfBlob(resumeVersion.pdfFileName);
      if (!entry) {
        setResumeError(
          "Uploaded PDF binary is stored on the device where it was uploaded."
        );
        return;
      }
      if (cachedPdfPreviewUrl) URL.revokeObjectURL(cachedPdfPreviewUrl);
      const blob = new Blob([new Uint8Array(entry.bytes)], {
        type: "application/pdf",
      });
      setCachedPdfPreviewUrl(URL.createObjectURL(blob));
    }
    setShowResumePreview(true);
  }

  async function handleUploadSubmittedPdf(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !app || !db) return;

    setAttachingPdf(true);
    setResumeError(null);
    setResumeNotice(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const version = await attachUploadedPdfToApplication({
        profile: db.profile,
        projects: db.projects,
        application: app,
        fileName: file.name,
        bytes,
        existingVersionId: resumeVersion?.id ?? app.resumeVersionId,
      });
      await saveResumeVersion(version);
      await saveApplication({
        ...app,
        resumeVersionId: version.id,
      });
      setHasOfflinePdf(true);
      setShowResumePreview(false);
      setResumeNotice(`Saved "${file.name}" for ${app.company}.`);
    } catch (err) {
      setResumeError(
        err instanceof Error ? err.message : "Failed to attach PDF"
      );
    } finally {
      setAttachingPdf(false);
    }
  }

  async function handleCopyFromSavedResume(sourceVersionId: string) {
    if (!app || !db || !sourceVersionId) return;
    const source = db.resumeVersions.find((r) => r.id === sourceVersionId);
    if (!source) return;

    setResumeError(null);
    setResumeNotice(null);
    const clonedFilename = buildResumeFilename(
      source.generatedContent.header.name || db.profile.name,
      app.company,
      app.role,
      "pdf"
    );
    const cloned: ResumeVersion = {
      ...source,
      id: resumeVersion?.id ?? `res-${Date.now()}`,
      applicationId: app.id,
      pdfFileName: clonedFilename,
      pdfFilePath: source.pdfFilePath.startsWith("uploaded://")
        ? source.pdfFilePath
        : `indexeddb://${clonedFilename}`,
      createdAt: new Date().toISOString(),
    };
    await saveResumeVersion(cloned);
    await saveApplication({
      ...app,
      selectedProjectIds: cloned.generatedContent.projects.map(
        (p) => p.projectId
      ),
      resumeVersionId: cloned.id,
    });
    setCopyFromId("");
    setResumeNotice(`Linked cloned resume (${clonedFilename}) to ${app.company}.`);
  }

  async function toggleProject(projectId: string) {
    if (!app) return;
    const nextIds = app.selectedProjectIds.includes(projectId)
      ? app.selectedProjectIds.filter((id) => id !== projectId)
      : [...app.selectedProjectIds, projectId];
    await saveApplication({ ...app, selectedProjectIds: nextIds });
  }

  async function updateSelectedProjectOrder(nextSelectedIds: string[]) {
    if (!app) return;
    await saveApplication({ ...app, selectedProjectIds: nextSelectedIds });
  }

  return (
    <div className="space-y-4 pb-8">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/tracker"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-200 px-3 text-xs font-semibold dark:border-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Tracker
        </Link>

        {confirmDelete ? (
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={async () => {
                await deleteApplication(app.id);
                router.push("/tracker");
              }}
              className="min-h-[40px] rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white"
            >
              Confirm Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="min-h-[40px] rounded-xl border border-neutral-700 px-3 text-xs"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/40 px-3 text-xs font-semibold text-rose-400 hover:bg-rose-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        )}
      </div>

      {/* Header card */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold">{app.company}</h1>
            <p className="text-sm font-medium text-neutral-300">{app.role}</p>
            <p className="mt-1 text-xs text-neutral-400">
              {app.location || "Location N/A"} · {app.source} · Saved{" "}
              {app.dateSaved}
              {app.dateApplied ? ` · Applied ${app.dateApplied}` : ""}
            </p>
            {app.jdUrl && (
              <a
                href={app.jdUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-brand-400 hover:underline"
              >
                Open Original JD <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {analysis && (
            <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-brand-600/20 text-brand-300">
              <span className="text-lg font-extrabold">
                {analysis.matchScore}%
              </span>
              <span className="text-[9px] uppercase">Match</span>
            </div>
          )}
        </div>

        <div className="mt-4">
          <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
            Status
          </label>
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => void updateApplicationStatus(app.id, st)}
                className={`min-h-[38px] rounded-xl px-2 text-xs font-semibold transition ${
                  app.status === st
                    ? "bg-brand-600 text-white"
                    : "border border-neutral-200 text-neutral-400 hover:bg-neutral-800 dark:border-neutral-800"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Editable Tracking Details */}
      <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Notes & Follow-Up</h2>
          <div className="flex items-center gap-2">
            {(followUpDate || app.followUpDate) && (
              <button
                type="button"
                onClick={handleDownloadIcs}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-neutral-700 px-3 text-xs font-semibold text-neutral-200 hover:bg-neutral-800"
              >
                <CalendarPlus className="h-3.5 w-3.5 text-brand-400" />
                Calendar (.ics)
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveDetails()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-brand-600 px-3 text-xs font-semibold text-white"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>

        {savedNotice && (
          <p className="text-xs font-medium text-emerald-400">{savedNotice}</p>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] text-neutral-400">
              Follow-Up Date
            </label>
            <input
              type="date"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-neutral-400">
              Contact Person
            </label>
            <input
              type="text"
              value={contactPerson}
              onChange={(e) => setContactPerson(e.target.value)}
              placeholder="Recruiter / Hiring manager"
              className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-neutral-400">
              Stipend / Salary
            </label>
            <input
              type="text"
              value={stipend}
              onChange={(e) => setStipend(e.target.value)}
              placeholder="e.g., 40k/month"
              className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-neutral-400">
            Notes
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Interview prep notes, referral contact, assessment link..."
            className="w-full rounded-xl border border-neutral-300 bg-transparent p-3 text-xs dark:border-neutral-700"
          />
        </div>
      </section>

      {/* JD Analysis Summary */}
      {analysis && (
        <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <h2 className="text-sm font-bold">JD Analysis</h2>
          <p className="text-xs leading-relaxed text-neutral-300">
            {analysis.matchExplanation}
          </p>

          <div>
            <p className="text-[11px] font-semibold uppercase text-neutral-400">
              Must-Have Skills
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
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

          {analysis.skillGaps.length > 0 && (
            <div className="rounded-xl bg-amber-500/10 p-3">
              <p className="text-[11px] font-bold text-amber-300">Skill Gaps</p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {analysis.skillGaps.map((g) => (
                  <span
                    key={g}
                    className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] text-amber-200"
                  >
                    {g}
                  </span>
                ))}
              </div>
            </div>
          )}

          {analysis.redFlags.length > 0 && (
            <div className="rounded-xl bg-rose-500/10 p-3">
              <p className="text-[11px] font-bold text-rose-300">Red Flags</p>
              <ul className="mt-1 list-disc pl-4 text-xs text-rose-200">
                {analysis.redFlags.map((flag, i) => (
                  <li key={i}>{flag}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Submitted Resume Record */}
      <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">
              Submitted Resume for {app.company}
            </h2>
            {resumeVersion ? (
              <div className="mt-1 space-y-1">
                <p className="text-xs font-semibold text-emerald-300">
                  {resumeVersion.pdfFileName}
                </p>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-400">
                  <span className="rounded-md border border-neutral-800 bg-black px-2 py-0.5 text-neutral-300">
                    {resumeVersion.pdfFilePath.startsWith("uploaded://")
                      ? "Uploaded PDF"
                      : resumeVersion.generatedContent.templateId === "template_2"
                        ? "Template 2 (Academic)"
                        : "Template 1 (Classic Blue)"}
                  </span>
                  <span>
                    Saved {new Date(resumeVersion.createdAt).toLocaleDateString()}
                  </span>
                  {hasOfflinePdf && (
                    <span className="rounded-md bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                      PDF cached offline
                    </span>
                  )}
                </div>
                {resumeVersion.generatedContent.projects.length > 0 && (
                  <p className="text-[11px] text-neutral-400">
                    Projects in resume:{" "}
                    {resumeVersion.generatedContent.projects
                      .map((p) => p.title)
                      .join(", ")}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-0.5 text-xs text-neutral-400">
                No resume saved for {app.company} yet. Generate a tailored
                resume or upload the exact PDF you submitted.
              </p>
            )}
          </div>
        </div>

        {resumeNotice && (
          <p className="text-xs font-medium text-emerald-400">{resumeNotice}</p>
        )}
        {resumeError && (
          <p className="text-xs font-medium text-rose-400">{resumeError}</p>
        )}

        <div className="flex flex-wrap gap-2">
          {resumeVersion && (
            <>
              <button
                type="button"
                disabled={downloadingResume}
                onClick={() => void handleDownloadSubmittedPdf()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 text-xs font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
              >
                {downloadingResume ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                Download Submitted PDF
              </button>

              <button
                type="button"
                onClick={() => void handleTogglePreview()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-700 px-3 text-xs font-semibold text-neutral-200 hover:bg-neutral-800"
              >
                <Eye className="h-3.5 w-3.5" />
                {showResumePreview ? "Hide Preview" : "Preview Resume"}
              </button>
            </>
          )}

          <Link
            href={`/tracker/resume?id=${encodeURIComponent(app.id)}`}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold ${
              resumeVersion
                ? "border border-neutral-700 text-neutral-200 hover:bg-neutral-800"
                : "bg-brand-600 text-white hover:bg-brand-500"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            {resumeVersion ? "Edit / Re-tailor" : "Generate Tailored Resume"}
          </Link>

          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-700 px-3 text-xs font-semibold text-neutral-200 hover:bg-neutral-800">
            {attachingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileUp className="h-3.5 w-3.5" />
            )}
            {resumeVersion ? "Replace with PDF" : "Upload Submitted PDF"}
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => void handleUploadSubmittedPdf(e)}
              className="hidden"
            />
          </label>
        </div>

        {!resumeVersion && otherSavedResumes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-neutral-800 pt-2.5">
            <Copy className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
            <select
              value={copyFromId}
              onChange={(e) => {
                setCopyFromId(e.target.value);
                void handleCopyFromSavedResume(e.target.value);
              }}
              className="min-h-[38px] flex-1 rounded-xl border border-neutral-700 bg-black px-2.5 text-xs text-neutral-200"
            >
              <option value="">
                Or reuse a saved resume from another application...
              </option>
              {otherSavedResumes.map(({ version, sourceApp }) => (
                <option key={version.id} value={version.id}>
                  {sourceApp
                    ? `${sourceApp.company} (${sourceApp.role})`
                    : version.applicationId}{" "}
                  — {version.pdfFileName}
                </option>
              ))}
            </select>
          </div>
        )}

        {showResumePreview && resumeVersion && (
          <div className="border-t border-neutral-800 pt-3">
            {resumeVersion.pdfFilePath.startsWith("uploaded://") &&
            cachedPdfPreviewUrl ? (
              <iframe
                src={cachedPdfPreviewUrl}
                title={`Submitted resume for ${app.company}`}
                className="h-[540px] w-full rounded-xl border border-neutral-800 bg-white"
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-neutral-800 bg-neutral-900 p-2">
                <ResumePreviewSheet
                  content={resumeVersion.generatedContent}
                  onChange={() => {}}
                  editable={false}
                />
              </div>
            )}
          </div>
        )}
      </section>

      {/* Selected Projects */}
      <section className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold">
              Selected Projects ({app.selectedProjectIds.length})
            </h2>
            <p className="text-[11px] text-neutral-400">
              Reorder or toggle projects for your next tailored resume
            </p>
          </div>
        </div>

        <ReorderableProjectsList
          projects={db?.projects ?? []}
          selectedIds={app.selectedProjectIds}
          rankings={analysis?.projectRankings}
          onToggleProject={toggleProject}
          onChangeOrder={updateSelectedProjectOrder}
        />
      </section>

      {/* Generate ChatGPT Project Prompt for Saved Company */}
      {promptSource && (
        <ChatGptProjectPromptCard
          company={app.company}
          role={app.role}
          mustHaveSkills={promptSource.mustHaveSkills}
          niceToHaveSkills={promptSource.niceToHaveSkills}
          keywords={promptSource.keywords}
          skillGaps={promptSource.skillGaps}
          topProjectScore={promptSource.topProjectScore}
          matchScore={promptSource.matchScore}
          existingProjects={db?.projects ?? []}
          templateId={db?.profile.preferredTemplate ?? "template_1"}
          onProjectSaved={async (project) => {
            await saveProject(project);
            const nextIds = app.selectedProjectIds.includes(project.id)
              ? app.selectedProjectIds
              : [project.id, ...app.selectedProjectIds];
            await saveApplication({ ...app, selectedProjectIds: nextIds });
            if (analysis) {
              await saveJdAnalysis({
                ...analysis,
                projectRankings: [
                  {
                    projectId: project.id,
                    score: 92,
                    reason:
                      "Added from ChatGPT JD prompt to cover target skills.",
                  },
                  ...analysis.projectRankings.filter(
                    (r) => r.projectId !== project.id
                  ),
                ],
              });
            }
          }}
        />
      )}

      {/* Status Timeline */}
      <section className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <h2 className="mb-3 text-sm font-bold">Status Timeline</h2>
        <ol className="space-y-2 border-l border-neutral-700 pl-4">
          {app.statusHistory.map((ev, i) => (
            <li key={i} className="relative text-xs">
              <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-brand-500" />
              <p className="font-semibold">{ev.status}</p>
              <p className="text-[11px] text-neutral-400">
                {new Date(ev.changedAt).toLocaleString()}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* Full JD Text Collapsible */}
      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
        <button
          type="button"
          onClick={() => setJdExpanded((v) => !v)}
          className="flex min-h-[50px] w-full items-center justify-between px-4 text-sm font-bold"
        >
          <span>Full Job Description</span>
          {jdExpanded ? (
            <ChevronUp className="h-4 w-4 text-neutral-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-neutral-400" />
          )}
        </button>
        {jdExpanded && (
          <pre className="whitespace-pre-wrap border-t border-neutral-800 p-4 font-sans text-xs leading-relaxed text-neutral-300">
            {app.jdText || "No JD text recorded."}
          </pre>
        )}
      </section>
    </div>
  );
}

export default function ApplicationDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-neutral-400">
          Loading application...
        </div>
      }
    >
      <ApplicationDetailInner />
    </Suspense>
  );
}
