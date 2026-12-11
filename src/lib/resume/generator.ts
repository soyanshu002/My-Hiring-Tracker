import { fitResumeToOnePage } from "@/lib/resume/fit-check";
import { resolveSectionOrder } from "@/lib/resume/sections";
import type { AiResumeTailorOutput } from "@/lib/schemas";
import type {
  BulletEmphasis,
  Profile,
  Project,
  ResumeSectionKey,
  ResumeTemplateId,
  SkillGroup,
  TailoredResumeContent,
} from "@/types/models";

export const BULLET_EMPHASIS_OPTIONS: ReadonlyArray<{
  value: BulletEmphasis;
  label: string;
  shortLabel: string;
  hint: string;
}> = [
  {
    value: "auto",
    label: "Auto-Tailored to JD",
    shortLabel: "Auto",
    hint: "2–3 balanced JD-tailored bullets",
  },
  {
    value: "impact",
    label: "Impact-Focused",
    shortLabel: "Impact",
    hint: "2–3 metric & outcome-led bullets",
  },
  {
    value: "technical",
    label: "Technical Deep-Dive",
    shortLabel: "Technical",
    hint: "2–4 detailed architecture & stack bullets",
  },
  {
    value: "short",
    label: "Short (Compact 1-Page)",
    shortLabel: "Short",
    hint: "1–2 concise 1-line bullets",
  },
];

export function buildBulletEmphasisInstruction(style: BulletEmphasis): string {
  switch (style) {
    case "short":
      return "Write ultra-concise 1-line bullets (1-2 bullets per project, ~10-16 words each) optimized for a tight 1-page fit.";
    case "impact":
      return "Write impact-focused bullets (2-3 bullets per project, ~15-24 words each) leading with quantified outcomes and measurable results.";
    case "technical":
      return "Write detailed technical deep-dive bullets (2-4 bullets per project, ~18-28 words each) emphasizing architecture, tools, methods, and implementation details.";
    case "auto":
    default:
      return "Write balanced JD-tailored bullets (2-3 bullets per project, ~14-22 words each) mirroring relevant JD terminology strictly from verified facts.";
  }
}

export function resolveProjectBankBullets(
  project: Project,
  style: BulletEmphasis
): string[] {
  if (style === "short") {
    if (project.bullets.short.length > 0) {
      return [...project.bullets.short];
    }
    const base =
      project.bullets.impact.length > 0
        ? project.bullets.impact
        : project.bullets.technical;
    return base.length > 0 ? base.slice(0, 2) : [project.summary];
  }

  const primary =
    style === "auto" ? project.bullets.impact : project.bullets[style];
  if (primary.length > 0) return [...primary];
  if (project.bullets.impact.length > 0) return [...project.bullets.impact];
  if (project.bullets.technical.length > 0) {
    return [...project.bullets.technical];
  }
  if (project.bullets.short.length > 0) return [...project.bullets.short];
  return [project.summary];
}

/**
 * Replaces project bullets in an existing TailoredResumeContent from the Project Bank
 * according to the chosen BulletEmphasis, then re-runs 1-page fit check.
 */
export function applyBulletEmphasisFromBank(
  content: TailoredResumeContent,
  availableProjects: Project[],
  style: BulletEmphasis
): TailoredResumeContent {
  const byId = new Map(availableProjects.map((p) => [p.id, p]));
  const next: TailoredResumeContent = {
    ...structuredClone(content),
    bulletStyle: style,
    fitMeta: {
      ...content.fitMeta,
      droppedBullets: [],
    },
  };

  next.projects = next.projects.map((proj) => {
    const bank = byId.get(proj.projectId);
    if (!bank) {
      if (style === "short" && proj.bullets.length > 2) {
        return { ...proj, bullets: proj.bullets.slice(0, 2) };
      }
      return proj;
    }
    return {
      ...proj,
      bullets: resolveProjectBankBullets(bank, style),
    };
  });

  return fitResumeToOnePage(next).fittedContent;
}

export interface ResumeBuildOptions {
  templateId?: ResumeTemplateId;
  sectionOrder?: ResumeSectionKey[];
  profile: Profile;
  selectedProjects: Project[];
  chosenSkillGroups: SkillGroup[];
  chosenCoursework: string[];
  includeEducation?: boolean;
  includeExperience: boolean;
  includeLeadership: boolean;
  includeAchievements: boolean;
  bulletStyle: BulletEmphasis;
}

