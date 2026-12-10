import type { ResumeParseOutput } from "@/lib/schemas";
import type { Profile, Project, ResumeTemplateId } from "@/types/models";

export const RESUME_PARSE_SYSTEM_INSTRUCTION = `You extract and merge a student/job-seeker's 1 to 3 uploaded resumes into a single unified Profile and Project Bank.
STRICT FACTUALITY RULES:
- Use ONLY facts, numbers, tools, degrees, employers, certifications, links, and dates present in the uploaded resumes.
- NEVER invent metrics, dates, skills, or companies.
- Deduplicate overlapping projects/experience/skills across the uploaded resumes, keeping the richest factual version of each.
- For every extracted project, generate 3 bullet variants in "bullets" grounded strictly in that project's facts:
  - "technical": detailed implementation & architecture bullets
  - "impact": outcome & metrics-focused bullets
  - "short": concise 1-line bullets for tight one-page layouts

Return STRICT JSON matching this structure:
{
  "name": string,
  "email": string,
  "phone": string,
  "location": string,
  "linkedin": string,
  "github": string,
  "portfolio": string,
  "education": [{ "institution": string, "degree": string, "gradeLabel": string, "gradeValue": string, "dateRange": string, "location": string }],
  "experience": [{ "organization": string, "location": string, "role": string, "dateRange": string, "bullets": string[], "subProjects": [{ "title": string, "techStack": string, "dateRange": string, "bullets": string[] }] }],
  "leadership": [{ "role": string, "organization": string, "context": string, "dateRange": string, "bullets": string[] }],
  "skills": [{ "category": string, "items": string[] }],
  "coursework": string[],
  "achievements": [{ "label": string, "description": string, "year": string }],
  "certifications": [{ "name": string, "issuer": string, "date": string, "url": string }],
  "projects": [{ "title": string, "category": string, "summary": string, "problem": string, "myRole": string, "tools": string[], "duration": string, "results": string, "links": [{ "label": string, "url": string }], "bullets": { "technical": string[], "impact": string[], "short": string[] } }]
}`;

export function buildProfileAndProjectsFromParsed(
  parsed: ResumeParseOutput,
  fallbackEmail: string,
  fallbackName: string,
  preferredTemplate: ResumeTemplateId = "template_1"
): { profile: Profile; projects: Project[] } {
  const now = new Date().toISOString();
  const emailCandidate = parsed.email?.trim() || "";
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailCandidate)
    ? emailCandidate
    : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fallbackEmail?.trim() || "")
      ? fallbackEmail.trim()
      : "student@example.com";

  const profile: Profile = {
    id: "main",
    name: parsed.name?.trim() || fallbackName || "Student",
    email: validEmail,
    phone: parsed.phone?.trim() || "",
    location: parsed.location?.trim() || "",
    linkedin: parsed.linkedin?.trim() || "",
    github: parsed.github?.trim() || "",
    portfolio: parsed.portfolio?.trim() || "",
    education: parsed.education.map((e, idx) => ({
      id: `edu-${Date.now()}-${idx}`,
      institution: e.institution,
      degree: e.degree,
      gradeLabel: e.gradeLabel || "CGPA",
      gradeValue: e.gradeValue || "",
      dateRange: e.dateRange || "",
      location: e.location || "",
    })),
    experience: parsed.experience.map((exp, idx) => {
      const flatBullets = (exp.bullets ?? []).filter((b) => b.trim().length > 0);
      const subProjects =
        exp.subProjects.length > 0
          ? exp.subProjects.map((sub, sIdx) => ({
              id: `sub-${Date.now()}-${idx}-${sIdx}`,
              title: sub.title,
              techStack: sub.techStack || "",
              dateRange: sub.dateRange || "",
              bullets: sub.bullets,
            }))
          : flatBullets.length > 0
            ? [
                {
                  id: `sub-${Date.now()}-${idx}-0`,
                  title: exp.role || "Key Contributions",
                  techStack: "",
                  dateRange: exp.dateRange || "",
                  bullets: flatBullets,
                },
              ]
            : [];
      return {
        id: `exp-${Date.now()}-${idx}`,
        organization: exp.organization,
        location: exp.location || "",
        role: exp.role,
        dateRange: exp.dateRange || "",
        subProjects,
      };
    }),
    leadership: parsed.leadership.map((l, idx) => ({
      id: `lead-${Date.now()}-${idx}`,
      role: l.role,
      organization: l.organization,
      context: l.context || "",
      dateRange: l.dateRange || "",
      bullets: l.bullets,
    })),
    skills: parsed.skills.map((s, idx) => ({
      id: `sk-${Date.now()}-${idx}`,
      category: s.category,
      items: Array.from(new Set(s.items.filter(Boolean))),
    })),
    coursework: Array.from(new Set(parsed.coursework.filter(Boolean))),
    achievements: parsed.achievements.map((a, idx) => ({
      id: `ach-${Date.now()}-${idx}`,
      label: a.label,
      description: a.description || "",
      year: a.year || "",
    })),
    certifications: parsed.certifications.map((c, idx) => ({
      id: `cert-${Date.now()}-${idx}`,
      name: c.name,
      issuer: c.issuer || "",
      date: c.date || "",
      url: c.url || "",
    })),
    preferredTemplate,
    onboardingCompleted: true,
    updatedAt: now,
  };

  const projects: Project[] = parsed.projects.map((p, idx) => {
    const fallbackBullet = p.summary || p.title;
    return {
      id: `proj-${Date.now()}-${idx}`,
      order: idx,
      title: p.title,
      category: p.category || "Applied Project",
      summary: p.summary || p.title,
      problem: p.problem || "",
      myRole: p.myRole || "",
      tools: Array.from(new Set(p.tools.filter(Boolean))),
      duration: p.duration || "",
      results: p.results || "",
      links: p.links ?? [],
      bullets: {
        technical:
          p.bullets.technical.length > 0
            ? p.bullets.technical
            : [fallbackBullet],
        impact:
          p.bullets.impact.length > 0 ? p.bullets.impact : [fallbackBullet],
        short: p.bullets.short.length > 0 ? p.bullets.short : [fallbackBullet],
      },
      createdAt: now,
      updatedAt: now,
    };
  });

  return { profile, projects };
}

