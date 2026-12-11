export type ApplicationStatus =
  | "Saved"
  | "Applied"
  | "Assessment"
  | "Interview"
  | "Offer"
  | "Rejected";

export type ApplicationSource =
  | "LinkedIn"
  | "Naukri"
  | "Internshala"
  | "Company Site"
  | "Referral"
  | "Other";

export type ResumeTemplateId = "template_1" | "template_2";

export interface EducationItem {
  id: string;
  institution: string;
  degree: string;
  gradeLabel: string; // e.g., "CGPA" or "Percentage"
  gradeValue: string; // e.g., "7.73/10.0" or "88.6%"
  dateRange: string; // e.g., "Nov 2022 - Present"
  location?: string;
}

export interface ExperienceSubProject {
  id: string;
  title: string;
  techStack: string;
  dateRange: string;
  bullets: string[];
}

export interface ExperienceItem {
  id: string;
  organization: string;
  location: string;
  role: string;
  dateRange: string;
  subProjects: ExperienceSubProject[];
}

export interface LeadershipItem {
  id: string;
  role: string;
  organization: string;
  context: string;
  dateRange: string;
  bullets: string[];
}

export interface SkillGroup {
  id: string;
  category: string;
  items: string[];
}

export interface AchievementItem {
  id: string;
  label: string;
  description: string;
  year: string;
}

export interface CertificationItem {
  id: string;
  name: string;
  issuer: string;
  date: string;
  url?: string;
}

export interface Profile {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  github: string;
  portfolio: string;
  education: EducationItem[];
  experience: ExperienceItem[];
  leadership: LeadershipItem[];
  skills: SkillGroup[];
  coursework: string[];
  achievements: AchievementItem[];
  certifications: CertificationItem[];
  preferredTemplate: ResumeTemplateId;
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface ProjectLink {
  label: string;
  url: string;
}

export interface ProjectBullets {
  technical: string[];
  impact: string[];
  short: string[];
}

export interface Project {
  id: string;
  order: number;
  title: string;
  category: string;
  summary: string;
  problem: string;
  myRole: string;
  tools: string[];
  duration: string;
  results: string;
  links: ProjectLink[];
  bullets: ProjectBullets;
  createdAt: string;
  updatedAt: string;
}

export interface StatusEvent {
  status: ApplicationStatus;
  changedAt: string;
  note?: string;
}

export interface Application {
  id: string;
  company: string;
  role: string;
  jdText: string;
  jdUrl: string;
  location: string;
  source: ApplicationSource;
  status: ApplicationStatus;
  dateSaved: string;
  dateApplied: string | null;
  followUpDate: string | null;
  selectedProjectIds: string[];
  resumeVersionId: string | null;
  contactPerson: string;
  notes: string;
  stipendOrSalary: string;
  statusHistory: StatusEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRanking {
  projectId: string;
  score: number;
  reason: string;
}

export interface JdAnalysis {
  id: string;
  applicationId: string;
  extractedRole: string;
  company: string;
  location: string;
  seniority: string;
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  keywords: string[];
  matchScore: number;
  matchExplanation: string;
  skillGaps: string[];
  redFlags: string[];
  projectRankings: ProjectRanking[];
  createdAt: string;
}

export type BulletEmphasis = "auto" | "technical" | "impact" | "short";

export type ResumeSectionKey =
  | "education"
  | "coursework"
  | "experience"
  | "projects"
  | "leadership"
  | "achievements"
  | "skills";

export interface TailoredResumeContent {
  templateId: ResumeTemplateId;
  sectionOrder?: ResumeSectionKey[];
  bulletStyle?: BulletEmphasis;
  header: {
    name: string;
    email: string;
    phone: string;
    linkedin: string;
    github: string;
    portfolio?: string;
    location?: string;
  };
  education: EducationItem[];
  experience: ExperienceItem[];
  projects: Array<{
    projectId: string;
    title: string;
    category: string;
    toolsLine: string;
    duration: string;
    linkUrl?: string;
    bullets: string[];
  }>;
  leadership: LeadershipItem[];
  skills: SkillGroup[];
  relevantCoursework: string[];
  achievements: AchievementItem[];
  certifications: CertificationItem[];
  fitMeta: {
    fontScale: number;
    spacingScale: number;
    droppedBullets: string[];
  };
}

export interface ResumeVersion {
  id: string;
  applicationId: string;
  generatedContent: TailoredResumeContent;
  pdfFileName: string;
  pdfFilePath: string;
  coverNoteEmail?: string;
  coverNoteLinkedIn?: string;
  createdAt: string;
}

export interface SampleJD {
  id: string;
  company: string;
  role: string;
  source: ApplicationSource;
  location: string;
  jdUrl: string;
  jdText: string;
}

export interface AppDatabase {
  profile: Profile;
  projects: Project[];
  applications: Application[];
  jdAnalyses: JdAnalysis[];
  resumeVersions: ResumeVersion[];
  sampleJds: SampleJD[];
}
