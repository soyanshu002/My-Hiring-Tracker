import type { JdAnalysisOutput } from "@/lib/schemas";
import type { Application, Profile, Project } from "@/types/models";

const COMMON_SKILLS = [
  "Python",
  "SQL",
  "MySQL",
  "PostgreSQL",
  "C++",
  "Pandas",
  "NumPy",
  "Scikit-learn",
  "Time-Series Analysis",
  "Time Series",
  "ARIMA",
  "LSTM",
  "Random Forest",
  "OpenCV",
  "Computer Vision",
  "NLP",
  "TF-IDF",
  "LangChain",
  "Streamlit",
  "PowerBI",
  "Tableau",
  "Excel",
  "Machine Learning",
  "Statistical Modeling",
  "Statistics",
  "Data Visualization",
  "ETL",
  "Web Scraping",
  "Feature Engineering",
  "A/B Testing",
  "BigQuery",
  "Snowflake",
  "dbt",
  "PyTorch",
  "TensorFlow",
  "Docker",
  "AWS",
  "GCP",
  "React",
  "TypeScript",
];

function normalizeText(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function findDuplicateApplication(
  applications: Application[],
  company: string,
  role: string,
  excludeId?: string
): Application | undefined {
  const cNorm = normalizeText(company);
  const rNorm = normalizeText(role);
  if (!cNorm || !rNorm) return undefined;

  return applications.find((app) => {
    if (excludeId && app.id === excludeId) return false;
    const appC = normalizeText(app.company);
    const appR = normalizeText(app.role);
    const companyMatch = appC === cNorm || appC.includes(cNorm) || cNorm.includes(appC);
    const roleMatch = appR === rNorm || appR.includes(rNorm) || rNorm.includes(appR);
    return companyMatch && roleMatch;
  });
}

export function computeDefaultFollowUpDate(appliedIsoDate: string): string {
  const date = new Date(appliedIsoDate);
  date.setDate(date.getDate() + 7);
  return date.toISOString().slice(0, 10);
}

export function normalizeProjectRankings(
  analysis: JdAnalysisOutput,
  projects: Project[]
): JdAnalysisOutput {
  const byId = new Map(analysis.projectRankings.map((r) => [r.projectId, r]));
  const complete = projects.map((project) => {
    const existing = byId.get(project.id);
    if (existing) return existing;
    return {
      projectId: project.id,
      score: 25,
      reason: "Lower overlap with the core JD requirements compared to top matches.",
    };
  });
  complete.sort((a, b) => b.score - a.score);
  return {
    ...analysis,
    projectRankings: complete,
  };
}

/**
 * Deterministic JD analyzer fallback used only when GEMINI_API_KEY is not set
 * and the user explicitly tests in Local Demo Mode.
 */
export function fallbackAnalyzeJd(
  jdText: string,
  projects: Project[],
  profile: Profile
): JdAnalysisOutput {
  const lower = jdText.toLowerCase();

  // Extract role & company heuristics
  const roleLine =
    jdText.match(/(?:role|position|title)\s*[:\-]\s*([^\n]+)/i)?.[1]?.trim() ??
    jdText.match(/looking for (?:a|an)\s+([A-Za-z0-9\s/&+-]{4,55}?)(?:\s+to\b|\s+in\b|[.,\n])/i)?.[1]?.trim() ??
    jdText.split(/\r?\n/)[0]?.slice(0, 60).trim() ??
    "Data / Engineering Intern";

  const companyMatch =
    jdText.match(/(?:at|join|company)\s*[:\-]?\s*([A-Z][A-Za-z0-9&.'-]{1,30})/)?.[1]?.trim() ??
    "Target Company";

  const locationMatch =
    jdText.match(/(Bengaluru|Bangalore|Hyderabad|Mumbai|Pune|Delhi|NCR|Remote|Hybrid)/i)?.[1] ??
    "Not specified";

  const detectedSkills = COMMON_SKILLS.filter((skill) =>
    lower.includes(skill.toLowerCase())
  );

  const niceSectionIdx = lower.search(/nice to have|good to have|bonus|preferred/);
  const mustHaveSkills: string[] = [];
  const niceToHaveSkills: string[] = [];

  for (const skill of detectedSkills) {
    const idx = lower.indexOf(skill.toLowerCase());
    if (niceSectionIdx >= 0 && idx > niceSectionIdx) {
      niceToHaveSkills.push(skill);
    } else {
      mustHaveSkills.push(skill);
    }
  }

  if (mustHaveSkills.length === 0 && detectedSkills.length > 0) {
    mustHaveSkills.push(...detectedSkills.slice(0, 6));
  }

  const supportedBag = [
    ...profile.skills.flatMap((g) => g.items),
    ...profile.coursework,
    ...projects.flatMap((p) => [
      ...p.tools,
      p.title,
      p.summary,
      p.problem,
      p.results,
      ...p.bullets.technical,
      ...p.bullets.impact,
    ]),
  ]
    .join(" ")
    .toLowerCase();

  const skillGaps = mustHaveSkills.filter((skill) => {
    const token = skill.toLowerCase().replace("time-series", "time series");
    return !supportedBag.includes(token) && !supportedBag.includes(skill.toLowerCase());
  });

  const redFlags: string[] = [];
  if (/unpaid/i.test(jdText)) {
    redFlags.push("Mentions unpaid compensation.");
  }
  if (/(?:3|4|5)\+?\s*years?\s+of\s+experience/i.test(jdText) && /intern/i.test(jdText)) {
    redFlags.push("Requests multi-year experience for an internship role.");
  }
  if (/bond|security deposit/i.test(jdText)) {
    redFlags.push("Mentions employment bond or deposit.");
  }

  const projectRankings = projects
    .map((project) => {
      const projText = [
        project.title,
        project.summary,
        project.category,
        ...project.tools,
        ...project.bullets.technical,
        ...project.bullets.impact,
      ]
        .join(" ")
        .toLowerCase();

      const matched = detectedSkills.filter((s) =>
        projText.includes(s.toLowerCase())
      );
      const ratio =
        detectedSkills.length > 0
          ? matched.length / Math.min(detectedSkills.length, 6)
          : 0.4;
      const score = Math.min(96, Math.max(25, Math.round(35 + ratio * 60)));
      const reason =
        matched.length > 0
          ? `Matches ${matched.slice(0, 4).join(", ")} required by the JD.`
          : `General analytical alignment via ${project.tools.slice(0, 3).join(", ")}.`;

      return { projectId: project.id, score, reason };
    })
    .sort((a, b) => b.score - a.score);

  const coverageRatio =
    mustHaveSkills.length > 0
      ? (mustHaveSkills.length - skillGaps.length) / mustHaveSkills.length
      : 0.7;
  const matchScore = Math.min(
    95,
    Math.max(40, Math.round(coverageRatio * 75 + (projectRankings[0]?.score ?? 60) * 0.2))
  );

  return {
    extractedRole: roleLine,
    company: companyMatch,
    location: locationMatch,
    seniority: /intern/i.test(jdText) ? "Internship" : "Entry-Level / Full-Time",
    mustHaveSkills,
    niceToHaveSkills,
    keywords: Array.from(new Set([...mustHaveSkills, ...niceToHaveSkills])).slice(0, 12),
    redFlags,
    matchScore,
    matchExplanation:
      skillGaps.length === 0
        ? "Strong alignment across your Project Bank and core technical skills."
        : `Good core fit; ${skillGaps.length} must-have skill(s) are not directly evidenced in your Project Bank (${skillGaps.join(", ")}).`,
    skillGaps,
    projectRankings,
  };
}

/**
 * Generates a structured ChatGPT prompt when existing projects have low match
 * scores or missing JD skills, formatted so ChatGPT's output can be pasted
 * straight into ApplyEasy's AI Project Import modal.
 */
export function buildChatGptProjectPrompt(params: {
  company: string;
  role: string;
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  keywords: string[];
  skillGaps: string[];
  existingProjectTitles: string[];
  templateId?: "template_1" | "template_2";
}): string {
  const company = params.company || "Target Company";
  const role = params.role || "Target Role";
  const mustHave =
    params.mustHaveSkills.slice(0, 10).join(", ") || "core role skills";
  const gaps =
    params.skillGaps.length > 0
      ? params.skillGaps.join(", ")
      : params.mustHaveSkills.slice(0, 5).join(", ");
  const keywords =
    Array.from(
      new Set([...params.niceToHaveSkills, ...params.keywords])
    )
      .slice(0, 10)
      .join(", ") || mustHave;
  const existing =
    params.existingProjectTitles.length > 0
      ? params.existingProjectTitles.join(", ")
      : "None";
  const pageStyle =
    params.templateId === "template_2"
      ? "US Letter 1-page Jake's Academic style (compact single-line header + 3 concise bullets per project)"
      : "A4 1-page clean technical resume style (compact project heading + tools line + 3 crisp bullets per project)";

  return `Act as a senior technical resume coach. I am applying for the "${role}" role at "${company}", and my current project match score is low for some required skills.

TARGET JOB REQUIREMENTS:
- Must-Have Skills: ${mustHave}
- Missing / Skill-Gap Focus: ${gaps}
- Keywords & Nice-to-Have: ${keywords}
- Projects I already have (DO NOT repeat these): ${existing}

TASK:
Design 2 realistic, portfolio-grade project ideas I can actually build and showcase to cover the skill gaps above, written in ${pageStyle}.

STRICT RESUME WRITING & WORD-COUNT RULES:
1. Project Title: 3-6 words, sharp and technical.
2. One-Line Summary: 12-18 words explaining what was built and why.
3. Bullets (3 bullets per version):
   - Technical Bullets: 18-26 words each. Start with a strong past-tense action verb (Architected, Engineered, Implemented, Optimized, Automated, Deployed). Include system architecture, stack, and measurable metrics.
   - Impact Bullets: 18-26 words each. Use X-Y-Z impact framing with concrete quantifiers (latency ms, throughput RPS, % improvement, dataset size, accuracy/F1, cost/time saved). Mark any target benchmarks clearly as "[verify after building]" so I replace them with my real measured numbers.
   - Short Bullets: 12-16 words each (1-line compact bullets for tight 1-page fit).
4. Embed the exact JD tools/keywords naturally in Tools and bullets.

OUTPUT FORMAT (CRITICAL):
Return EACH project inside its own plain-text block using these exact labels so I can copy-paste one project directly into my app's "AI Project Import" tool in one go (no markdown tables):

Project Title: <3-6 words>
Category: <e.g., Backend Systems / Applied ML / Full-Stack>
Summary: <12-18 word overview>
Problem: <1 concise sentence on the real-world problem>
My Role: <End-to-end Builder / ML Engineer / Backend Developer>
Tools: <Comma-separated tools matching the JD>
Duration: <e.g., 3 weeks>
Results: <1-line headline metric summary>
Links: https://github.com/username/project-slug
Technical Bullets:
- <18-26 words, action verb + architecture + quantifier>
- <18-26 words, action verb + pipeline/API/DB detail + quantifier>
- <18-26 words, action verb + testing/deployment + quantifier>
Impact Bullets:
- <18-26 words, action verb + quantified outcome>
- <18-26 words, action verb + quantified reliability/speed gain>
- <18-26 words, action verb + quantified user/business metric>
Short Bullets:
- <12-16 words, compact 1-line summary bullet>
- <12-16 words, compact 1-line metric bullet>`;
}