const KNOWN_SKILLS = [
  "Python",
  "SQL",
  "MySQL",
  "PostgreSQL",
  "C++",
  "Java",
  "JavaScript",
  "TypeScript",
  "React",
  "Next.js",
  "FastAPI",
  "Pandas",
  "NumPy",
  "Scikit-learn",
  "TensorFlow",
  "PyTorch",
  "OpenCV",
  "LangChain",
  "Docker",
  "Git",
  "MongoDB",
  "Firebase",
  "Firestore",
  "Supabase",
  "PowerBI",
  "Tableau",
];

/**
 * Deterministic fallback parser used only when GEMINI_API_KEY is missing
 * and the user tests multi-resume import in Local Demo mode.
 */
export function fallbackParseResumes(
  combinedText: string,
  fallbackName: string,
  fallbackEmail: string
): ResumeParseOutput {
  const email =
    combinedText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ??
    fallbackEmail;
  const phone =
    combinedText.match(/(?:\+?\d[\d\s()-]{8,16}\d)/)?.[0]?.trim() ?? "";
  const linkedin =
    combinedText.match(/https?:\/\/(?:www\.)?linkedin\.com\/in\/[^\s)}]+/i)?.[0] ??
    "";
  const github =
    combinedText.match(/https?:\/\/(?:www\.)?github\.com\/[^\s)}]+/i)?.[0] ?? "";

  const lines = combinedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 2 && !l.startsWith("%") && !l.startsWith("\\usepackage"));

  const nameGuess =
    lines.find((l) => /^[A-Z][a-z]+\s+[A-Z][a-z]+/.test(l) && l.length < 40) ??
    (fallbackName || "Student");

  const foundSkills = KNOWN_SKILLS.filter((s) =>
    new RegExp(`\\b${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
      combinedText
    )
  );

  const bulletLines = lines
    .filter((l) => l.length > 35 && l.length < 220)
    .slice(0, 6);

  return {
    name: nameGuess,
    email,
    phone,
    location: "",
    linkedin,
    github,
    portfolio: "",
    education: [
      {
        institution: "University / Institute (Review & Edit)",
        degree: "B.Tech / Undergraduate Degree",
        gradeLabel: "CGPA",
        gradeValue: "",
        dateRange: "",
        location: "",
      },
    ],
    experience: [],
    leadership: [],
    skills: [
      {
        category: "Technical Skills",
        items: foundSkills.length > 0 ? foundSkills : ["Python", "SQL"],
      },
    ],
    coursework: [],
    achievements: [],
    certifications: [],
    projects: [
      {
        title: "Extracted Resume Project (Review & Edit)",
        category: "Applied Project",
        summary:
          bulletLines[0] ?? "Project imported from your uploaded resume.",
        problem: "",
        myRole: "Developer",
        tools: foundSkills.slice(0, 5),
        duration: "",
        results: "",
        links: github ? [{ label: "GitHub", url: github }] : [],
        bullets: {
          technical:
            bulletLines.slice(0, 2).length > 0
              ? bulletLines.slice(0, 2)
              : ["Built software/analytics solution from uploaded resume."],
          impact:
            bulletLines.slice(0, 2).length > 0
              ? bulletLines.slice(0, 2)
              : ["Delivered measurable project outcomes."],
          short: [
            bulletLines[0]?.slice(0, 120) ??
              "Imported project from uploaded resume.",
          ],
        },
      },
    ],
  };
}

function normKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export interface ProfileMergeStats {
  addedSkills: number;
  skippedSkills: number;
  addedCoursework: number;
  addedEducation: number;
  addedExperience: number;
  addedLeadership: number;
  addedAchievements: number;
  addedCertifications: number;
  addedProjects: number;
  skippedDuplicateProjects: number;
}

/**
 * Additively merges extracted skills, projects, experiences, education,
 * coursework, achievements, and certifications into an existing Profile +
 * Project Bank while deduplicating against already-stored items.
 */
export function mergeProfileAndProjects(
  existingProfile: Profile,
  existingProjects: Project[],
  incomingProfile: Profile,
  incomingProjects: Project[]
): { profile: Profile; projects: Project[]; stats: ProfileMergeStats } {
  const stats: ProfileMergeStats = {
    addedSkills: 0,
    skippedSkills: 0,
    addedCoursework: 0,
    addedEducation: 0,
    addedExperience: 0,
    addedLeadership: 0,
    addedAchievements: 0,
    addedCertifications: 0,
    addedProjects: 0,
    skippedDuplicateProjects: 0,
  };

  // 1. Skills: deduplicate across all existing categories case-insensitively
  const allExistingSkills = new Set(
    existingProfile.skills.flatMap((g) => g.items.map((i) => normKey(i)))
  );
  const mergedSkills = existingProfile.skills.map((g) => ({
    ...g,
    items: [...g.items],
  }));

  for (const incGroup of incomingProfile.skills) {
    const newItems: string[] = [];
    for (const item of incGroup.items) {
      const k = normKey(item);
      if (!k) continue;
      if (allExistingSkills.has(k)) {
        stats.skippedSkills += 1;
      } else {
        allExistingSkills.add(k);
        newItems.push(item.trim());
        stats.addedSkills += 1;
      }
    }
    if (newItems.length === 0) continue;

    const existingCat = mergedSkills.find(
      (g) => normKey(g.category) === normKey(incGroup.category)
    );
    if (existingCat) {
      existingCat.items.push(...newItems);
    } else {
      mergedSkills.push({
        id: incGroup.id || `sk-${Date.now()}-${mergedSkills.length}`,
        category: incGroup.category,
        items: newItems,
      });
    }
  }

  // 2. Coursework
  const seenCourse = new Set(existingProfile.coursework.map(normKey));
  const mergedCoursework = [...existingProfile.coursework];
  for (const c of incomingProfile.coursework) {
    const k = normKey(c);
    if (k && !seenCourse.has(k)) {
      seenCourse.add(k);
      mergedCoursework.push(c.trim());
      stats.addedCoursework += 1;
    }
  }

  // 3. Education
  const seenEdu = new Set(
    existingProfile.education.map(
      (e) => `${normKey(e.institution)}|${normKey(e.degree)}`
    )
  );
  const mergedEducation = [...existingProfile.education];
  for (const edu of incomingProfile.education) {
    const k = `${normKey(edu.institution)}|${normKey(edu.degree)}`;
    if (normKey(edu.institution) && !seenEdu.has(k)) {
      seenEdu.add(k);
      mergedEducation.push(edu);
      stats.addedEducation += 1;
    }
  }

  // 4. Experience (merge sub-projects if org+role matches, else append)
  const mergedExperience = existingProfile.experience.map((exp) => ({
    ...exp,
    subProjects: exp.subProjects.map((sp) => ({
      ...sp,
      bullets: [...sp.bullets],
    })),
  }));
  for (const incExp of incomingProfile.experience) {
    const expKey = `${normKey(incExp.organization)}|${normKey(incExp.role)}`;
    const match = mergedExperience.find(
      (e) => `${normKey(e.organization)}|${normKey(e.role)}` === expKey
    );
    if (!match) {
      if (normKey(incExp.organization) || normKey(incExp.role)) {
        mergedExperience.push(incExp);
        stats.addedExperience += 1;
      }
    } else {
      const seenSub = new Set(match.subProjects.map((s) => normKey(s.title)));
      for (const sp of incExp.subProjects) {
        if (normKey(sp.title) && !seenSub.has(normKey(sp.title))) {
          seenSub.add(normKey(sp.title));
          match.subProjects.push(sp);
        }
      }
    }
  }

  // 5. Leadership
  const mergedLeadership = existingProfile.leadership.map((l) => ({
    ...l,
    bullets: [...l.bullets],
  }));
  const seenLead = new Set(
    mergedLeadership.map((l) => `${normKey(l.role)}|${normKey(l.organization)}`)
  );
  for (const l of incomingProfile.leadership) {
    const k = `${normKey(l.role)}|${normKey(l.organization)}`;
    if ((normKey(l.role) || normKey(l.organization)) && !seenLead.has(k)) {
      seenLead.add(k);
      mergedLeadership.push(l);
      stats.addedLeadership += 1;
    }
  }

  // 6. Achievements
  const seenAch = new Set(
    existingProfile.achievements.map(
      (a) => `${normKey(a.label)}|${normKey(a.description)}`
    )
  );
  const mergedAchievements = [...existingProfile.achievements];
  for (const a of incomingProfile.achievements) {
    const k = `${normKey(a.label)}|${normKey(a.description)}`;
    if (normKey(a.label) && !seenAch.has(k)) {
      seenAch.add(k);
      mergedAchievements.push(a);
      stats.addedAchievements += 1;
    }
  }

  // 7. Certifications
  const seenCert = new Set(
    existingProfile.certifications.map((c) => normKey(c.name))
  );
  const mergedCertifications = [...existingProfile.certifications];
  for (const c of incomingProfile.certifications) {
    const k = normKey(c.name);
    if (k && !seenCert.has(k)) {
      seenCert.add(k);
      mergedCertifications.push(c);
      stats.addedCertifications += 1;
    }
  }

  // 8. Projects: keep all existing intact, append non-duplicate incoming projects
  const seenProjects = new Set(existingProjects.map((p) => normKey(p.title)));
  const mergedProjects: Project[] = [...existingProjects];
  for (const p of incomingProjects) {
    const k = normKey(p.title);
    if (!k) continue;
    if (seenProjects.has(k)) {
      stats.skippedDuplicateProjects += 1;
    } else {
      seenProjects.add(k);
      mergedProjects.push({
        ...p,
        order: mergedProjects.length,
      });
      stats.addedProjects += 1;
    }
  }

  const mergedProfile: Profile = {
    ...existingProfile,
    name: existingProfile.name?.trim() || incomingProfile.name,
    email: existingProfile.email?.trim() || incomingProfile.email,
    phone: existingProfile.phone?.trim() || incomingProfile.phone,
    location: existingProfile.location?.trim() || incomingProfile.location,
    linkedin: existingProfile.linkedin?.trim() || incomingProfile.linkedin,
    github: existingProfile.github?.trim() || incomingProfile.github,
    portfolio: existingProfile.portfolio?.trim() || incomingProfile.portfolio,
    education: mergedEducation,
    experience: mergedExperience,
    leadership: mergedLeadership,
    skills: mergedSkills,
    coursework: mergedCoursework,
    achievements: mergedAchievements,
    certifications: mergedCertifications,
    onboardingCompleted: true,
    updatedAt: new Date().toISOString(),
  };

  return { profile: mergedProfile, projects: mergedProjects, stats };
}
