"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  FileCode2,
  Loader2,
  Mail,
  Pencil,
  Save,
  Sparkles,
  Undo2,
  Wand2,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { ReorderableProjectsList } from "@/components/projects/ReorderableProjectsList";
import { MobileResumeEditor } from "@/components/resume/MobileResumeEditor";
import { ResumePreviewSheet } from "@/components/resume/ResumePreviewSheet";
import {
  hasClientAiKey,
  runBrowserGeminiStructured,
} from "@/lib/ai/client-ai";
import {
  compileAndCacheResumePdf,
  triggerBlobDownload,
} from "@/lib/resume/client-pdf";
import { fitResumeToOnePage } from "@/lib/resume/fit-check";
import {
  BULLET_EMPHASIS_OPTIONS,
  applyBulletEmphasisFromBank,
  assembleTailoredResume,
  buildBulletEmphasisInstruction,
  fallbackTailorResume,
} from "@/lib/resume/generator";
import {
  buildResumeFilename,
  generateLatexSource,
} from "@/lib/resume/pdf-exporter";
import {
  getDefaultSectionOrder,
  resolveSectionOrder,
} from "@/lib/resume/sections";
import {
  buildPreGenerationSuggestions,
  type PreGenerationSuggestions,
} from "@/lib/resume/suggestions";
import { AiResumeTailorOutputSchema } from "@/lib/schemas";
import type {
  BulletEmphasis,
  Project,
  ResumeTemplateId,
  ResumeVersion,
  TailoredResumeContent,
} from "@/types/models";

