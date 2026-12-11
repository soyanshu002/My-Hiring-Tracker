"use client";

import React, { useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  FileUp,
  KeyRound,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import {
  getClientGeminiKey,
  getClientGeminiModel,
  getClientGroqKey,
  setClientGeminiKey,
  setClientGeminiModel,
  setClientGroqKey,
} from "@/lib/ai/client-ai";
import { GEMINI_MODEL_OPTIONS } from "@/lib/ai/models";
import type { Profile, ResumeTemplateId } from "@/types/models";

interface SectionCardProps {
  title: string;
  subtitle?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

function SectionCard({
  title,
  subtitle,
  open,
  onToggle,
  children,
}: SectionCardProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-950">
      <button
        type="button"
        onClick={onToggle}
        className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <div>
          <h2 className="text-sm font-bold">{title}</h2>
          {subtitle && (
            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
              {subtitle}
            </p>
          )}
        </div>
        {open ? (
          <ChevronUp className="h-4 w-4 text-neutral-400" />
        ) : (
          <ChevronDown className="h-4 w-4 text-neutral-400" />
        )}
      </button>
      {open && (
        <div className="space-y-4 border-t border-neutral-900 p-4 dark:border-neutral-800">
          {children}
        </div>
      )}
    </section>
  );
}

export default function ProfilePage() {
  const { db, user, updateProfile, resetToSeedData, signOut } = useApp();
  const [draft, setDraft] = useState<Profile | null>(null);
  const [openSection, setOpenSection] = useState<string>("basic");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [newCoursework, setNewCoursework] = useState("");
  const [newSkillInputs, setNewSkillInputs] = useState<Record<string, string>>(
    {}
  );
  const [geminiKey, setGeminiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState("");
  const [groqKey, setGroqKey] = useState("");
  const [keySavedMsg, setKeySavedMsg] = useState<string | null>(null);
  const [showReimport, setShowReimport] = useState(false);

  useEffect(() => {
    setGeminiKey(getClientGeminiKey(user?.uid));
    setGeminiModel(getClientGeminiModel(user?.uid));
    setGroqKey(getClientGroqKey(user?.uid));
  }, [user?.uid]);

  useEffect(() => {
    if (db?.profile) {
      setDraft(JSON.parse(JSON.stringify(db.profile)) as Profile);
    }
  }, [db?.profile]);

  if (!draft) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-400 dark:border-neutral-800 dark:bg-neutral-950">
        Loading profile...
      </div>
    );
  }

  if (showReimport) {
    return (
      <OnboardingWizard
        mode="merge"
        onMerged={(msg) => setStatusMsg(msg)}
        onCancel={() => setShowReimport(false)}
      />
    );
  }

  function toggleSection(key: string) {
    setOpenSection((prev) => (prev === key ? "" : key));
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      await updateProfile(draft);
      setStatusMsg("Profile saved.");
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function addSkillItem(groupId: string) {
    const raw = (newSkillInputs[groupId] ?? "").trim();
    if (!raw || !draft) return;
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setDraft({
      ...draft,
      skills: draft.skills.map((g) =>
        g.id === groupId
          ? { ...g, items: Array.from(new Set([...g.items, ...parts])) }
          : g
      ),
    });
    setNewSkillInputs((prev) => ({ ...prev, [groupId]: "" }));
  }

  function addCoursework() {
    const raw = newCoursework.trim();
    if (!raw || !draft) return;
    const parts = raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    setDraft({
      ...draft,
      coursework: Array.from(new Set([...draft.coursework, ...parts])),
    });
    setNewCoursework("");
  }

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Profile</h1>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Source of truth for resume headers, education, skills & experience
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-xs font-semibold text-white transition hover:bg-brand-500 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save All"}
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-300">
          {statusMsg}
        </div>
      )}

      {/* 1. Basic & Links */}
      <SectionCard
        title="Basic Details & Links"
        subtitle={`${draft.name} · ${draft.email}`}
        open={openSection === "basic"}
        onToggle={() => toggleSection("basic")}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              Full Name
            </label>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              Email
            </label>
            <input
              type="email"
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              Phone
            </label>
            <input
              type="text"
              value={draft.phone}
              onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              Location
            </label>
            <input
              type="text"
              value={draft.location}
              onChange={(e) => setDraft({ ...draft, location: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              LinkedIn URL
            </label>
            <input
              type="url"
              value={draft.linkedin}
              onChange={(e) => setDraft({ ...draft, linkedin: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              GitHub URL
            </label>
            <input
              type="url"
              value={draft.github}
              onChange={(e) => setDraft({ ...draft, github: e.target.value })}
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-neutral-400">
              Portfolio URL (optional)
            </label>
            <input
              type="url"
              value={draft.portfolio}
              onChange={(e) =>
                setDraft({ ...draft, portfolio: e.target.value })
              }
              placeholder="https://..."
              className="min-h-[44px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm outline-none focus:border-brand-500 dark:border-neutral-700"
            />
          </div>
        </div>
      </SectionCard>

      {/* 2. Education */}
      <SectionCard
        title="Education"
        subtitle={`${draft.education.length} entries`}
        open={openSection === "education"}
        onToggle={() => toggleSection("education")}
      >
        <div className="space-y-3">
          {draft.education.map((edu, idx) => (
            <div
              key={edu.id}
              className="space-y-2.5 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-400">
                  Education #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      education: draft.education.filter((e) => e.id !== edu.id),
                    })
                  }
                  className="text-rose-400 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <input
                type="text"
                value={edu.institution}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    education: draft.education.map((item) =>
                      item.id === edu.id
                        ? { ...item, institution: e.target.value }
                        : item
                    ),
                  })
                }
                placeholder="Institution"
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm dark:border-neutral-700"
              />
              <input
                type="text"
                value={edu.degree}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    education: draft.education.map((item) =>
                      item.id === edu.id
                        ? { ...item, degree: e.target.value }
                        : item
                    ),
                  })
                }
                placeholder="Degree / Stream"
                className="min-h-[42px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm dark:border-neutral-700"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={edu.gradeLabel}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      education: draft.education.map((item) =>
                        item.id === edu.id
                          ? { ...item, gradeLabel: e.target.value }
                          : item
                      ),
                    })
                  }
                  placeholder="CGPA"
                  className="min-h-[42px] rounded-xl border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <input
                  type="text"
                  value={edu.gradeValue}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      education: draft.education.map((item) =>
                        item.id === edu.id
                          ? { ...item, gradeValue: e.target.value }
                          : item
                      ),
                    })
                  }
                  placeholder="7.73/10.0"
                  className="min-h-[42px] rounded-xl border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <input
                  type="text"
                  value={edu.dateRange}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      education: draft.education.map((item) =>
                        item.id === edu.id
                          ? { ...item, dateRange: e.target.value }
                          : item
                      ),
                    })
                  }
                  placeholder="Nov 2022 - Present"
                  className="min-h-[42px] rounded-xl border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                education: [
                  ...draft.education,
                  {
                    id: `edu-${Date.now()}`,
                    institution: "",
                    degree: "",
                    gradeLabel: "CGPA",
                    gradeValue: "",
                    dateRange: "",
                  },
                ],
              })
            }
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-dashed border-neutral-300 px-3.5 text-xs font-semibold text-brand-500 dark:border-neutral-700"
          >
            <Plus className="h-4 w-4" /> Add Education
          </button>
        </div>
      </SectionCard>

      {/* 3. Skills & Coursework */}
      <SectionCard
        title="Skills & Relevant Coursework"
        subtitle={`${draft.skills.length} skill groups · ${draft.coursework.length} courses`}
        open={openSection === "skills"}
        onToggle={() => toggleSection("skills")}
      >
        <div className="space-y-4">
          {draft.skills.map((group) => (
            <div
              key={group.id}
              className="space-y-2 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800"
            >
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={group.category}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      skills: draft.skills.map((g) =>
                        g.id === group.id
                          ? { ...g, category: e.target.value }
                          : g
                      ),
                    })
                  }
                  className="min-h-[38px] flex-1 rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs font-bold dark:border-neutral-700"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      skills: draft.skills.filter((g) => g.id !== group.id),
                    })
                  }
                  className="text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {group.items.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300"
                  >
                    {item}
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          skills: draft.skills.map((g) =>
                            g.id === group.id
                              ? {
                                  ...g,
                                  items: g.items.filter((i) => i !== item),
                                }
                              : g
                          ),
                        })
                      }
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSkillInputs[group.id] ?? ""}
                  onChange={(e) =>
                    setNewSkillInputs((prev) => ({
                      ...prev,
                      [group.id]: e.target.value,
                    }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSkillItem(group.id);
                    }
                  }}
                  placeholder="Add skills (comma separated)"
                  className="min-h-[40px] flex-1 rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
                />
                <button
                  type="button"
                  onClick={() => addSkillItem(group.id)}
                  className="min-h-[40px] rounded-xl bg-neutral-800 px-3 text-xs font-semibold text-neutral-900"
                >
                  Add
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                skills: [
                  ...draft.skills,
                  {
                    id: `sk-${Date.now()}`,
                    category: "New Skill Category",
                    items: [],
                  },
                ],
              })
            }
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-dashed border-neutral-300 px-3 text-xs font-semibold text-brand-500 dark:border-neutral-700"
          >
            <Plus className="h-4 w-4" /> Add Skill Group
          </button>

          {/* Coursework pool */}
          <div className="space-y-2 border-t border-neutral-800 pt-3 dark:border-neutral-800">
            <label className="block text-xs font-bold">
              Relevant Coursework Pool
            </label>
            <div className="flex flex-wrap gap-1.5">
              {draft.coursework.map((course) => (
                <span
                  key={course}
                  className="inline-flex items-center gap-1 rounded-full bg-neutral-900 px-2.5 py-1 text-xs text-neutral-700 dark:bg-neutral-800 dark:text-neutral-200"
                >
                  {course}
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        coursework: draft.coursework.filter(
                          (c) => c !== course
                        ),
                      })
                    }
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCoursework}
                onChange={(e) => setNewCoursework(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCoursework();
                  }
                }}
                placeholder="Add coursework (e.g., Deep Learning, Econometrics)"
                className="min-h-[40px] flex-1 rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
              />
              <button
                type="button"
                onClick={addCoursework}
                className="min-h-[40px] rounded-xl bg-neutral-800 px-3 text-xs font-semibold text-neutral-900"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      </SectionCard>

      {/* 4. Experience, Leadership, Achievements & Certifications */}
      <SectionCard
        title="Experience, Leadership & Achievements"
        subtitle={`${draft.experience.length} exp · ${draft.leadership.length} leadership · ${draft.achievements.length} achievements · ${draft.certifications.length} certs`}
        open={openSection === "extra"}
        onToggle={() => toggleSection("extra")}
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-400">
                Professional Experience
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    experience: [
                      ...draft.experience,
                      {
                        id: `exp-${Date.now()}`,
                        organization: "",
                        location: "",
                        role: "",
                        dateRange: "",
                        subProjects: [
                          {
                            id: `sub-${Date.now()}`,
                            title: "",
                            techStack: "",
                            dateRange: "",
                            bullets: [""],
                          },
                        ],
                      },
                    ],
                  })
                }
                className="text-xs font-semibold text-brand-500"
              >
                + Add Role
              </button>
            </div>
            {draft.experience.map((exp, eIdx) => (
              <div
                key={exp.id}
                className="space-y-2.5 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                    Experience #{eIdx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        experience: draft.experience.filter(
                          (item) => item.id !== exp.id
                        ),
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove Role
                  </button>
                </div>
                <input
                  type="text"
                  value={exp.organization}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      experience: draft.experience.map((item) =>
                        item.id === exp.id
                          ? { ...item, organization: e.target.value }
                          : item
                      ),
                    })
                  }
                  placeholder="Organization"
                  className="min-h-[40px] w-full rounded-xl border border-neutral-300 bg-transparent px-3 text-sm font-semibold dark:border-neutral-700"
                />
                <div className="grid gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    value={exp.role}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        experience: draft.experience.map((item) =>
                          item.id === exp.id
                            ? { ...item, role: e.target.value }
                            : item
                        ),
                      })
                    }
                    placeholder="Role Title"
                    className="min-h-[40px] rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
                  />
                  <input
                    type="text"
                    value={exp.location}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        experience: draft.experience.map((item) =>
                          item.id === exp.id
                            ? { ...item, location: e.target.value }
                            : item
                        ),
                      })
                    }
                    placeholder="Location"
                    className="min-h-[40px] rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
                  />
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={exp.dateRange}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          experience: draft.experience.map((item) =>
                            item.id === exp.id
                              ? { ...item, dateRange: e.target.value }
                              : item
                          ),
                        })
                      }
                      placeholder="Role Timeline (e.g. May 2025 - Jul 2025)"
                      className="min-h-[40px] flex-1 rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
                    />
                    {exp.dateRange && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            experience: draft.experience.map((item) =>
                              item.id === exp.id
                                ? { ...item, dateRange: "" }
                                : item
                            ),
                          })
                        }
                        aria-label="Clear role timeline"
                        className="flex h-[40px] w-[36px] shrink-0 items-center justify-center rounded-xl border border-neutral-300 text-rose-500 hover:bg-rose-500/10 dark:border-neutral-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Sub-projects / Bullet Groups */}
                <div className="space-y-2 border-t border-neutral-200 pt-2 dark:border-neutral-800">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                      Sub-Projects / Work Details ({exp.subProjects.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          experience: draft.experience.map((item) =>
                            item.id === exp.id
                              ? {
                                  ...item,
                                  subProjects: [
                                    ...item.subProjects,
                                    {
                                      id: `sub-${Date.now()}`,
                                      title: "",
                                      techStack: "",
                                      dateRange: "",
                                      bullets: [""],
                                    },
                                  ],
                                }
                              : item
                          ),
                        })
                      }
                      className="text-[11px] font-semibold text-brand-500"
                    >
                      + Add Sub-Project
                    </button>
                  </div>

                  {exp.subProjects.map((sub) => (
                    <div
                      key={sub.id}
                      className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 dark:border-neutral-800 dark:bg-black"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={sub.title}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              experience: draft.experience.map((item) =>
                                item.id === exp.id
                                  ? {
                                      ...item,
                                      subProjects: item.subProjects.map((sp) =>
                                        sp.id === sub.id
                                          ? { ...sp, title: e.target.value }
                                          : sp
                                      ),
                                    }
                                  : item
                              ),
                            })
                          }
                          placeholder="Sub-project title (optional)"
                          className="min-h-[36px] flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-semibold dark:border-neutral-700 dark:bg-neutral-950"
                        />
                        <div className="flex flex-1 gap-1">
                          <input
                            type="text"
                            value={sub.dateRange}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                experience: draft.experience.map((item) =>
                                  item.id === exp.id
                                    ? {
                                        ...item,
                                        subProjects: item.subProjects.map(
                                          (sp) =>
                                            sp.id === sub.id
                                              ? {
                                                  ...sp,
                                                  dateRange: e.target.value,
                                                }
                                              : sp
                                        ),
                                      }
                                    : item
                                ),
                              })
                            }
                            placeholder="Sub-project timeline (optional)"
                            className="min-h-[36px] flex-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs dark:border-neutral-700 dark:bg-neutral-950"
                          />
                          {sub.dateRange && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  experience: draft.experience.map((item) =>
                                    item.id === exp.id
                                      ? {
                                          ...item,
                                          subProjects: item.subProjects.map(
                                            (sp) =>
                                              sp.id === sub.id
                                                ? { ...sp, dateRange: "" }
                                                : sp
                                          ),
                                        }
                                      : item
                                  ),
                                })
                              }
                              aria-label="Clear sub-project timeline"
                              className="flex h-[36px] w-[32px] shrink-0 items-center justify-center rounded-lg border border-neutral-300 text-rose-500 hover:bg-rose-500/10 dark:border-neutral-700"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              experience: draft.experience.map((item) =>
                                item.id === exp.id
                                  ? {
                                      ...item,
                                      subProjects: item.subProjects.filter(
                                        (sp) => sp.id !== sub.id
                                      ),
                                    }
                                  : item
                              ),
                            })
                          }
                          aria-label="Delete sub-project"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={sub.techStack}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            experience: draft.experience.map((item) =>
                              item.id === exp.id
                                ? {
                                    ...item,
                                    subProjects: item.subProjects.map((sp) =>
                                      sp.id === sub.id
                                        ? { ...sp, techStack: e.target.value }
                                        : sp
                                    ),
                                  }
                                : item
                            ),
                          })
                        }
                        placeholder="Tech stack (optional)"
                        className="min-h-[34px] w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-xs dark:border-neutral-700 dark:bg-neutral-950"
                      />
                      {sub.bullets.map((bullet, bIdx) => (
                        <div key={bIdx} className="flex gap-1.5">
                          <textarea
                            rows={2}
                            value={bullet}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                experience: draft.experience.map((item) =>
                                  item.id === exp.id
                                    ? {
                                        ...item,
                                        subProjects: item.subProjects.map(
                                          (sp) =>
                                            sp.id === sub.id
                                              ? {
                                                  ...sp,
                                                  bullets: sp.bullets.map(
                                                    (oldB, i) =>
                                                      i === bIdx
                                                        ? e.target.value
                                                        : oldB
                                                  ),
                                                }
                                              : sp
                                        ),
                                      }
                                    : item
                                ),
                              })
                            }
                            className="flex-1 rounded-lg border border-neutral-300 bg-white p-2 text-xs dark:border-neutral-700 dark:bg-neutral-950"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                experience: draft.experience.map((item) =>
                                  item.id === exp.id
                                    ? {
                                        ...item,
                                        subProjects: item.subProjects.map(
                                          (sp) =>
                                            sp.id === sub.id
                                              ? {
                                                  ...sp,
                                                  bullets: sp.bullets.filter(
                                                    (_, i) => i !== bIdx
                                                  ),
                                                }
                                              : sp
                                        ),
                                      }
                                    : item
                                ),
                              })
                            }
                            aria-label="Delete experience bullet"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-500 hover:bg-rose-500/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            experience: draft.experience.map((item) =>
                              item.id === exp.id
                                ? {
                                    ...item,
                                    subProjects: item.subProjects.map((sp) =>
                                      sp.id === sub.id
                                        ? { ...sp, bullets: [...sp.bullets, ""] }
                                        : sp
                                    ),
                                  }
                                : item
                            ),
                          })
                        }
                        className="text-[11px] font-semibold text-brand-500"
                      >
                        + Add Bullet
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-400">
                Leadership
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    leadership: [
                      ...draft.leadership,
                      {
                        id: `lead-${Date.now()}`,
                        role: "",
                        organization: "",
                        context: "",
                        dateRange: "",
                        bullets: [""],
                      },
                    ],
                  })
                }
                className="text-xs font-semibold text-brand-500"
              >
                + Add
              </button>
            </div>
            {draft.leadership.map((item) => (
              <div
                key={item.id}
                className="space-y-2 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800"
              >
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={item.role}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        leadership: draft.leadership.map((l) =>
                          l.id === item.id ? { ...l, role: e.target.value } : l
                        ),
                      })
                    }
                    placeholder="Role (e.g., Secretary)"
                    className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                  />
                  <input
                    type="text"
                    value={item.organization}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        leadership: draft.leadership.map((l) =>
                          l.id === item.id
                            ? { ...l, organization: e.target.value }
                            : l
                        ),
                      })
                    }
                    placeholder="Organization"
                    className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                  />
                </div>
                <textarea
                  rows={2}
                  value={item.bullets[0] ?? ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      leadership: draft.leadership.map((l) =>
                        l.id === item.id
                          ? { ...l, bullets: [e.target.value] }
                          : l
                      ),
                    })
                  }
                  placeholder="Leadership bullet..."
                  className="w-full rounded-lg border border-neutral-300 bg-transparent p-2 text-xs dark:border-neutral-700"
                />
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-400">
                Achievements
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    achievements: [
                      ...draft.achievements,
                      {
                        id: `ach-${Date.now()}`,
                        label: "",
                        description: "",
                        year: "2026",
                      },
                    ],
                  })
                }
                className="text-xs font-semibold text-brand-500"
              >
                + Add
              </button>
            </div>
            {draft.achievements.map((ach) => (
              <div
                key={ach.id}
                className="grid gap-2 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800 sm:grid-cols-[1fr_2fr_auto]"
              >
                <input
                  type="text"
                  value={ach.label}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      achievements: draft.achievements.map((a) =>
                        a.id === ach.id ? { ...a, label: e.target.value } : a
                      ),
                    })
                  }
                  placeholder="Title"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <input
                  type="text"
                  value={ach.description}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      achievements: draft.achievements.map((a) =>
                        a.id === ach.id
                          ? { ...a, description: e.target.value }
                          : a
                      ),
                    })
                  }
                  placeholder="Description"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      achievements: draft.achievements.filter(
                        (a) => a.id !== ach.id
                      ),
                    })
                  }
                  className="flex h-[38px] w-[38px] items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wide text-neutral-400">
                Certifications
              </h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    certifications: [
                      ...draft.certifications,
                      {
                        id: `cert-${Date.now()}`,
                        name: "",
                        issuer: "",
                        date: "",
                        url: "",
                      },
                    ],
                  })
                }
                className="text-xs font-semibold text-brand-500"
              >
                + Add
              </button>
            </div>
            {draft.certifications.map((cert) => (
              <div
                key={cert.id}
                className="grid gap-2 rounded-xl border border-neutral-800 p-3 dark:border-neutral-800 sm:grid-cols-[2fr_1fr_auto]"
              >
                <input
                  type="text"
                  value={cert.name}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      certifications: draft.certifications.map((c) =>
                        c.id === cert.id ? { ...c, name: e.target.value } : c
                      ),
                    })
                  }
                  placeholder="Certification name"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <input
                  type="text"
                  value={cert.issuer}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      certifications: draft.certifications.map((c) =>
                        c.id === cert.id ? { ...c, issuer: e.target.value } : c
                      ),
                    })
                  }
                  placeholder="Issuer"
                  className="min-h-[38px] rounded-lg border border-neutral-300 bg-transparent px-2.5 text-xs dark:border-neutral-700"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      certifications: draft.certifications.filter(
                        (c) => c.id !== cert.id
                      ),
                    })
                  }
                  className="flex h-[38px] w-[38px] items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>

      {/* Gemini Key for Firebase Static Hosting PWA */}
      <section className="space-y-2 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-brand-400" />
          <h2 className="text-sm font-bold">
            Gemini API Key (For Firebase Hosting PWA)
          </h2>
        </div>
        <p className="text-xs text-neutral-400">
          Stored only in your browser&apos;s localStorage so AI JD analysis,
          project import, and resume tailoring work directly on static Firebase
          Hosting (Spark free tier) without a backend server.
        </p>
        <div className="flex gap-2">
          <input
            type="password"
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="AIzaSy... (from aistudio.google.com)"
            className="min-h-[42px] flex-1 rounded-xl border border-neutral-300 bg-transparent px-3 text-xs dark:border-neutral-700"
          />
          <button
            type="button"
            onClick={() => {
              setClientGeminiKey(geminiKey, user?.uid);
              setClientGeminiModel(geminiModel, user?.uid);
              setClientGroqKey(groqKey, user?.uid);
              setKeySavedMsg("AI settings saved for your account.");
            }}
            className="min-h-[42px] rounded-xl bg-brand-600 px-4 text-xs font-semibold text-white hover:bg-brand-500"
          >
            Save AI Settings
          </button>
        </div>

        <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
              Preferred Gemini Model
            </label>
            <select
              value={geminiModel}
              onChange={(e) => {
                setGeminiModel(e.target.value);
                setClientGeminiModel(e.target.value, user?.uid);
              }}
              className="min-h-[40px] w-full rounded-xl border border-neutral-700 bg-black px-3 text-xs font-semibold"
            >
              {GEMINI_MODEL_OPTIONS.map((opt) => (
                <option key={opt.value || "auto"} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-neutral-400">
              Free Backup Groq Key (Fallback on Gemini 503)
            </label>
            <input
              type="password"
              value={groqKey}
              onChange={(e) => setGroqKey(e.target.value)}
              placeholder="gsk_... (console.groq.com/keys)"
              className="min-h-[40px] w-full rounded-xl border border-neutral-700 bg-transparent px-3 text-xs"
            />
          </div>
        </div>
        {keySavedMsg && (
          <p className="text-xs font-medium text-emerald-400">{keySavedMsg}</p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-800 pt-3">
          <div>
            <label className="block text-xs font-bold">
              Default Resume Template
            </label>
            <p className="text-[11px] text-neutral-400">
              Used whenever you generate a new tailored resume
            </p>
          </div>
          <select
            value={draft.preferredTemplate ?? "template_1"}
            onChange={(e) =>
              setDraft({
                ...draft,
                preferredTemplate: e.target.value as ResumeTemplateId,
              })
            }
            className="min-h-[40px] rounded-xl border border-neutral-700 bg-black px-3 text-xs font-semibold"
          >
            <option value="template_1">Template 1: Classic Blue (A4)</option>
            <option value="template_2">
              Template 2: Jake&apos;s Academic (Letter)
            </option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-800 pt-3">
          <div>
            <p className="text-xs font-semibold">
              Want to add skills, projects, and experiences to your profile?
            </p>
            <p className="text-[11px] text-neutral-400">
              Upload 1–3 resumes — existing items are checked so duplicates
              aren&apos;t added.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowReimport(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3.5 text-xs font-semibold text-brand-400 hover:bg-brand-500/20"
          >
            <FileUp className="h-3.5 w-3.5" />
            Upload Resumes to Add
          </button>
        </div>
      </section>

      {/* Account & Seed Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
        <div className="text-xs text-neutral-400">
          Signed in as{" "}
          <strong className="text-neutral-900 dark:text-neutral-100">
            {user?.email}
          </strong>{" "}
          ({user?.mode === "firebase" ? "Firebase Auth" : "Local Dev"})
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => void resetToSeedData()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-neutral-300 px-3 text-xs font-semibold hover:bg-neutral-900 dark:border-neutral-700 dark:hover:bg-neutral-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Re-seed Sample Data
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/40 px-3 text-xs font-semibold text-rose-400 hover:bg-rose-500/10"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
