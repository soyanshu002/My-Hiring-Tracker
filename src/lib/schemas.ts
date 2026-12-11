import { z } from "zod";

export const ResumeTemplateIdSchema = z.enum(["template_1", "template_2"]);

export const EducationItemSchema = z.object({
  id: z.string().min(1),
  institution: z.string().min(1),
  degree: z.string().min(1),
  gradeLabel: z.string().default("CGPA"),
  gradeValue: z.string().default(""),
  dateRange: z.string().default(""),
  location: z.string().optional().default(""),
});

export const ExperienceSubProjectSchema = z.object({
  id: z.string().min(1),
  title: z.string().default(""),
  techStack: z.string().default(""),
  dateRange: z.string().default(""),
  bullets: z.array(z.string()).default([]),
});

export const ExperienceItemSchema = z.object({
  id: z.string().min(1),
  organization: z.string().min(1),
  location: z.string().default(""),
  role: z.string().min(1),
  dateRange: z.string().default(""),
  subProjects: z.array(ExperienceSubProjectSchema).default([]),
});

export const LeadershipItemSchema = z.object({
  id: z.string().min(1),
  role: z.string().min(1),
  organization: z.string().min(1),
  context: z.string().default(""),
  dateRange: z.string().default(""),
  bullets: z.array(z.string()).default([]),
});

export const SkillGroupSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  items: z.array(z.string()).default([]),
});

export const AchievementItemSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  description: z.string().default(""),
  year: z.string().default(""),
});

export const CertificationItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  issuer: z.string().default(""),
  date: z.string().default(""),
  url: z.string().optional().default(""),
});

export const ProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Valid email is required"),
  phone: z.string().default(""),
  location: z.string().default(""),
  linkedin: z.string().default(""),
  github: z.string().default(""),
  portfolio: z.string().default(""),
  education: z.array(EducationItemSchema).default([]),
  experience: z.array(ExperienceItemSchema).default([]),
  leadership: z.array(LeadershipItemSchema).default([]),
  skills: z.array(SkillGroupSchema).default([]),
  coursework: z.array(z.string()).default([]),
  achievements: z.array(AchievementItemSchema).default([]),
  certifications: z.array(CertificationItemSchema).default([]),
  preferredTemplate: ResumeTemplateIdSchema.default("template_1"),
  onboardingCompleted: z.boolean().default(true),
  updatedAt: z.string(),
});

export const ProjectLinkSchema = z.object({
  label: z.string().min(1),
  url: z.string().min(1),
});

export const ProjectBulletsSchema = z.object({
  technical: z.array(z.string()).default([]),
  impact: z.array(z.string()).default([]),
  short: z.array(z.string()).default([]),
});

