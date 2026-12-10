import { fitResumeToOnePage } from "@/lib/resume/fit-check";
import { resolveSectionOrder } from "@/lib/resume/sections";
import type { AiResumeTailorOutput } from "@/lib/schemas";
import type {
  Profile,
  Project,
  ResumeSectionKey,
  ResumeTemplateId,
  SkillGroup,
  TailoredResumeContent,
} from "@/types/models";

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
  bulletStyle: "auto" | "technical" | "impact" | "short";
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
    const fallbackVariant =
      options.bulletStyle === "auto" ? "impact" : options.bulletStyle;
    const baseBullets =
      project.bullets[fallbackVariant].length > 0
        ? project.bullets[fallbackVariant]
        : project.bullets.technical.length > 0
          ? project.bullets.technical
          : [project.summary];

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
