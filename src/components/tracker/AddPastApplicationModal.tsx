"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  FileUp,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import {
  getClientGeminiKey,
  setClientGeminiKey,
} from "@/lib/ai/client-ai";
import {
  computeDefaultFollowUpDate,
  findDuplicateApplication,
} from "@/lib/ai/jd-analyzer";
import {
  MissingClientAiKeyError,
  parseResumesClient,
  readResumeFileForParsing,
  type UploadedResumeFile,
} from "@/lib/ai/parse-resumes-client";
import {
  buildProfileAndProjectsFromParsed,
  fallbackParseResumes,
} from "@/lib/ai/resume-parser";
import { attachUploadedPdfToApplication } from "@/lib/resume/client-pdf";
import type {
  Application,
  ApplicationSource,
  ApplicationStatus,
} from "@/types/models";

interface AddPastApplicationModalProps {
  onClose: () => void;
  onSaved: (summaryMsg: string) => void;
}

const STATUSES: ApplicationStatus[] = [
  "Applied",
  "Saved",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
];

const SOURCES: ApplicationSource[] = [
  "LinkedIn",
  "Naukri",
  "Internshala",
  "Company Site",
  "Referral",
  "Other",
];

export function AddPastApplicationModal({
  onClose,
  onSaved,
}: AddPastApplicationModalProps) {
  const {
    user,
    db,
    saveApplication,
    saveResumeVersion,
    mergeProfileFromResumes,
  } = useApp();

  const today = new Date().toISOString().slice(0, 10);

  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState<ApplicationStatus>("Applied");
  const [source, setSource] = useState<ApplicationSource>("LinkedIn");
  const [dateApplied, setDateApplied] = useState(today);
  const [followUpDate, setFollowUpDate] = useState(() =>
    computeDefaultFollowUpDate(new Date().toISOString())
  );
  const [location, setLocation] = useState("");
  const [stipend, setStipend] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [jdUrl, setJdUrl] = useState("");
  const [notes, setNotes] = useState("");

  const [resumeFile, setResumeFile] = useState<UploadedResumeFile | null>(null);
  const [parseIntoProfile, setParseIntoProfile] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [needsAiKey, setNeedsAiKey] = useState(false);
  const [inlineGeminiKey, setInlineGeminiKey] = useState(() =>
    getClientGeminiKey(user?.uid)
  );

  const duplicateMatch = useMemo(() => {
    if (!db || !company.trim() || !role.trim()) return undefined;
    return findDuplicateApplication(db.applications, company, role);
  }, [db, company, role]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    try {
      const loaded = await readResumeFileForParsing(file);
      setResumeFile(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to read file");
    }
  }

  async function submitApplication(options?: { skipProfileParse?: boolean }) {
    if (!db) return;
    if (!company.trim() || !role.trim()) {
      setError("Company name and role are required.");
      return;
    }

    if (inlineGeminiKey.trim() && user?.uid) {
      setClientGeminiKey(inlineGeminiKey.trim(), user.uid);
    }

    setSubmitting(true);
    setError(null);
    setNeedsAiKey(false);
    setStatusText("Saving application...");

    try {
      const nowIso = new Date().toISOString();
      const appId = `app-${Date.now()}`;
      const appliedDateValue =
        status === "Saved" ? null : dateApplied.trim() || today;

      const application: Application = {
        id: appId,
        company: company.trim(),
        role: role.trim(),
        jdText: "",
        jdUrl: jdUrl.trim(),
        location: location.trim(),
        source,
        status,
        dateSaved: appliedDateValue ?? today,
        dateApplied: appliedDateValue,
        followUpDate: followUpDate.trim() || null,
        selectedProjectIds: [],
        resumeVersionId: null,
        contactPerson: contactPerson.trim(),
        notes: notes.trim(),
        stipendOrSalary: stipend.trim(),
        statusHistory: [
          {
            status,
            changedAt: nowIso,
            note: "Added manually to tracker",
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      let mergeSummaryNote = "";

      if (resumeFile) {
        let parsedResume = null;

        // Parse FIRST before committing so AI/key errors don't silently drop Profile details
        if (parseIntoProfile && !options?.skipProfileParse) {
          setStatusText("Parsing resume details for Profile...");
          try {
            parsedResume = await parseResumesClient({
              files: [resumeFile],
              uid: user?.uid,
              fallbackName: db.profile.name,
              fallbackEmail: db.profile.email,
              onStatus: setStatusText,
            });
          } catch (parseErr) {
            if (resumeFile.textContent?.trim()) {
              parsedResume = fallbackParseResumes(
                resumeFile.textContent,
                db.profile.name,
                db.profile.email
              );
            } else {
              if (parseErr instanceof MissingClientAiKeyError) {
                setNeedsAiKey(true);
              }
              throw new Error(
                parseErr instanceof Error
                  ? `Could not parse PDF into Profile: ${parseErr.message}`
                  : "Could not parse PDF into Profile."
              );
            }
          }
        }

        if (parsedResume) {
          setStatusText("Updating Profile & Project Bank...");
          const built = buildProfileAndProjectsFromParsed(
            parsedResume,
            db.profile.email,
            db.profile.name,
            db.profile.preferredTemplate ?? "template_1"
          );
          const stats = await mergeProfileFromResumes(
            built.profile,
            built.projects
          );
          if (stats) {
            const parts: string[] = [];
            if (stats.addedSkills > 0)
              parts.push(`+${stats.addedSkills} skill(s)`);
            if (stats.addedProjects > 0)
              parts.push(`+${stats.addedProjects} project(s)`);
            if (stats.addedExperience > 0)
              parts.push(`+${stats.addedExperience} experience(s)`);
            if (stats.addedEducation > 0)
              parts.push(`+${stats.addedEducation} education`);
            if (stats.addedLeadership > 0)
              parts.push(`+${stats.addedLeadership} extracurricular(s)`);
            if (stats.addedCoursework > 0)
              parts.push(`+${stats.addedCoursework} coursework`);
            if (stats.addedAchievements > 0)
              parts.push(`+${stats.addedAchievements} achievement(s)`);
            if (stats.addedCertifications > 0)
              parts.push(`+${stats.addedCertifications} certification(s)`);
            mergeSummaryNote =
              parts.length > 0
                ? ` Profile updated: ${parts.join(", ")}.`
                : " Profile checked — all details were already saved.";
          }
        }

        setStatusText("Saving submitted resume...");
        const version = await attachUploadedPdfToApplication({
          profile: db.profile,
          projects: db.projects,
          application,
          fileName: resumeFile.name,
          bytes: resumeFile.bytes,
        });

        await saveResumeVersion(version);
        application.resumeVersionId = version.id;
      }

      await saveApplication(application);
      const resumeNote = resumeFile
        ? ` with resume (${resumeFile.name})`
        : "";
      onSaved(
        `Added ${application.company} (${application.role})${resumeNote}.${mergeSummaryNote}`
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save application"
      );
    } finally {
      setSubmitting(false);
      setStatusText("");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submitApplication();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-neutral-200 bg-white p-4 shadow-xl dark:border-neutral-800 dark:bg-neutral-950 sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold">
              Add Previously Applied Company
            </h2>
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              Track past applications and optionally attach your submitted
              resume.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          {duplicateMatch && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                You already track{" "}
                <strong>
                  {duplicateMatch.company} — {duplicateMatch.role}
                </strong>{" "}
                ({duplicateMatch.status}).
              </span>
            </div>
          )}

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
                Company *
              </label>
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="e.g., Razorpay"
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
                Role *
              </label>
              <input
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g., Data Science Intern"
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
                Status
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as ApplicationStatus)
                }
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-white px-2.5 text-xs font-medium dark:border-neutral-700 dark:bg-black"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
                Source
              </label>
              <select
                value={source}
                onChange={(e) =>
                  setSource(e.target.value as ApplicationSource)
                }
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-white px-2.5 text-xs font-medium dark:border-neutral-700 dark:bg-black"
              >
                {SOURCES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
                Date Applied
              </label>
              <input
                type="date"
                value={dateApplied}
                onChange={(e) => setDateApplied(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
                Follow-Up Reminder
              </label>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
              />
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
                Location (optional)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Bengaluru / Remote"
                className="min-h-[40px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
                Stipend / Salary (optional)
              </label>
              <input
                type="text"
                value={stipend}
                onChange={(e) => setStipend(e.target.value)}
                placeholder="e.g., 45k/month"
                className="min-h-[40px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
                Contact Person (optional)
              </label>
              <input
                type="text"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                placeholder="Recruiter / Referral"
                className="min-h-[40px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
                Job URL (optional)
              </label>
              <input
                type="url"
                value={jdUrl}
                onChange={(e) => setJdUrl(e.target.value)}
                placeholder="https://..."
                className="min-h-[40px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
              />
            </div>
          </div>

          {/* Optional Submitted Resume Upload + Auto Profile Parse */}
          <div className="space-y-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-3 dark:border-neutral-700 dark:bg-black">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold">
                Submitted Resume (Optional)
              </span>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                .pdf, .txt, or .tex
              </span>
            </div>

            {!resumeFile ? (
              <label className="flex min-h-[64px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-3 text-xs font-semibold transition hover:border-brand-500 dark:border-neutral-800 dark:bg-neutral-950">
                <FileUp className="h-4 w-4 text-brand-500" />
                <span>Attach Resume Submitted to This Company</span>
                <input
                  type="file"
                  accept=".pdf,.txt,.tex,.md,application/pdf,text/plain"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
              </label>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 py-2 text-xs">
                <span className="truncate font-semibold">
                  {resumeFile.name} (
                  {Math.max(1, Math.round(resumeFile.size / 1024))} KB)
                </span>
                <button
                  type="button"
                  onClick={() => setResumeFile(null)}
                  className="text-rose-400"
                  aria-label="Remove resume file"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}

            {resumeFile && (
              <label className="flex items-start gap-2 pt-0.5 text-[11px] text-neutral-600 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={parseIntoProfile}
                  onChange={(e) => setParseIntoProfile(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Also parse this resume and add any non-duplicate skills,
                  projects &amp; experiences to my Profile automatically.
                </span>
              </label>
            )}
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Applied via referral, round details, OA date..."
              className="w-full rounded-xl border border-neutral-300 bg-transparent p-2.5 text-xs outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>

          {error && (
            <div className="space-y-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              <p>{error}</p>
              {needsAiKey && (
                <input
                  type="password"
                  value={inlineGeminiKey}
                  onChange={(e) => setInlineGeminiKey(e.target.value)}
                  placeholder="Paste Gemini API key (AIzaSy...) to parse PDF"
                  className="min-h-[38px] w-full rounded-lg border border-neutral-700 bg-black px-2.5 text-xs text-white outline-none focus:border-brand-500"
                />
              )}
              {resumeFile && parseIntoProfile && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitApplication()}
                    className="rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-500"
                  >
                    {needsAiKey && inlineGeminiKey.trim()
                      ? "Save Key & Retry Parse"
                      : "Retry Parse & Save"}
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      void submitApplication({ skipProfileParse: true })
                    }
                    className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300"
                  >
                    Save Company &amp; Resume Only (Skip Profile Parse)
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 rounded-xl border border-neutral-300 px-4 text-xs font-semibold dark:border-neutral-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-4 text-xs font-semibold text-white hover:bg-brand-500 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span className="truncate">
                    {statusText || "Saving..."}
                  </span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add to Tracker
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