export const ProjectSchema = z.object({
  id: z.string().min(1),
  order: z.number().int().nonnegative(),
  title: z.string().min(1, "Project title is required"),
  category: z.string().default(""),
  summary: z.string().min(1, "One-line summary is required"),
  problem: z.string().default(""),
  myRole: z.string().default(""),
  tools: z.array(z.string()).default([]),
  duration: z.string().default(""),
  results: z.string().default(""),
  links: z.array(ProjectLinkSchema).default([]),
  bullets: ProjectBulletsSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ProjectImportOutputSchema = z.object({
  title: z.string().min(1),
  category: z.string().default("Applied Project"),
  summary: z.string().min(1),
  problem: z.string().default(""),
  myRole: z.string().default(""),
  tools: z.array(z.string()).min(1),
  duration: z.string().default(""),
  results: z.string().default(""),
  links: z.array(ProjectLinkSchema).default([]),
  bullets: z.object({
    technical: z.array(z.string()).min(1),
    impact: z.array(z.string()).min(1),
    short: z.array(z.string()).min(1),
  }),
});

export type ProjectImportOutput = z.infer<typeof ProjectImportOutputSchema>;

export const ApplicationStatusSchema = z.enum([
  "Saved",
  "Applied",
  "Assessment",
  "Interview",
  "Offer",
  "Rejected",
]);

export const ApplicationSourceSchema = z.enum([
  "LinkedIn",
  "Naukri",
  "Internshala",
  "Company Site",
  "Referral",
  "Other",
]);

export const StatusEventSchema = z.object({
  status: ApplicationStatusSchema,
  changedAt: z.string(),
  note: z.string().optional(),
});

export const ApplicationSchema = z.object({
  id: z.string().min(1),
  company: z.string().min(1, "Company name is required"),
  role: z.string().min(1, "Role title is required"),
  jdText: z.string().default(""),
  jdUrl: z.string().default(""),
  location: z.string().default(""),
  source: ApplicationSourceSchema.default("LinkedIn"),
  status: ApplicationStatusSchema.default("Saved"),
  dateSaved: z.string(),
  dateApplied: z.string().nullable().default(null),
  followUpDate: z.string().nullable().default(null),
  selectedProjectIds: z.array(z.string()).default([]),
  resumeVersionId: z.string().nullable().default(null),
  contactPerson: z.string().default(""),
  notes: z.string().default(""),
  stipendOrSalary: z.string().default(""),
  statusHistory: z.array(StatusEventSchema).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const ProjectRankingSchema = z.object({
  projectId: z.string().min(1),
  score: z.number().min(0).max(100),
  reason: z.string().min(1),
});

export const JdAnalysisOutputSchema = z.object({
  extractedRole: z.string().min(1),
  company: z.string().default("Unknown Company"),
  location: z.string().default("Not specified"),
  seniority: z.string().default("Internship / Entry-Level"),
  mustHaveSkills: z.array(z.string()).default([]),
  niceToHaveSkills: z.array(z.string()).default([]),
  keywords: z.array(z.string()).default([]),
  redFlags: z.array(z.string()).default([]),
  matchScore: z.number().min(0).max(100),
  matchExplanation: z.string().min(1),
  skillGaps: z.array(z.string()).default([]),
  projectRankings: z.array(ProjectRankingSchema).default([]),
  extractedJdText: z.string().optional(),
});

export type JdAnalysisOutput = z.infer<typeof JdAnalysisOutputSchema>;

export const JdAnalysisSchema = JdAnalysisOutputSchema.omit({
  extractedJdText: true,
}).extend({
  id: z.string().min(1),
  applicationId: z.string().min(1),
  createdAt: z.string(),
});

export const TailoredResumeProjectSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().min(1),
  category: z.string().default(""),
  toolsLine: z.string().default(""),
  duration: z.string().default(""),
  linkUrl: z.string().optional().default(""),
  bullets: z.array(z.string()).default([]),
});

export const ResumeSectionKeySchema = z.enum([
  "education",
  "coursework",
  "experience",
  "projects",
  "leadership",
  "achievements",
  "skills",
]);

export const BulletEmphasisSchema = z.enum([
  "auto",
  "technical",
  "impact",
  "short",
]);

export const TailoredResumeContentSchema = z.object({
  templateId: ResumeTemplateIdSchema.default("template_1"),
  sectionOrder: z.array(ResumeSectionKeySchema).optional(),
  bulletStyle: BulletEmphasisSchema.optional(),
  header: z.object({
    name: z.string().min(1),
    email: z.string().min(1),
    phone: z.string().default(""),
    linkedin: z.string().default(""),
    github: z.string().default(""),
    portfolio: z.string().optional().default(""),
    location: z.string().optional().default(""),
  }),
  education: z.array(EducationItemSchema).default([]),
  experience: z.array(ExperienceItemSchema).default([]),
  projects: z.array(TailoredResumeProjectSchema).default([]),
  leadership: z.array(LeadershipItemSchema).default([]),
  skills: z.array(SkillGroupSchema).default([]),
  relevantCoursework: z.array(z.string()).default([]),
  achievements: z.array(AchievementItemSchema).default([]),
  certifications: z.array(CertificationItemSchema).default([]),
  fitMeta: z.object({
    fontScale: z.number().default(1),
    spacingScale: z.number().default(1),
    droppedBullets: z.array(z.string()).default([]),
  }),
});

export const AiResumeTailorOutputSchema = z.object({
  projects: z
    .array(
      z.object({
        projectId: z.string().min(1),
        bullets: z.array(z.string().min(1)).min(1),
      })
    )
    .default([]),
  coverNoteEmail: z.string().min(1),
  coverNoteLinkedIn: z.string().min(1),
});

export type AiResumeTailorOutput = z.infer<typeof AiResumeTailorOutputSchema>;

export const ResumeVersionSchema = z.object({
  id: z.string().min(1),
  applicationId: z.string().min(1),
  generatedContent: TailoredResumeContentSchema,
  pdfFileName: z.string().min(1),
  pdfFilePath: z.string().default(""),
  coverNoteEmail: z.string().optional().default(""),
  coverNoteLinkedIn: z.string().optional().default(""),
  createdAt: z.string(),
});

const safeStr = (fallback = "") =>
  z.preprocess((v) => (v == null ? fallback : String(v)), z.string());

const safeStrArr = z.preprocess(
  (v) =>
    Array.isArray(v)
      ? v.map((item) => (item == null ? "" : String(item))).filter(Boolean)
      : [],
  z.array(z.string())
);

const safeArr = <T extends z.ZodTypeAny>(itemSchema: T) =>
  z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(itemSchema));

export const ResumeParseOutputSchema = z.object({
  name: z.preprocess(
    (v) => (v == null || String(v).trim() === "" ? "Student" : String(v)),
    z.string()
  ),
  email: safeStr(""),
  phone: safeStr(""),
  location: safeStr(""),
  linkedin: safeStr(""),
  github: safeStr(""),
  portfolio: safeStr(""),
  education: safeArr(
    z.object({
      institution: safeStr("Institution"),
      degree: safeStr("Degree"),
      gradeLabel: safeStr("CGPA"),
      gradeValue: safeStr(""),
      dateRange: safeStr(""),
      location: safeStr(""),
    })
  ),
  experience: safeArr(
    z.object({
      organization: safeStr("Organization"),
      location: safeStr(""),
      role: safeStr("Role"),
      dateRange: safeStr(""),
      bullets: safeStrArr,
      subProjects: safeArr(
        z.object({
          title: safeStr("Project"),
          techStack: safeStr(""),
          dateRange: safeStr(""),
          bullets: safeStrArr,
        })
      ),
    })
  ),
  leadership: safeArr(
    z.object({
      role: safeStr("Member"),
      organization: safeStr("Organization"),
      context: safeStr(""),
      dateRange: safeStr(""),
      bullets: safeStrArr,
    })
  ),
  skills: safeArr(
    z.object({
      category: safeStr("Technical Skills"),
      items: safeStrArr,
    })
  ),
  coursework: safeStrArr,
  achievements: safeArr(
    z.object({
      label: safeStr("Achievement"),
      description: safeStr(""),
      year: safeStr(""),
    })
  ),
  certifications: safeArr(
    z.object({
      name: safeStr("Certification"),
      issuer: safeStr(""),
      date: safeStr(""),
      url: safeStr(""),
    })
  ),
  projects: safeArr(
    z.object({
      title: safeStr("Project"),
      category: safeStr("Applied Project"),
      summary: safeStr(""),
      problem: safeStr(""),
      myRole: safeStr(""),
      tools: safeStrArr,
      duration: safeStr(""),
      results: safeStr(""),
      links: safeArr(
        z.object({
          label: safeStr("Link"),
          url: safeStr(""),
        })
      ).transform((items) => items.filter((i) => i.url.trim().length > 0)),
      bullets: z.preprocess(
        (v) => (v && typeof v === "object" ? v : {}),
        z.object({
          technical: safeStrArr,
          impact: safeStrArr,
          short: safeStrArr,
        })
      ),
    })
  ),
});

export type ResumeParseOutput = z.infer<typeof ResumeParseOutputSchema>;


