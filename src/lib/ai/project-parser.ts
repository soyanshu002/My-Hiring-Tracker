import type { ProjectImportOutput } from "@/lib/schemas";

const KNOWN_TOOLS = [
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
  "Node.js",
  "FastAPI",
  "Pandas",
  "NumPy",
  "Scikit-learn",
  "PyTorch",
  "TensorFlow",
  "OpenCV",
  "LangChain",
  "Streamlit",
  "PowerBI",
  "Tableau",
  "Excel",
  "Docker",
  "Kubernetes",
  "Redis",
  "Kafka",
  "AWS",
  "GCP",
  "Firebase",
  "ARIMA",
  "LSTM",
  "Random Forest",
  "NLP",
  "TF-IDF",
];

function extractLabeledField(rawText: string, labels: string[]): string {
  for (const label of labels) {
    const regex = new RegExp(`^${label}\\s*:\\s*(.+)$`, "im");
    const m = rawText.match(regex);
    if (m?.[1]?.trim()) return m[1].trim();
  }
  return "";
}

function extractLabeledBullets(rawText: string, header: string): string[] {
  const regex = new RegExp(
    `${header}\\s*:\\s*\\n([\\s\\S]*?)(?=\\n[A-Z][A-Za-z ]+\\s*:|$)`,
    "i"
  );
  const m = rawText.match(regex);
  if (!m?.[1]) return [];
  return m[1]
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*\u2022\d.)\s]+/, "").trim())
    .filter((line) => line.length > 8);
}

/**
 * Deterministic fallback parser used when no AI key is configured or offline,
 * also supporting labeled ChatGPT project prompt blocks in one paste.
 */
export function fallbackParseRawProject(rawText: string): ProjectImportOutput {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const labeledTitle = extractLabeledField(rawText, [
    "Project Title",
    "Title",
  ]);
  const firstLine = lines[0] ?? "Untitled Project";
  const title =
    labeledTitle ||
    firstLine.replace(/^[-*#\d.)\s]+/, "").slice(0, 90) ||
    "Untitled Project";

  const labeledCategory = extractLabeledField(rawText, ["Category"]);
  const labeledSummary = extractLabeledField(rawText, ["Summary"]);
  const labeledProblem = extractLabeledField(rawText, ["Problem"]);
  const labeledRole = extractLabeledField(rawText, ["My Role", "Role"]);
  const labeledTools = extractLabeledField(rawText, [
    "Tools",
    "Tech Stack",
    "Technologies",
  ]);
  const labeledDuration = extractLabeledField(rawText, ["Duration"]);
  const labeledResults = extractLabeledField(rawText, ["Results", "Outcome"]);

  const parsedToolsFromLabel = labeledTools
    ? labeledTools
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
  const detectedTools = KNOWN_TOOLS.filter((tool) =>
    new RegExp(`\\b${tool.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(
      rawText
    )
  );
  const tools =
    parsedToolsFromLabel.length > 0
      ? parsedToolsFromLabel
      : detectedTools.length > 0
        ? detectedTools
        : ["Python", "SQL"];

  const urlMatch = rawText.match(/https?:\/\/[^\s)]+/gi) ?? [];
  const links = urlMatch.map((url, idx) => ({
    label: url.includes("github.com") ? "GitHub" : `Link ${idx + 1}`,
    url,
  }));

  const techBullets = extractLabeledBullets(rawText, "Technical Bullets");
  const impactBullets = extractLabeledBullets(rawText, "Impact Bullets");
  const shortBullets = extractLabeledBullets(rawText, "Short Bullets");

  const sentences = rawText
    .replace(/\r?\n+/g, ". ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 12);

  const bulletBase =
    sentences.slice(0, 3).length > 0
      ? sentences.slice(0, 3)
      : [rawText.trim().slice(0, 180)];

  const fallbackTech = bulletBase.map((b) => (b.endsWith(".") ? b : `${b}.`));

  return {
    title,
    category: labeledCategory || "Applied Project",
    summary: labeledSummary || (sentences[0] ?? title).slice(0, 140),
    problem:
      labeledProblem || sentences[1] || "Structured from pasted project notes.",
    myRole: labeledRole || "Developer / Researcher",
    tools,
    duration: labeledDuration || "",
    results:
      labeledResults ||
      sentences.find((s) =>
        /%|accuracy|reduced|improved|users|rows|k\+|m\+/i.test(s)
      ) ||
      "",
    links,
    bullets: {
      technical: techBullets.length > 0 ? techBullets : fallbackTech,
      impact:
        impactBullets.length > 0
          ? impactBullets
          : techBullets.length > 0
            ? techBullets
            : fallbackTech,
      short:
        shortBullets.length > 0
          ? shortBullets
          : (techBullets.length > 0 ? techBullets : bulletBase)
              .slice(0, 2)
              .map((b) => (b.length > 115 ? `${b.slice(0, 112)}...` : b)),
    },
  };
}