function pickConciseProjectTools(
  rawTools: string[],
  chosenSkillGroups: SkillGroup[],
  maxTools = 4
): string {
  const flatTools = rawTools
    .flatMap((t) => t.split(","))
    .map((t) => t.trim())
    .filter(Boolean);

  const uniqueTools: string[] = [];
  const seen = new Set<string>();
  for (const t of flatTools) {
    const k = t.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      uniqueTools.push(t);
    }
  }

  const chosenSet = new Set(
    chosenSkillGroups.flatMap((g) => g.items.map((i) => i.toLowerCase()))
  );
  const prioritized = [
    ...uniqueTools.filter((t) => chosenSet.has(t.toLowerCase())),
    ...uniqueTools.filter((t) => !chosenSet.has(t.toLowerCase())),
  ];

  return prioritized.slice(0, maxTools).join(", ");
}

export function assembleTailoredResume(
  options: ResumeBuildOptions,
  aiTailoredProjects?: AiResumeTailorOutput["projects"]
): TailoredResumeContent {
  const aiMap = new Map(
    (aiTailoredProjects ?? []).map((p) => [p.projectId, p.bullets])
  );

  const projects = options.selectedProjects.map((project) => {
    const baseBullets = resolveProjectBankBullets(project, options.bulletStyle);
    const bullets = aiMap.get(project.id) ?? baseBullets;

    return {
      projectId: project.id,
      title: project.title,
      category: project.category || "Applied Project",
      toolsLine: pickConciseProjectTools(
        project.tools,
        options.chosenSkillGroups,
        4
      ),
      duration: project.duration,
      linkUrl: project.links[0]?.url ?? "",
      bullets,
    };
  });

  const resolvedTemplateId =
    options.templateId ?? options.profile.preferredTemplate ?? "template_1";

  const raw: TailoredResumeContent = {
    templateId: resolvedTemplateId,
    sectionOrder: resolveSectionOrder({
      templateId: resolvedTemplateId,
      sectionOrder: options.sectionOrder,
    }),
    bulletStyle: options.bulletStyle,
    header: {
      name: options.profile.name,
      email: options.profile.email,
      phone: options.profile.phone,
      linkedin: options.profile.linkedin,
      github: options.profile.github,
      portfolio: options.profile.portfolio,
      location: options.profile.location,
    },
    education:
      options.includeEducation === false ? [] : options.profile.education,
    experience: options.includeExperience ? options.profile.experience : [],
    projects,
    leadership: options.includeLeadership ? options.profile.leadership : [],
    skills: options.chosenSkillGroups.filter((g) => g.items.length > 0),
    relevantCoursework: options.chosenCoursework,
    achievements: options.includeAchievements
      ? options.profile.achievements
      : [],
    certifications: options.includeAchievements
      ? options.profile.certifications
      : [],
    fitMeta: {
      fontScale: 1,
      spacingScale: 1,
      droppedBullets: [],
    },
  };

  return fitResumeToOnePage(raw).fittedContent;
}

export function fallbackTailorResume(
  company: string,
  role: string,
  options: ResumeBuildOptions
): {
  resumeContent: TailoredResumeContent;
  coverNoteEmail: string;
  coverNoteLinkedIn: string;
} {
  const resumeContent = assembleTailoredResume(options);
  const topProj = options.selectedProjects[0];
  const topTools = options.chosenSkillGroups
    .flatMap((g) => g.items)
    .slice(0, 5)
    .join(", ");

  const coverNoteEmail = `Subject: Application for ${role} - ${options.profile.name}\n\nHi Hiring Team at ${company},\n\nI am a Dual Degree (B.Tech + M.Tech) student at NIT Rourkela applying for the ${role} position. Through my work with ${topTools}${topProj ? ` — including ${topProj.title} (${topProj.results || topProj.summary})` : ""}, I have hands-on experience turning messy datasets into reliable analytics and predictive models.\n\nI would welcome the opportunity to contribute to ${company}. Thank you for your time and consideration.\n\nBest regards,\n${options.profile.name}\n${options.profile.phone} | ${options.profile.linkedin}`;

  const coverNoteLinkedIn = `Hi! I'm ${options.profile.name} (NIT Rourkela) and just applied for the ${role} role at ${company}. My background spans ${topTools}${topProj ? ` (recently worked on ${topProj.title})` : ""}. Would love to connect and learn more about the team!`;

  return {
    resumeContent,
    coverNoteEmail,
    coverNoteLinkedIn,
  };
}