function ResumeBuilderInner() {
  const searchParams = useSearchParams();
  const appId = searchParams.get("id") ?? "";
  const { db, saveApplication, saveResumeVersion } = useApp();

  const app = useMemo(
    () => db?.applications.find((a) => a.id === appId) ?? null,
    [db?.applications, appId]
  );

  const analysis = useMemo(
    () => db?.jdAnalyses.find((j) => j.applicationId === appId) ?? null,
    [db?.jdAnalyses, appId]
  );

  const existingVersion = useMemo(() => {
    if (!db || !app) return null;
    if (app.resumeVersionId) {
      const exact = db.resumeVersions.find(
        (r) => r.id === app.resumeVersionId
      );
      if (exact) return exact;
    }
    return db.resumeVersions.find((r) => r.applicationId === app.id) ?? null;
  }, [db, app]);

  const [activeProjectIds, setActiveProjectIds] = useState<string[] | null>(
    null
  );

  useEffect(() => {
    if (db && app && activeProjectIds === null) {
      const validIds = app.selectedProjectIds.filter((id) =>
        db.projects.some((p) => p.id === id)
      );
      setActiveProjectIds(
        validIds.length > 0
          ? validIds
          : db.projects.slice(0, 3).map((p) => p.id)
      );
    }
  }, [db, app, activeProjectIds]);

  const selectedProjects = useMemo(() => {
    if (!db) return [];
    const ids = activeProjectIds ?? [];
    const byId = new Map(db.projects.map((p) => [p.id, p]));
    return ids
      .map((id) => byId.get(id))
      .filter((p): p is Project => Boolean(p));
  }, [db, activeProjectIds]);

  const [suggestions, setSuggestions] =
    useState<PreGenerationSuggestions | null>(null);
  const [deletedSuggestedSkillCount, setDeletedSuggestedSkillCount] =
    useState(0);
  const [templateId, setTemplateId] = useState<ResumeTemplateId>("template_1");
  const [bulletStyle, setBulletStyle] = useState<BulletEmphasis>("auto");
  const [includeEducation, setIncludeEducation] = useState(true);
  const [includeExperience, setIncludeExperience] = useState(true);
  const [includeLeadership, setIncludeLeadership] = useState(true);
  const [includeAchievements, setIncludeAchievements] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [retailoring, setRetailoring] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [missingKey, setMissingKey] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [lastPdfDownload, setLastPdfDownload] = useState<{
    url: string;
    filename: string;
  } | null>(null);

  const [resumeContent, setResumeContent] =
    useState<TailoredResumeContent | null>(null);
  const [coverNoteEmail, setCoverNoteEmail] = useState("");
  const [coverNoteLinkedIn, setCoverNoteLinkedIn] = useState("");
  const [viewTab, setViewTab] = useState<
    "preview" | "pdf" | "edit" | "cover"
  >("preview");
  const [builderStep, setBuilderStep] = useState<"configure" | "preview">(
    "configure"
  );
  const [density, setDensity] = useState<
    "auto" | "standard" | "relaxed" | "compact"
  >("auto");
  const [compiledPdfUrl, setCompiledPdfUrl] = useState<string | null>(null);
  const [compilingPdf, setCompilingPdf] = useState(false);
  const [copiedType, setCopiedType] = useState<"email" | "linkedin" | null>(
    null
  );
  const [undoStack, setUndoStack] = useState<
    Array<{ content: TailoredResumeContent; label: string }>
  >([]);
  const lastTypingUndoAtRef = useRef<number>(0);

  function pushUndoSnapshot(snapshot: TailoredResumeContent, label: string) {
    setUndoStack((prev) => [
      ...prev.slice(-29),
      { content: structuredClone(snapshot), label },
    ]);
  }

  function updateResumeContentWithHistory(
    next: TailoredResumeContent,
    historyLabel?: string
  ) {
    if (resumeContent) {
      if (historyLabel) {
        pushUndoSnapshot(resumeContent, historyLabel);
        lastTypingUndoAtRef.current = 0;
      } else {
        const now = Date.now();
        if (now - lastTypingUndoAtRef.current > 1500) {
          pushUndoSnapshot(resumeContent, "Text edit");
          lastTypingUndoAtRef.current = now;
        }
      }
    }
    if (compiledPdfUrl) {
      URL.revokeObjectURL(compiledPdfUrl);
      setCompiledPdfUrl(null);
    }
    setResumeContent(next);
  }

  function handleUndoEdit() {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    lastTypingUndoAtRef.current = 0;
    if (compiledPdfUrl) {
      URL.revokeObjectURL(compiledPdfUrl);
      setCompiledPdfUrl(null);
    }
    setResumeContent(prev.content);
    setTemplateId(prev.content.templateId ?? "template_1");
    if (prev.content.bulletStyle) {
      setBulletStyle(prev.content.bulletStyle);
    }
    setIncludeEducation(prev.content.education.length > 0);
    setIncludeExperience(prev.content.experience.length > 0);
    setIncludeLeadership(prev.content.leadership.length > 0);
    setIncludeAchievements(
      prev.content.achievements.length > 0 ||
        prev.content.certifications.length > 0
    );
    setActiveProjectIds(prev.content.projects.map((p) => p.projectId));
    setSavedNotice(`Undid "${prev.label}" and restored deleted changes.`);
  }

  useEffect(() => {
    if (db && app && !suggestions && activeProjectIds !== null) {
      setSuggestions(
        buildPreGenerationSuggestions(
          db.profile,
          selectedProjects,
          analysis,
          app.jdText
        )
      );
    }
  }, [db, app, selectedProjects, analysis, suggestions, activeProjectIds]);

  useEffect(() => {
    if (db?.profile.preferredTemplate && !resumeContent) {
      setTemplateId(db.profile.preferredTemplate);
    }
  }, [db?.profile.preferredTemplate, resumeContent]);

  useEffect(() => {
    if (existingVersion && !resumeContent) {
      setResumeContent(existingVersion.generatedContent);
      setTemplateId(existingVersion.generatedContent.templateId ?? "template_1");
      if (existingVersion.generatedContent.bulletStyle) {
        setBulletStyle(existingVersion.generatedContent.bulletStyle);
      }
      setCoverNoteEmail(existingVersion.coverNoteEmail ?? "");
      setCoverNoteLinkedIn(existingVersion.coverNoteLinkedIn ?? "");
      setBuilderStep("preview");
    }
  }, [existingVersion, resumeContent]);

  useEffect(() => {
    return () => {
      if (lastPdfDownload?.url) {
        URL.revokeObjectURL(lastPdfDownload.url);
      }
      if (compiledPdfUrl) {
        URL.revokeObjectURL(compiledPdfUrl);
      }
    };
  }, [lastPdfDownload, compiledPdfUrl]);

  if (!db || !app) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 text-center dark:border-neutral-800 dark:bg-neutral-950">
        <p className="text-sm text-neutral-400">Application not found.</p>
        <Link
          href="/tracker"
          className="mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-brand-600 px-4 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Tracker
        </Link>
      </div>
    );
  }

  function toggleSkill(groupId: string, skillName: string) {
    setSuggestions((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        skillGroups: prev.skillGroups.map((g) =>
          g.id === groupId
            ? {
                ...g,
                items: g.items.map((item) =>
                  item.name === skillName
                    ? { ...item, selected: !item.selected }
                    : item
                ),
              }
            : g
        ),
      };
    });
  }

  function deleteSuggestedSkill(groupId: string, skillName: string) {
    setSuggestions((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        skillGroups: prev.skillGroups
          .map((g) =>
            g.id === groupId
              ? {
                  ...g,
                  items: g.items.filter((item) => item.name !== skillName),
                }
              : g
          )
          .filter((g) => g.items.length > 0),
      };
    });
    setDeletedSuggestedSkillCount((c) => c + 1);
  }

  function restoreSuggestedSkills() {
    if (!db || !app) return;
    const rebuilt = buildPreGenerationSuggestions(
      db.profile,
      selectedProjects,
      analysis,
      app.jdText
    );
    setSuggestions((prev) =>
      prev
        ? { ...prev, skillGroups: rebuilt.skillGroups }
        : rebuilt
    );
    setDeletedSuggestedSkillCount(0);
  }

  function toggleCoursework(name: string) {
    setSuggestions((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        coursework: prev.coursework.map((c) =>
          c.name === name ? { ...c, selected: !c.selected } : c
        ),
      };
    });
  }

  function toggleProjectInStep1(projectId: string) {
    setActiveProjectIds((prev) => {
      const current = prev ?? [];
      return current.includes(projectId)
        ? current.filter((id) => id !== projectId)
        : [...current, projectId];
    });
  }

  async function handleGenerate(allowDemoFallback = false) {
    if (!db || !app || !suggestions) return;
    setError(null);
    setExportError(null);
    setMissingKey(false);
    setSavedNotice(null);
    setGenerating(true);

    try {
      const chosenSkillGroups = suggestions.skillGroups
        .map((g) => ({
          id: g.id,
          category: g.category,
          items: g.items.filter((i) => i.selected).map((i) => i.name),
        }))
        .filter((g) => g.items.length > 0);

      const chosenCoursework = suggestions.coursework
        .filter((c) => c.selected)
        .map((c) => c.name);

      const buildOptions = {
        templateId,
        sectionOrder:
          resumeContent?.templateId === templateId
            ? resumeContent.sectionOrder
            : undefined,
        profile: db.profile,
        selectedProjects,
        chosenSkillGroups,
        chosenCoursework,
        includeEducation,
        includeExperience,
        includeLeadership,
        includeAchievements,
        bulletStyle,
      };

      async function applyGeneratedResume(
        content: TailoredResumeContent,
        emailNote: string,
        linkedinNote: string
      ) {
        const fitted = fitResumeToOnePage(content).fittedContent;
        if (compiledPdfUrl) {
          URL.revokeObjectURL(compiledPdfUrl);
          setCompiledPdfUrl(null);
        }
        setResumeContent(fitted);
        setUndoStack([]);
        setCoverNoteEmail(emailNote);
        setCoverNoteLinkedIn(linkedinNote);
        setBuilderStep("preview");
        setViewTab("preview");
        await persistVersion(fitted, {
          email: emailNote,
          linkedin: linkedinNote,
        });
      }

      if (allowDemoFallback) {
        const demo = fallbackTailorResume(app.company, app.role, buildOptions);
        await applyGeneratedResume(
          demo.resumeContent,
          demo.coverNoteEmail,
          demo.coverNoteLinkedIn
        );
        return;
      }

      // 1) Try Next.js server API if available
      let handledByApi = false;
      try {
        const res = await fetch("/api/ai/generate-resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            company: app.company,
            role: app.role,
            jdText: app.jdText || `${app.role} at ${app.company}`,
            ...buildOptions,
            allowDemoFallback: false,
          }),
        });
        if (res.status !== 404 && res.status !== 405) {
          const data = (await res.json()) as {
            resumeContent?: TailoredResumeContent;
            coverNoteEmail?: string;
            coverNoteLinkedIn?: string;
            error?: string;
            code?: string;
          };
          if (res.ok && data.resumeContent) {
            await applyGeneratedResume(
              data.resumeContent,
              data.coverNoteEmail ?? "",
              data.coverNoteLinkedIn ?? ""
            );
            handledByApi = true;
          } else if (data.code !== "MISSING_GEMINI_KEY") {
            throw new Error(data.error || "Failed to generate resume");
          }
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

      if (handledByApi) return;

      // 2) Static Firebase Hosting / browser Gemini key path
      if (!hasClientAiKey()) {
        setMissingKey(true);
        throw new Error(
          "No AI API key configured. Add your free Gemini or Groq key in Profile, or use Offline Generator below."
        );
      }

      const aiOutput = await runBrowserGeminiStructured({
        systemInstruction:
          "You tailor resume project bullets and short cover notes strictly from the provided Project Bank and Profile. NEVER invent metrics, tools, employers, or dates. Return JSON matching { projects: [{ projectId, bullets }], coverNoteEmail, coverNoteLinkedIn }.",
        prompt: `Company: ${app.company}\nRole: ${app.role}\nPreferred Bullet Style: ${bulletStyle}\nLength & Emphasis Requirement: ${buildBulletEmphasisInstruction(bulletStyle)}\nJD:\n${app.jdText.slice(0, 6000)}\n\nPROFILE:\n${JSON.stringify(
          {
            name: db.profile.name,
            education: db.profile.education,
            skills: chosenSkillGroups,
            coursework: chosenCoursework,
          }
        )}\n\nSELECTED PROJECTS:\n${JSON.stringify(selectedProjects)}`,
        schema: AiResumeTailorOutputSchema,
      });

      const assembled = assembleTailoredResume(buildOptions, aiOutput.projects);
      await applyGeneratedResume(
        assembled,
        aiOutput.coverNoteEmail,
        aiOutput.coverNoteLinkedIn
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resume generation failed");
    } finally {
      setGenerating(false);
    }
  }

  async function persistVersion(
    contentOverride?: TailoredResumeContent,
    coverOverrides?: { email?: string; linkedin?: string }
  ): Promise<ResumeVersion | null> {
    const target = contentOverride ?? resumeContent;
    if (!target || !app) return null;
    setSaving(true);
    setSavedNotice(null);
    setExportError(null);
    try {
      const fitted = fitResumeToOnePage(target).fittedContent;
      setResumeContent(fitted);

      const pdfFileName = buildResumeFilename(
        fitted.header.name,
        app.company,
        app.role,
        "pdf"
      );
      const version: ResumeVersion = {
        id: existingVersion?.id ?? `res-${Date.now()}`,
        applicationId: app.id,
        generatedContent: fitted,
        pdfFileName,
        pdfFilePath: `indexeddb://${pdfFileName}`,
        coverNoteEmail: coverOverrides?.email ?? coverNoteEmail,
        coverNoteLinkedIn: coverOverrides?.linkedin ?? coverNoteLinkedIn,
        createdAt: new Date().toISOString(),
      };

      await saveResumeVersion(version);
      await saveApplication({
        ...app,
        selectedProjectIds: fitted.projects.map((p) => p.projectId),
        resumeVersionId: version.id,
      });
      setSavedNotice(`Saved to ${app.company} tracker (${pdfFileName}).`);
      return version;
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Failed to save resume version"
      );
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handlePreviewRealPdf(contentOverride?: TailoredResumeContent) {
    const sourceContent = contentOverride ?? resumeContent;
    if (!sourceContent || !app) return;
    setCompilingPdf(true);
    setExportError(null);
    setViewTab("pdf");
    try {
      const fitted = fitResumeToOnePage(sourceContent).fittedContent;
      const filename = buildResumeFilename(
        fitted.header.name,
        app.company,
        app.role,
        "pdf"
      );
      const result = await compileAndCacheResumePdf(
        fitted,
        app.id,
        filename,
        density
      );
      if (compiledPdfUrl) URL.revokeObjectURL(compiledPdfUrl);
      const url = URL.createObjectURL(result.blob);
      setCompiledPdfUrl(url);
      setSavedNotice(
        result.compiler === "overleaf-latex"
          ? `Compiled with real LaTeX (pdflatex + lmodern + fontawesome5${result.pageCount ? `, ${result.pageCount} page` : ""}). Cached for offline access.`
          : "Using offline PDF (LaTeX service unreachable)."
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "PDF preview failed");
    } finally {
      setCompilingPdf(false);
    }
  }

  async function handleSwitchTemplateInPreview(nextTid: ResumeTemplateId) {
    if (!resumeContent) return;
    setTemplateId(nextTid);
    const prevDefaults = getDefaultSectionOrder(resumeContent.templateId);
    const isCustomOrder =
      Boolean(resumeContent.sectionOrder?.length) &&
      resolveSectionOrder(resumeContent).join("|") !== prevDefaults.join("|");
    const nextSectionOrder = isCustomOrder
      ? resolveSectionOrder({
          templateId: nextTid,
          sectionOrder: resumeContent.sectionOrder,
        })
      : getDefaultSectionOrder(nextTid);

    const updated: TailoredResumeContent = {
      ...resumeContent,
      templateId: nextTid,
      sectionOrder: nextSectionOrder,
    };
    pushUndoSnapshot(resumeContent, `Switch template to ${nextTid}`);
    setResumeContent(updated);
    if (compiledPdfUrl) {
      URL.revokeObjectURL(compiledPdfUrl);
      setCompiledPdfUrl(null);
    }
    await persistVersion(updated);
    if (viewTab === "pdf") {
      await handlePreviewRealPdf(updated);
    }
  }

  async function handleSwitchBulletStyleInPreview(nextStyle: BulletEmphasis) {
    if (!resumeContent || !db) return;
    setBulletStyle(nextStyle);
    setExportError(null);

    let updated: TailoredResumeContent;
    if (nextStyle === "auto") {
      updated = {
        ...resumeContent,
        bulletStyle: "auto",
      };
    } else {
      updated = applyBulletEmphasisFromBank(
        resumeContent,
        db.projects,
        nextStyle
      );
    }

    pushUndoSnapshot(resumeContent, `Change emphasis to ${nextStyle}`);
    setResumeContent(updated);
    if (compiledPdfUrl) {
      URL.revokeObjectURL(compiledPdfUrl);
      setCompiledPdfUrl(null);
    }
    await persistVersion(updated);
    if (nextStyle === "auto") {
      setSavedNotice(
        'Switched Bullet Emphasis to Auto-Tailored. Tap "Re-tailor" to rewrite bullets for the JD.'
      );
    } else {
      const label =
        BULLET_EMPHASIS_OPTIONS.find((o) => o.value === nextStyle)?.shortLabel ??
        nextStyle;
      setSavedNotice(
        `Applied ${label} bullet lengths from Project Bank and fitted to 1 page.`
      );
    }
    if (viewTab === "pdf") {
      await handlePreviewRealPdf(updated);
    }
  }

  async function handleRetailorBullets(styleOverride?: BulletEmphasis) {
    if (!resumeContent || !db || !app) return;
    const targetStyle = styleOverride ?? bulletStyle;
    setBulletStyle(targetStyle);
    setRetailoring(true);
    setExportError(null);
    setSavedNotice(null);

    try {
      const byId = new Map(db.projects.map((p) => [p.id, p]));
      const activeBankProjects = resumeContent.projects
        .map((rp) => {
          const bank = byId.get(rp.projectId);
          if (bank) return bank;
          // Preserve custom resume project if it isn't in the bank
          const fallbackProject: Project = {
            id: rp.projectId,
            order: 0,
            title: rp.title,
            category: rp.category,
            summary: rp.bullets[0] ?? rp.title,
            problem: "",
            myRole: "",
            tools: rp.toolsLine
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean),
            duration: rp.duration,
            results: "",
            links: rp.linkUrl ? [{ label: "Link", url: rp.linkUrl }] : [],
            bullets: {
              technical: [...rp.bullets],
              impact: [...rp.bullets],
              short: rp.bullets.slice(0, 2),
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          return fallbackProject;
        });

      let aiProjects: Array<{ projectId: string; bullets: string[] }> | null =
        null;

      // 1) Try Next.js API route if available
      try {
        const res = await fetch("/api/ai/generate-resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            templateId: resumeContent.templateId,
            sectionOrder: resumeContent.sectionOrder,
            company: app.company,
            role: app.role,
            jdText: app.jdText || `${app.role} at ${app.company}`,
            profile: db.profile,
            selectedProjects: activeBankProjects,
            chosenSkillGroups: resumeContent.skills,
            chosenCoursework: resumeContent.relevantCoursework,
            includeEducation: resumeContent.education.length > 0,
            includeExperience: resumeContent.experience.length > 0,
            includeLeadership: resumeContent.leadership.length > 0,
            includeAchievements:
              resumeContent.achievements.length > 0 ||
              resumeContent.certifications.length > 0,
            bulletStyle: targetStyle,
            allowDemoFallback: false,
          }),
        });
        if (res.status !== 404 && res.status !== 405) {
          const data = (await res.json()) as {
            resumeContent?: TailoredResumeContent;
            error?: string;
            code?: string;
          };
          if (res.ok && data.resumeContent) {
            aiProjects = data.resumeContent.projects.map((p) => ({
              projectId: p.projectId,
              bullets: p.bullets,
            }));
          } else if (data.code !== "MISSING_GEMINI_KEY") {
            throw new Error(data.error || "Failed to re-tailor bullets");
          }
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

      // 2) Client Gemini/Groq fallback for static Firebase Hosting
      if (!aiProjects) {
        if (!hasClientAiKey()) {
          const offlineUpdated = applyBulletEmphasisFromBank(
            resumeContent,
            db.projects,
            targetStyle
          );
          pushUndoSnapshot(resumeContent, `Re-tailor bullets (${targetStyle})`);
          setResumeContent(offlineUpdated);
          if (compiledPdfUrl) {
            URL.revokeObjectURL(compiledPdfUrl);
            setCompiledPdfUrl(null);
          }
          await persistVersion(offlineUpdated);
          setSavedNotice(
            `Applied ${targetStyle} bullets from Project Bank (add a Gemini/Groq key in Profile for AI re-writing).`
          );
          if (viewTab === "pdf") {
            await handlePreviewRealPdf(offlineUpdated);
          }
          return;
        }

        const aiOutput = await runBrowserGeminiStructured({
          systemInstruction:
            "You tailor resume project bullets strictly from the provided Project Bank and Profile. NEVER invent metrics, tools, employers, or dates. Return JSON matching { projects: [{ projectId, bullets }], coverNoteEmail, coverNoteLinkedIn }.",
          prompt: `Company: ${app.company}\nRole: ${app.role}\nPreferred Bullet Style: ${targetStyle}\nLength & Emphasis Requirement: ${buildBulletEmphasisInstruction(targetStyle)}\nJD:\n${app.jdText.slice(0, 6000)}\n\nPROFILE:\n${JSON.stringify(
            {
              name: db.profile.name,
              education: db.profile.education,
              skills: resumeContent.skills,
              coursework: resumeContent.relevantCoursework,
            }
          )}\n\nSELECTED PROJECTS:\n${JSON.stringify(activeBankProjects)}`,
          schema: AiResumeTailorOutputSchema,
        });
        aiProjects = aiOutput.projects;
      }

      const bulletsById = new Map(
        aiProjects.map((p) => [p.projectId, p.bullets])
      );
      const merged: TailoredResumeContent = {
        ...structuredClone(resumeContent),
        bulletStyle: targetStyle,
        projects: resumeContent.projects.map((rp) => ({
          ...rp,
          bullets: bulletsById.get(rp.projectId) ?? rp.bullets,
        })),
        fitMeta: {
          ...resumeContent.fitMeta,
          droppedBullets: [],
        },
      };
      const fitted = fitResumeToOnePage(merged).fittedContent;
      pushUndoSnapshot(resumeContent, `Re-tailor bullets (${targetStyle})`);
      setResumeContent(fitted);
      if (compiledPdfUrl) {
        URL.revokeObjectURL(compiledPdfUrl);
        setCompiledPdfUrl(null);
      }
      await persistVersion(fitted);
      setSavedNotice(
        `Re-tailored project descriptions (${targetStyle}) & fitted to 1 page.`
      );
      if (viewTab === "pdf") {
        await handlePreviewRealPdf(fitted);
      }
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Failed to re-tailor bullets"
      );
    } finally {
      setRetailoring(false);
    }
  }

  async function handleDownloadPdf() {
    if (!resumeContent || !app) return;
    setExporting(true);
    setExportError(null);

    try {
      const fitted = fitResumeToOnePage(resumeContent).fittedContent;
      setResumeContent(fitted);
      await persistVersion(fitted);

      const filename = buildResumeFilename(
        fitted.header.name,
        app.company,
        app.role,
        "pdf"
      );
      const result = await compileAndCacheResumePdf(
        fitted,
        app.id,
        filename,
        density
      );

      if (lastPdfDownload?.url) {
        URL.revokeObjectURL(lastPdfDownload.url);
      }
      const url = triggerBlobDownload(result.blob, filename);
      setLastPdfDownload({ url, filename });
      setSavedNotice(
        result.compiler === "overleaf-latex"
          ? `Saved & exported Overleaf-LaTeX PDF: ${filename}`
          : `Saved & exported offline PDF: ${filename}`
      );
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "PDF export failed"
      );
    } finally {
      setExporting(false);
    }
  }

  function handleDownloadTex() {
    if (!resumeContent || !app) return;
    const tex = generateLatexSource(resumeContent);
    const filename = buildResumeFilename(
      resumeContent.header.name,
      app.company,
      app.role,
      "tex"
    );
    const blob = new Blob([tex], { type: "text/plain;charset=utf-8" });
    const url = triggerBlobDownload(blob, filename);
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  async function copyText(type: "email" | "linkedin", text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 1800);
  }

  return (
    <div className="space-y-4 pb-8">
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/tracker/view?id=${encodeURIComponent(app.id)}`}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-200 px-3 text-xs font-semibold dark:border-neutral-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {app.company}
        </Link>
        <span className="text-xs font-medium text-neutral-400">{app.role}</span>
      </div>

      {/* Clear 2-Step Switcher so user can always go back, change template, or generate another */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-950">
        <button
          type="button"
          onClick={() => setBuilderStep("configure")}
          className={`flex min-h-[40px] items-center justify-center rounded-lg px-3 text-xs font-semibold transition ${
            builderStep === "configure"
              ? "bg-brand-600 text-white"
              : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
          }`}
        >
          1. Configure &amp; Generate
        </button>
        <button
          type="button"
          disabled={!resumeContent}
          onClick={() => setBuilderStep("preview")}
          className={`flex min-h-[40px] items-center justify-center rounded-lg px-3 text-xs font-semibold transition disabled:opacity-40 ${
            builderStep === "preview"
              ? "bg-brand-600 text-white"
              : "text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-neutral-100"
          }`}
        >
          2. Preview, Edit &amp; Export
        </button>
      </div>

      {/* Step 1: Pre-Generation Suggestion & Choice Panel */}
      {builderStep === "configure" && suggestions && (
        <section className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
          <div>
            <h1 className="text-lg font-bold">
              1. Choose Projects, Skills & Sections
            </h1>
            <p className="text-xs text-neutral-400">
              Only verified facts from your profile and selected projects are
              included. Toggle items or sections before generating.
            </p>
          </div>

          <div className="space-y-2 rounded-xl bg-neutral-100 p-3 dark:bg-black">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
              Projects to Include ({selectedProjects.length} selected)
            </p>
            <ReorderableProjectsList
              compact
              projects={db.projects}
              selectedIds={activeProjectIds ?? []}
              rankings={analysis?.projectRankings}
              onToggleProject={toggleProjectInStep1}
              onChangeOrder={(nextIds) => {
                setActiveProjectIds(nextIds);
                void saveApplication({
                  ...app,
                  selectedProjectIds: nextIds,
                });
              }}
            />
          </div>

          {/* Suggested Technical Skills */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-400">
                Suggested Technical Skills (JD matches first)
              </h2>
              {deletedSuggestedSkillCount > 0 && (
                <button
                  type="button"
                  onClick={restoreSuggestedSkills}
                  className="text-[11px] font-semibold text-brand-500 hover:underline dark:text-brand-300"
                >
                  Restore {deletedSuggestedSkillCount} deleted skill
                  {deletedSuggestedSkillCount === 1 ? "" : "s"}
                </button>
              )}
            </div>
            {suggestions.skillGroups.map((group) => (
              <div
                key={group.id}
                className="rounded-xl border border-neutral-200 p-3 dark:border-neutral-800"
              >
                <p className="mb-2 text-xs font-bold">{group.category}</p>
                <div className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => (
                    <div
                      key={item.name}
                      className={`inline-flex min-h-[34px] items-center overflow-hidden rounded-full text-xs font-medium transition ${
                        item.selected
                          ? item.matchedToJd
                            ? "bg-brand-600 text-white"
                            : "bg-neutral-700 text-white"
                          : "border border-neutral-300 text-neutral-500 opacity-75 dark:border-neutral-700 dark:text-neutral-400"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => toggleSkill(group.id, item.name)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 pl-3 pr-2"
                      >
                        {item.selected && <Check className="h-3 w-3" />}
                        <span>{item.name}</span>
                        {item.matchedToJd && (
                          <span className="rounded bg-white/20 px-1 text-[9px] uppercase">
                            JD
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          deleteSuggestedSkill(group.id, item.name)
                        }
                        aria-label={`Delete ${item.name}`}
                        title={`Delete ${item.name}`}
                        className={`inline-flex min-h-[34px] items-center justify-center px-2 transition ${
                          item.selected
                            ? "border-l border-white/20 hover:bg-rose-600 hover:text-white"
                            : "border-l border-neutral-300 text-neutral-500 hover:bg-rose-500/15 hover:text-rose-500 dark:border-neutral-700 dark:hover:text-rose-400"
                        }`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Suggested Relevant Coursework */}
          {suggestions.coursework.length > 0 && (
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-400">
                Suggested Relevant Coursework
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.coursework.map((course) => (
                  <button
                    key={course.name}
                    type="button"
                    onClick={() => toggleCoursework(course.name)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3 text-xs font-medium transition ${
                      course.selected
                        ? course.matchedToJd
                          ? "bg-emerald-600 text-white"
                          : "bg-neutral-700 text-white"
                        : "border border-neutral-300 text-neutral-500 opacity-60 dark:border-neutral-700 dark:text-neutral-400"
                    }`}
                  >
                    {course.selected && <Check className="h-3 w-3" />}
                    <span>{course.name}</span>
                    {course.matchedToJd && (
                      <span className="rounded bg-white/20 px-1 text-[9px] uppercase">
                        JD
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Template Picker */}
          <div className="space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wide text-neutral-400">
              Resume Template Format
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setTemplateId("template_1");
                  if (resumeContent) {
                    setResumeContent({
                      ...resumeContent,
                      templateId: "template_1",
                    });
                  }
                }}
                className={`rounded-xl border p-3 text-left text-xs transition ${
                  templateId === "template_1"
                    ? "border-brand-500 bg-brand-600/15"
                    : "border-neutral-800 bg-black"
                }`}
              >
                <p className="font-bold">Template 1: Classic Blue (A4)</p>
                <p className="mt-0.5 text-[11px] text-neutral-400">
                  SectionBlue headings, sub-projects, tabular skills.
                </p>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTemplateId("template_2");
                  if (resumeContent) {
                    setResumeContent({
                      ...resumeContent,
                      templateId: "template_2",
                    });
                  }
                }}
                className={`rounded-xl border p-3 text-left text-xs transition ${
                  templateId === "template_2"
                    ? "border-brand-500 bg-brand-600/15"
                    : "border-neutral-800 bg-black"
                }`}
              >
                <p className="font-bold">
                  Template 2: Jake&apos;s Academic (Letter)
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-400">
                  Black bold small-caps rules, 3-col coursework, certs.
                </p>
              </button>
            </div>
          </div>

          {/* Bullet style & section toggles */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-neutral-400">
                Bullet Emphasis
              </label>
              <select
                value={bulletStyle}
                onChange={(e) =>
                  setBulletStyle(e.target.value as BulletEmphasis)
                }
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-white px-3 text-xs dark:border-neutral-700 dark:bg-black"
              >
                {BULLET_EMPHASIS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 text-xs">
              <p className="text-[11px] font-semibold uppercase text-neutral-400">
                Include Sections
              </p>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeEducation}
                  onChange={(e) => setIncludeEducation(e.target.checked)}
                />
                Education
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeExperience}
                  onChange={(e) => setIncludeExperience(e.target.checked)}
                />
                Professional Experience
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeLeadership}
                  onChange={(e) => setIncludeLeadership(e.target.checked)}
                />
                Leadership / Extracurricular
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeAchievements}
                  onChange={(e) => setIncludeAchievements(e.target.checked)}
                />
                Achievements
              </label>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
              <p>{error}</p>
              <button
                type="button"
                onClick={() => void handleGenerate(true)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/30"
              >
                <Wand2 className="h-3.5 w-3.5" />
                {missingKey
                  ? "Use Local Demo Generator (No API Key)"
                  : "Use Offline Deterministic Generator (Instant)"}
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={generating}
            onClick={() => void handleGenerate(false)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition hover:bg-brand-500 disabled:opacity-50"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating Tailored 1-Page Resume...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {resumeContent
                  ? "Regenerate Tailored Resume"
                  : "Generate Tailored Resume"}
              </>
            )}
          </button>
        </section>
      )}

      {/* Step 2: Live Preview, LaTeX PDF, Full Mobile Editor & Export */}
      {builderStep === "preview" && resumeContent && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-neutral-200 bg-white p-1 dark:border-neutral-800 dark:bg-neutral-950">
              <button
                type="button"
                onClick={() => setViewTab("preview")}
                className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                  viewTab === "preview"
                    ? "bg-brand-600 text-white"
                    : "text-neutral-400"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Live
              </button>
              <button
                type="button"
                onClick={() => void handlePreviewRealPdf()}
                className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                  viewTab === "pdf"
                    ? "bg-brand-600 text-white"
                    : "text-neutral-400"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                LaTeX PDF
              </button>
              <button
                type="button"
                onClick={() => setViewTab("edit")}
                className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                  viewTab === "edit"
                    ? "bg-brand-600 text-white"
                    : "text-neutral-400"
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={() => setViewTab("cover")}
                className={`flex min-h-[38px] items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-semibold ${
                  viewTab === "cover"
                    ? "bg-brand-600 text-white"
                    : "text-neutral-400"
                }`}
              >
                <Mail className="h-3.5 w-3.5" />
                Cover
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setBuilderStep("configure")}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 text-xs font-semibold text-brand-500 hover:bg-brand-500/20 dark:text-brand-300"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Reconfigure / New
              </button>

              <select
                value={resumeContent.templateId}
                onChange={(e) =>
                  void handleSwitchTemplateInPreview(
                    e.target.value as ResumeTemplateId
                  )
                }
                aria-label="Resume Template"
                className="min-h-[42px] rounded-xl border border-neutral-300 bg-white px-2.5 text-xs font-medium dark:border-neutral-700 dark:bg-neutral-950"
              >
                <option value="template_1">Template 1 (Classic)</option>
                <option value="template_2">Template 2 (Academic)</option>
              </select>

              <select
                value={resumeContent.bulletStyle ?? bulletStyle}
                onChange={(e) =>
                  void handleSwitchBulletStyleInPreview(
                    e.target.value as BulletEmphasis
                  )
                }
                aria-label="Bullet Emphasis"
                className="min-h-[42px] rounded-xl border border-neutral-300 bg-white px-2.5 text-xs font-medium dark:border-neutral-700 dark:bg-neutral-950"
              >
                {BULLET_EMPHASIS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Emphasis: {opt.shortLabel}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={retailoring}
                onClick={() => void handleRetailorBullets()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-600/10 px-3 text-xs font-semibold text-brand-500 hover:bg-brand-600/20 disabled:opacity-50 dark:text-brand-300"
              >
                {retailoring ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Re-tailoring...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    Re-tailor
                  </>
                )}
              </button>

              <select
                value={density}
                onChange={(e) =>
                  setDensity(
                    e.target.value as
                      | "auto"
                      | "standard"
                      | "relaxed"
                      | "compact"
                  )
                }
                aria-label="PDF Density"
                className="min-h-[42px] rounded-xl border border-neutral-300 bg-white px-2.5 text-xs font-medium dark:border-neutral-700 dark:bg-neutral-950"
              >
                <option value="auto">Auto Fill (1 Page)</option>
                <option value="standard">Overleaf 9.8pt</option>
                <option value="relaxed">Relaxed Fill</option>
                <option value="compact">Compact Fit</option>
              </select>

              {undoStack.length > 0 && (
                <button
                  type="button"
                  onClick={handleUndoEdit}
                  title={`Undo: ${undoStack[undoStack.length - 1]?.label ?? ""}`}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-600/10 px-3 text-xs font-semibold text-brand-600 hover:bg-brand-600/20 dark:text-brand-300"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  Undo ({undoStack.length})
                </button>
              )}

              <button
                type="button"
                disabled={saving}
                onClick={() => void persistVersion()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-neutral-300 px-3 text-xs font-semibold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? "Saving..." : "Save"}
              </button>

              <button
                type="button"
                onClick={handleDownloadTex}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-neutral-300 px-3 text-xs font-semibold hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
              >
                <FileCode2 className="h-3.5 w-3.5" />
                .tex
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleDownloadPdf()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                {exporting ? "Compiling PDF..." : "Export Overleaf PDF"}
              </button>
            </div>
          </div>

          {exportError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {exportError}
            </div>
          )}

          {savedNotice && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-300">
              <span>{savedNotice}</span>
              {lastPdfDownload && (
                <a
                  href={lastPdfDownload.url}
                  download={lastPdfDownload.filename}
                  className="font-bold text-emerald-200 underline"
                >
                  Tap to download again
                </a>
              )}
            </div>
          )}

          {viewTab === "preview" && (
            <div className="space-y-2">
              <p className="text-[11px] text-neutral-400">
                Tip: Tap text on the sheet to edit inline, or switch to{" "}
                <strong>Edit</strong> to add/edit/delete entire sections,
                experience sub-projects, projects, skills, achievements, or
                extracurriculars.
              </p>
              <ResumePreviewSheet
                content={resumeContent}
                onChange={updateResumeContentWithHistory}
                editable
                analysis={analysis}
                jdText={app.jdText}
                onSwitchToShort={() =>
                  void handleSwitchBulletStyleInPreview("short")
                }
                onOpenEdit={() => setViewTab("edit")}
              />
            </div>
          )}

          {viewTab === "pdf" && (
            <div className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-3 dark:border-neutral-800 dark:bg-neutral-950">
              {compilingPdf ? (
                <div className="flex min-h-[420px] flex-col items-center justify-center gap-2 text-xs text-neutral-400">
                  <Loader2 className="h-6 w-6 animate-spin text-brand-400" />
                  <span>
                    Compiling your resume with pdflatex (lmodern +
                    fontawesome5)...
                  </span>
                </div>
              ) : compiledPdfUrl ? (
                <iframe
                  src={compiledPdfUrl}
                  title="Compiled Overleaf LaTeX PDF"
                  className="h-[78vh] w-full rounded-xl border border-neutral-700 bg-white"
                />
              ) : (
                <p className="py-12 text-center text-xs text-neutral-400">
                  Click &ldquo;LaTeX PDF&rdquo; to compile and preview the
                  exact Overleaf-rendered PDF.
                </p>
              )}
            </div>
          )}

          {viewTab === "edit" && (
            <MobileResumeEditor
              content={resumeContent}
              profile={db.profile}
              availableProjects={db.projects}
              analysis={analysis}
              jdText={app.jdText}
              bulletStyle={resumeContent.bulletStyle ?? bulletStyle}
              onChangeBulletStyle={handleSwitchBulletStyleInPreview}
              onRetailorBullets={handleRetailorBullets}
              retailoring={retailoring}
              canUndo={undoStack.length > 0}
              undoCount={undoStack.length}
              lastUndoLabel={undoStack[undoStack.length - 1]?.label}
              onUndo={handleUndoEdit}
              onSave={() => void persistVersion()}
              saving={saving}
              savedNotice={savedNotice}
              onChange={updateResumeContentWithHistory}
              onSyncSectionToggles={(toggles) => {
                if (typeof toggles.includeEducation === "boolean") {
                  setIncludeEducation(toggles.includeEducation);
                }
                setIncludeExperience(toggles.includeExperience);
                setIncludeLeadership(toggles.includeLeadership);
                setIncludeAchievements(toggles.includeAchievements);
                setActiveProjectIds(toggles.activeProjectIds);
              }}
            />
          )}

          {viewTab === "cover" && (
            <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-400">
                    Email Cover Note
                  </h3>
                  <button
                    type="button"
                    onClick={() => void copyText("email", coverNoteEmail)}
                    className="inline-flex items-center gap-1 rounded-lg bg-neutral-800 px-2.5 py-1 text-[11px] font-semibold text-neutral-200"
                  >
                    {copiedType === "email" ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={7}
                  value={coverNoteEmail}
                  onChange={(e) => setCoverNoteEmail(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-transparent p-3 text-xs leading-relaxed dark:border-neutral-700"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-400">
                    LinkedIn DM Note
                  </h3>
                  <button
                    type="button"
                    onClick={() => void copyText("linkedin", coverNoteLinkedIn)}
                    className="inline-flex items-center gap-1 rounded-lg bg-neutral-800 px-2.5 py-1 text-[11px] font-semibold text-neutral-200"
                  >
                    {copiedType === "linkedin" ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> Copy
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={coverNoteLinkedIn}
                  onChange={(e) => setCoverNoteLinkedIn(e.target.value)}
                  className="w-full rounded-xl border border-neutral-300 bg-transparent p-3 text-xs leading-relaxed dark:border-neutral-700"
                />
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default function ResumeBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-xs text-neutral-400">
          Loading resume builder...
        </div>
      }
    >
      <ResumeBuilderInner />
    </Suspense>
  );
}
