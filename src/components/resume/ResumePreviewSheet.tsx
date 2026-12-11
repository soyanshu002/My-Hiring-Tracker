"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Github,
  Globe,
  Linkedin,
  Mail,
  Minimize2,
  Phone,
} from "lucide-react";
import { OnePageTrimAdvisor } from "@/components/resume/OnePageTrimAdvisor";
import { fitResumeToOnePage } from "@/lib/resume/fit-check";
import { resolveSectionOrder } from "@/lib/resume/sections";
import type {
  JdAnalysis,
  ResumeSectionKey,
  TailoredResumeContent,
} from "@/types/models";

interface ResumePreviewSheetProps {
  content: TailoredResumeContent;
  onChange: (next: TailoredResumeContent, historyLabel?: string) => void;
  editable?: boolean;
  analysis?: JdAnalysis | null;
  jdText?: string;
  onSwitchToShort?: () => void;
  onOpenEdit?: () => void;
}

function formatHandle(url: string): string {
  const cleaned = url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  const liMatch = cleaned.match(/^linkedin\.com\/in\/([^/?#]+)/i);
  if (liMatch) return liMatch[1];
  const ghMatch = cleaned.match(/^github\.com\/([^/?#]+)/i);
  if (ghMatch) return ghMatch[1];
  return cleaned;
}

function LatexSectionHeading({
  title,
  templateId,
}: {
  title: string;
  templateId: "template_1" | "template_2";
}) {
  const isT2 = templateId === "template_2";
  return (
    <h2
      style={{
        color: isT2 ? "#000000" : "#322D82",
        borderBottom: isT2 ? "1px solid #000000" : "0.75px solid #322D82",
        fontVariant: "small-caps",
        fontWeight: isT2 ? 700 : 500,
      }}
      className="mb-1 pb-[1px] text-[1.18em] leading-none tracking-[0.02em]"
    >
      {title}
    </h2>
  );
}

export function ResumePreviewSheet({
  content,
  onChange,
  editable = true,
  analysis,
  jdText,
  onSwitchToShort,
  onOpenEdit,
}: ResumePreviewSheetProps) {
  const sheetRef = useRef<HTMLDivElement>(null);
  const [domOverflow, setDomOverflow] = useState(false);

  const fitInfo = fitResumeToOnePage(content);
  const isT2 = content.templateId === "template_2";

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;
    setDomOverflow(el.scrollHeight > el.clientHeight + 4);
  }, [content]);

  function updateProjectBullet(
    projIdx: number,
    bulletIdx: number,
    value: string
  ) {
    const next = structuredClone(content);
    next.projects[projIdx].bullets[bulletIdx] = value;
    onChange(next);
  }

  function updateProjectField(
    projIdx: number,
    field: "title" | "category" | "toolsLine" | "duration",
    value: string
  ) {
    const next = structuredClone(content);
    next.projects[projIdx][field] = value;
    onChange(next);
  }

  function updateExperienceField(
    expIdx: number,
    field: "organization" | "location" | "role" | "dateRange",
    value: string
  ) {
    const next = structuredClone(content);
    next.experience[expIdx][field] = value;
    onChange(next, `Edit experience ${field}`);
  }

  function updateSubProjectField(
    expIdx: number,
    subIdx: number,
    field: "title" | "techStack" | "dateRange",
    value: string
  ) {
    const next = structuredClone(content);
    next.experience[expIdx].subProjects[subIdx][field] = value;
    onChange(next, `Edit sub-project ${field}`);
  }

  function updateSubProjectBullet(
    expIdx: number,
    subIdx: number,
    bulletIdx: number,
    value: string
  ) {
    const next = structuredClone(content);
    next.experience[expIdx].subProjects[subIdx].bullets[bulletIdx] = value;
    onChange(next);
  }

  function handleAutoFit() {
    const res = fitResumeToOnePage(content);
    onChange(res.fittedContent);
  }

  const fontScale = content.fitMeta.fontScale || 1;
  const spacingScale = content.fitMeta.spacingScale || 1;
  const visualBoost =
    fitInfo.fillPercent < 82 ? 1.06 : fitInfo.fillPercent < 90 ? 1.03 : 1;
  const baseFontPx = 12.9 * fontScale * visualBoost;
  const sectionGapPx = Math.round(
    (fitInfo.fillPercent < 82 ? 18 : fitInfo.fillPercent < 90 ? 13 : 8) *
      spacingScale
  );

  function renderSection(sectionKey: ResumeSectionKey): React.ReactNode {
    switch (sectionKey) {
      case "education":
        if (content.education.length === 0) return null;
        return (
          <section key="education" style={{ marginTop: `${sectionGapPx}px` }}>
            <LatexSectionHeading
              title="Education"
              templateId={content.templateId}
            />
            <div className="space-y-0.5">
              {content.education.map((edu) =>
                isT2 ? (
                  <div key={edu.id}>
                    <div className="flex justify-between gap-4 font-bold">
                      <span>{edu.institution}</span>
                      <span className="shrink-0 text-[0.95em]">
                        {edu.dateRange}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 italic text-[0.95em]">
                      <span>
                        {edu.degree}
                        {edu.gradeValue
                          ? ` (${edu.gradeLabel}: ${edu.gradeValue})`
                          : ""}
                      </span>
                      <span className="shrink-0">{edu.location ?? ""}</span>
                    </div>
                  </div>
                ) : (
                  <div key={edu.id}>
                    <div className="flex justify-between gap-4 font-bold">
                      <span>{edu.institution}</span>
                      <span className="shrink-0">
                        {edu.gradeValue
                          ? `${edu.gradeLabel}: ${edu.gradeValue}`
                          : ""}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span>{edu.degree}</span>
                      <span className="shrink-0">{edu.dateRange}</span>
                    </div>
                  </div>
                )
              )}
            </div>
          </section>
        );

      case "coursework":
        if (!isT2 || content.relevantCoursework.length === 0) return null;
        return (
          <section key="coursework" style={{ marginTop: `${sectionGapPx}px` }}>
            <LatexSectionHeading
              title="Relevant Coursework"
              templateId="template_2"
            />
            <ul className="grid grid-cols-3 gap-x-4 gap-y-0.5 pl-4 text-[0.92em] list-disc">
              {content.relevantCoursework.map((course) => (
                <li key={course}>{course}</li>
              ))}
            </ul>
          </section>
        );

      case "experience":
        if (content.experience.length === 0) return null;
        return (
          <section key="experience" style={{ marginTop: `${sectionGapPx}px` }}>
            <LatexSectionHeading
              title={isT2 ? "Work Experience" : "Professional Experience"}
              templateId={content.templateId}
            />
            <div className="space-y-1">
              {content.experience.map((exp, eIdx) =>
                isT2 ? (
                  <div key={exp.id}>
                    <div className="flex justify-between gap-4 font-bold">
                      <span
                        contentEditable={editable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          updateExperienceField(
                            eIdx,
                            "role",
                            e.currentTarget.textContent ?? exp.role
                          )
                        }
                        className="outline-none focus:bg-emerald-50"
                      >
                        {exp.role}
                      </span>
                      <span
                        contentEditable={editable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          updateExperienceField(
                            eIdx,
                            "dateRange",
                            (e.currentTarget.textContent ?? "").trim()
                          )
                        }
                        className="shrink-0 text-[0.95em] outline-none focus:bg-emerald-50"
                      >
                        {exp.dateRange || exp.subProjects[0]?.dateRange || ""}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 italic text-[0.95em]">
                      <span
                        contentEditable={editable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          updateExperienceField(
                            eIdx,
                            "organization",
                            e.currentTarget.textContent ?? exp.organization
                          )
                        }
                        className="outline-none focus:bg-emerald-50"
                      >
                        {exp.organization}
                      </span>
                      <span
                        contentEditable={editable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          updateExperienceField(
                            eIdx,
                            "location",
                            (e.currentTarget.textContent ?? "").trim()
                          )
                        }
                        className="shrink-0 outline-none focus:bg-emerald-50"
                      >
                        {exp.location}
                      </span>
                    </div>
                    <ul className="mt-0.5 list-disc space-y-[1.5px] pl-4 text-[0.95em]">
                      {exp.subProjects
                        .flatMap((sp) => sp.bullets)
                        .map((b, bIdx) => (
                          <li key={bIdx}>{b}</li>
                        ))}
                    </ul>
                  </div>
                ) : (
                  <div key={exp.id}>
                    <div className="flex justify-between gap-4 font-bold">
                      <span
                        contentEditable={editable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          updateExperienceField(
                            eIdx,
                            "organization",
                            e.currentTarget.textContent ?? exp.organization
                          )
                        }
                        className="outline-none focus:bg-emerald-50"
                      >
                        {exp.organization}
                      </span>
                      <span
                        contentEditable={editable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          updateExperienceField(
                            eIdx,
                            "location",
                            (e.currentTarget.textContent ?? "").trim()
                          )
                        }
                        className="shrink-0 font-normal outline-none focus:bg-emerald-50"
                      >
                        {exp.location}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span
                        contentEditable={editable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          updateExperienceField(
                            eIdx,
                            "role",
                            e.currentTarget.textContent ?? exp.role
                          )
                        }
                        className="outline-none focus:bg-emerald-50"
                      >
                        {exp.role}
                      </span>
                      <span
                        contentEditable={editable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          updateExperienceField(
                            eIdx,
                            "dateRange",
                            (e.currentTarget.textContent ?? "").trim()
                          )
                        }
                        className="shrink-0 outline-none focus:bg-emerald-50"
                      >
                        {exp.dateRange}
                      </span>
                    </div>
                    {exp.subProjects.map((sub, sIdx) => {
                      const hasHeaderRow =
                        sub.title.trim().length > 0 ||
                        sub.dateRange.trim().length > 0;
                      return (
                        <div
                          key={sub.id}
                          className={hasHeaderRow ? "mt-1" : "mt-0.5"}
                        >
                          {hasHeaderRow && (
                            <div className="flex justify-between gap-4 font-bold">
                              <span
                                contentEditable={editable}
                                suppressContentEditableWarning
                                onBlur={(e) =>
                                  updateSubProjectField(
                                    eIdx,
                                    sIdx,
                                    "title",
                                    (e.currentTarget.textContent ?? "").trim()
                                  )
                                }
                                className="outline-none focus:bg-emerald-50"
                              >
                                {sub.title}
                              </span>
                              <span
                                contentEditable={editable}
                                suppressContentEditableWarning
                                onBlur={(e) =>
                                  updateSubProjectField(
                                    eIdx,
                                    sIdx,
                                    "dateRange",
                                    (e.currentTarget.textContent ?? "").trim()
                                  )
                                }
                                className="shrink-0 outline-none focus:bg-emerald-50"
                              >
                                {sub.dateRange}
                              </span>
                            </div>
                          )}
                          {sub.techStack && (
                            <p
                              contentEditable={editable}
                              suppressContentEditableWarning
                              onBlur={(e) =>
                                updateSubProjectField(
                                  eIdx,
                                  sIdx,
                                  "techStack",
                                  (e.currentTarget.textContent ?? "").trim()
                                )
                              }
                              className="text-[0.91em] outline-none focus:bg-emerald-50"
                            >
                              {sub.techStack}
                            </p>
                          )}
                          <ul className="mt-0.5 list-disc space-y-[1.5px] pl-4">
                            {sub.bullets.map((b, bIdx) => (
                              <li
                                key={bIdx}
                                contentEditable={editable}
                                suppressContentEditableWarning
                                onBlur={(e) =>
                                  updateSubProjectBullet(
                                    eIdx,
                                    sIdx,
                                    bIdx,
                                    e.currentTarget.textContent ?? b
                                  )
                                }
                                className="outline-none focus:bg-emerald-50"
                              >
                                {b}
                              </li>
                            ))}
                          </ul>
                        </div>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          </section>
        );

      case "projects":
        if (content.projects.length === 0) return null;
        return (
          <section key="projects" style={{ marginTop: `${sectionGapPx}px` }}>
            <LatexSectionHeading
              title="Projects"
              templateId={content.templateId}
            />
            <div className="space-y-1">
              {content.projects.map((proj, pIdx) => (
                <div key={`${proj.projectId}-${pIdx}`}>
                  {isT2 ? (
                    <>
                      <div className="flex items-baseline justify-between gap-4 font-bold">
                        <span
                          contentEditable={editable}
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            updateProjectField(
                              pIdx,
                              "title",
                              e.currentTarget.textContent ?? proj.title
                            )
                          }
                          className="min-w-0 flex-1 outline-none focus:bg-emerald-50"
                        >
                          {proj.title}
                        </span>
                        <span className="shrink-0 text-[0.95em]">
                          {proj.duration || proj.category}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-4 italic text-[0.92em]">
                        <span
                          contentEditable={editable}
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            updateProjectField(
                              pIdx,
                              "toolsLine",
                              e.currentTarget.textContent ?? proj.toolsLine
                            )
                          }
                          className="min-w-0 flex-1 outline-none focus:bg-emerald-50"
                        >
                          {proj.toolsLine}
                        </span>
                        <span className="shrink-0">
                          {proj.linkUrl
                            ? proj.linkUrl.includes("github.com")
                              ? "GitHub"
                              : "Link"
                            : proj.category}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-baseline justify-between gap-4">
                        <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 font-bold">
                          <span
                            contentEditable={editable}
                            suppressContentEditableWarning
                            onBlur={(e) =>
                              updateProjectField(
                                pIdx,
                                "title",
                                e.currentTarget.textContent ?? proj.title
                              )
                            }
                            className="outline-none focus:bg-emerald-50"
                          >
                            {proj.title}
                          </span>
                          {proj.linkUrl && (
                            <>
                              <span className="font-normal">|</span>
                              <ExternalLink className="inline h-3 w-3 text-black" />
                            </>
                          )}
                        </span>
                        <span
                          contentEditable={editable}
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            updateProjectField(
                              pIdx,
                              "category",
                              e.currentTarget.textContent ?? proj.category
                            )
                          }
                          className="shrink-0 font-bold outline-none focus:bg-emerald-50"
                        >
                          {proj.category}
                        </span>
                      </div>
                      <div className="flex items-baseline justify-between gap-4 text-[0.91em]">
                        <span
                          contentEditable={editable}
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            updateProjectField(
                              pIdx,
                              "toolsLine",
                              e.currentTarget.textContent ?? proj.toolsLine
                            )
                          }
                          className="min-w-0 flex-1 outline-none focus:bg-emerald-50"
                        >
                          {proj.toolsLine}
                        </span>
                        {proj.duration && (
                          <span className="shrink-0">{proj.duration}</span>
                        )}
                      </div>
                    </>
                  )}
                  <ul className="mt-0.5 list-disc space-y-[1.5px] pl-4 text-[0.96em]">
                    {proj.bullets.map((bullet, bIdx) => (
                      <li
                        key={bIdx}
                        contentEditable={editable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          updateProjectBullet(
                            pIdx,
                            bIdx,
                            e.currentTarget.textContent ?? bullet
                          )
                        }
                        className="outline-none focus:bg-emerald-50"
                      >
                        {bullet}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        );

      case "achievements":
        if (
          content.achievements.length === 0 &&
          content.certifications.length === 0
        ) {
          return null;
        }
        if (isT2) {
          return (
            <section
              key="achievements"
              style={{ marginTop: `${sectionGapPx}px` }}
            >
              <LatexSectionHeading
                title="Achievements/Certifications"
                templateId="template_2"
              />
              <ul className="list-disc space-y-0.5 pl-6 text-[0.95em]">
                {content.certifications.map((cert) => (
                  <li key={cert.id}>
                    <div className="flex justify-between gap-4">
                      <span>
                        <strong>{cert.name}</strong>
                        {cert.issuer ? ` — ${cert.issuer}` : ""}
                      </span>
                      <span className="shrink-0 font-bold">{cert.date}</span>
                    </div>
                  </li>
                ))}
                {content.achievements.map((ach) => (
                  <li key={ach.id}>
                    <div className="flex justify-between gap-4">
                      <span>
                        <strong>{ach.label}</strong>
                        {ach.description ? ` — ${ach.description}` : ""}
                      </span>
                      <span className="shrink-0 font-bold">{ach.year}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        return (
          <section key="achievements" style={{ marginTop: `${sectionGapPx}px` }}>
            <LatexSectionHeading title="Achievements" templateId="template_1" />
            <div className="space-y-0.5">
              {content.achievements.map((ach) => (
                <div
                  key={ach.id}
                  className="flex items-baseline justify-between gap-4"
                >
                  <span className="min-w-0 flex-1">
                    <strong>{ach.label}</strong>
                    {ach.description ? `: ${ach.description}` : ""}
                  </span>
                  {ach.year && (
                    <span className="shrink-0 font-semibold">{ach.year}</span>
                  )}
                </div>
              ))}
              {content.certifications.map((cert) => (
                <div
                  key={cert.id}
                  className="flex items-baseline justify-between gap-4"
                >
                  <span className="min-w-0 flex-1">
                    <strong>{cert.name}</strong>
                    {cert.issuer ? `: ${cert.issuer}` : ""}
                  </span>
                  {cert.date && (
                    <span className="shrink-0 font-semibold">{cert.date}</span>
                  )}
                </div>
              ))}
            </div>
          </section>
        );

      case "leadership":
        if (content.leadership.length === 0) return null;
        return (
          <section key="leadership" style={{ marginTop: `${sectionGapPx}px` }}>
            <LatexSectionHeading
              title={
                isT2 ? "Extracurricular Activities" : "Leadership Experience"
              }
              templateId={content.templateId}
            />
            <div className="space-y-1">
              {content.leadership.map((lead) =>
                isT2 ? (
                  <div key={lead.id}>
                    <div className="flex justify-between gap-4 font-bold">
                      <span>{lead.organization}</span>
                      <span className="shrink-0 text-[0.95em]">
                        {lead.dateRange}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4 italic text-[0.95em]">
                      <span>{lead.role}</span>
                      <span className="shrink-0">{lead.context}</span>
                    </div>
                    <ul className="mt-0.5 list-disc space-y-[1.5px] pl-4 text-[0.95em]">
                      {lead.bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <div key={lead.id}>
                    <div className="flex justify-between gap-4">
                      <span className="font-bold">{lead.role}</span>
                      <span className="shrink-0 font-bold">
                        {lead.organization}
                      </span>
                    </div>
                    <div className="flex justify-between gap-4">
                      <span>{lead.context}</span>
                      <span className="shrink-0">{lead.dateRange}</span>
                    </div>
                    <ul className="mt-0.5 list-disc space-y-[1.5px] pl-4">
                      {lead.bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  </div>
                )
              )}
            </div>
          </section>
        );

      case "skills":
        if (isT2) {
          if (content.skills.length === 0) return null;
          return (
            <section key="skills" style={{ marginTop: `${sectionGapPx}px` }}>
              <LatexSectionHeading
                title="Technical Skills"
                templateId="template_2"
              />
              <ul className="list-disc space-y-[2px] pl-6 text-[0.95em]">
                {content.skills.map((group) => (
                  <li key={group.id}>
                    <strong>{group.category}:</strong> {group.items.join(", ")}
                  </li>
                ))}
              </ul>
            </section>
          );
        }
        if (
          content.skills.length === 0 &&
          content.relevantCoursework.length === 0
        ) {
          return null;
        }
        return (
          <section key="skills" style={{ marginTop: `${sectionGapPx}px` }}>
            <LatexSectionHeading title="Skills" templateId="template_1" />
            <ul className="list-disc space-y-[2px] pl-4">
              {content.skills.map((group) => (
                <li key={group.id}>
                  <strong>{group.category}:</strong> {group.items.join(", ")}
                </li>
              ))}
              {content.relevantCoursework.length > 0 && (
                <li>
                  <strong>Relevant Coursework:</strong>{" "}
                  {content.relevantCoursework.join(", ")}
                </li>
              )}
            </ul>
          </section>
        );
    }
  }

  const orderedSections = resolveSectionOrder(content);

  return (
    <div className="space-y-3">
      {/* Fit Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-center gap-2">
          {fitInfo.fits && !domOverflow ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 text-amber-400" />
          )}
          <span className="font-semibold">
            {fitInfo.fits && !domOverflow
              ? `Fits 1 Page (${fitInfo.fillPercent}% full)`
              : `Over 1 Page (${fitInfo.fillPercent}%)`}
          </span>
          <span className="text-[11px] text-neutral-400">
            · {isT2 ? "Template 2 (Letter)" : "Template 1 (A4)"}
          </span>
        </div>

        <button
          type="button"
          onClick={handleAutoFit}
          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-brand-600/15 px-3 text-[11px] font-semibold text-brand-600 hover:bg-brand-600/25 dark:text-brand-300"
        >
          <Minimize2 className="h-3.5 w-3.5" />
          Auto-Fit Spacing
        </button>
      </div>

      {(!fitInfo.fits || domOverflow) && (
        <OnePageTrimAdvisor
          content={content}
          analysis={analysis}
          jdText={jdText}
          domOverflow={domOverflow}
          onApplyDrop={(next, label) => onChange(next, label)}
          onSwitchToShort={onSwitchToShort}
          onOpenEdit={onOpenEdit}
        />
      )}

      {/* Paper Sheet Wrapper */}
      <div className="overflow-x-auto rounded-2xl border border-neutral-300 bg-neutral-200 p-2 dark:border-neutral-800 dark:bg-black">
        <div
          ref={sheetRef}
          style={{
            width: isT2 ? "816px" : "794px",
            minHeight: isT2 ? "1056px" : "1123px",
            maxHeight: isT2 ? "1056px" : "1123px",
            padding: `${Math.round(34 * spacingScale)}px 44px`,
            fontSize: `${baseFontPx}px`,
            lineHeight: 1.2,
            fontFamily: "'Times New Roman', Georgia, serif",
          }}
          className="resume-paper mx-auto overflow-hidden bg-white text-[#0d0d12] shadow-lg"
        >
          {/* Header */}
          <div className="text-center">
            <h1
              contentEditable={editable}
              suppressContentEditableWarning
              style={isT2 ? { fontVariant: "small-caps" } : undefined}
              onBlur={(e) => {
                const next = structuredClone(content);
                next.header.name =
                  e.currentTarget.textContent ?? next.header.name;
                onChange(next);
              }}
              className={`${
                isT2 ? "text-[1.9em] font-semibold" : "text-[1.46em] font-bold"
              } tracking-tight outline-none focus:bg-emerald-50`}
            >
              {content.header.name}
            </h1>

            <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-2 text-[0.9em] text-black">
              {isT2 ? (
                <>
                  {content.header.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3 w-3 fill-black text-black" />
                      <span>{content.header.phone}</span>
                    </span>
                  )}
                  {content.header.email && (
                    <span className="inline-flex items-center gap-1">
                      <Mail className="h-3 w-3 text-black" />
                      <span className="underline">{content.header.email}</span>
                    </span>
                  )}
                  {content.header.linkedin && (
                    <span className="inline-flex items-center gap-1">
                      <Linkedin className="h-3 w-3 fill-black text-black" />
                      <span className="underline">
                        {formatHandle(content.header.linkedin)}
                      </span>
                    </span>
                  )}
                  {content.header.github && (
                    <span className="inline-flex items-center gap-1">
                      <Github className="h-3 w-3 text-black" />
                      <span className="underline">
                        {formatHandle(content.header.github)}
                      </span>
                    </span>
                  )}
                  {content.header.portfolio && (
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3 w-3 text-black" />
                      <span className="underline">
                        {formatHandle(content.header.portfolio)}
                      </span>
                    </span>
                  )}
                </>
              ) : (
                <>
                  {content.header.linkedin && (
                    <span className="inline-flex items-center gap-1">
                      <Linkedin className="h-3 w-3 fill-black text-black" />
                      <span>{formatHandle(content.header.linkedin)}</span>
                    </span>
                  )}
                  {content.header.email && (
                    <>
                      {content.header.linkedin && (
                        <span className="text-neutral-500">|</span>
                      )}
                      <span className="inline-flex items-center gap-1">
                        <Mail className="h-3 w-3 text-black" />
                        <span>{content.header.email}</span>
                      </span>
                    </>
                  )}
                  {content.header.phone && (
                    <>
                      <span className="text-neutral-500">|</span>
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3 fill-black text-black" />
                        <span>{content.header.phone}</span>
                      </span>
                    </>
                  )}
                  {content.header.github && (
                    <>
                      <span className="text-neutral-500">|</span>
                      <span className="inline-flex items-center gap-1">
                        <Github className="h-3 w-3 text-black" />
                        <span>{formatHandle(content.header.github)}</span>
                      </span>
                    </>
                  )}
                  {content.header.portfolio && (
                    <>
                      <span className="text-neutral-500">|</span>
                      <span className="inline-flex items-center gap-1">
                        <Globe className="h-3 w-3 text-black" />
                        <span>{formatHandle(content.header.portfolio)}</span>
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {orderedSections.map((sectionKey) => renderSection(sectionKey))}
        </div>
      </div>
    </div>
  );
}
