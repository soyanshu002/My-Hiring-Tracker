import { promises as fs } from "fs";
import path from "path";
import { createEmptyDatabase, INITIAL_DATABASE } from "@/lib/seed-data";
import type { AppDatabase } from "@/types/models";

const LOCAL_DATA_DIR = path.join(process.cwd(), ".local-data");
const TENANTS_DIR = path.join(LOCAL_DATA_DIR, "tenants");
const LEGACY_DB_FILE = path.join(LOCAL_DATA_DIR, "db.json");

function sanitizeUid(uid: string): string {
  return uid.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "local-student";
}

function getTenantFile(uid: string): string {
  const safe = sanitizeUid(uid);
  if (safe === "local-student") return LEGACY_DB_FILE;
  return path.join(TENANTS_DIR, `${safe}.json`);
}

export async function readLocalDatabase(
  uid = "local-student",
  defaults?: { email?: string; displayName?: string }
): Promise<AppDatabase> {
  const filePath = getTenantFile(uid);
  try {
    const raw = await fs.readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    const fallback =
      sanitizeUid(uid) === "local-student"
        ? INITIAL_DATABASE
        : createEmptyDatabase(defaults?.email, defaults?.displayName);
    return {
      profile: parsed.profile ?? fallback.profile,
      projects: parsed.projects ?? fallback.projects,
      applications: parsed.applications ?? fallback.applications,
      jdAnalyses: parsed.jdAnalyses ?? fallback.jdAnalyses,
      resumeVersions: parsed.resumeVersions ?? fallback.resumeVersions,
      sampleJds: parsed.sampleJds ?? fallback.sampleJds,
    };
  } catch {
    const initial =
      sanitizeUid(uid) === "local-student"
        ? INITIAL_DATABASE
        : createEmptyDatabase(defaults?.email, defaults?.displayName);
    await writeLocalDatabase(initial, uid);
    return initial;
  }
}

export async function writeLocalDatabase(
  db: AppDatabase,
  uid = "local-student"
): Promise<void> {
  const filePath = getTenantFile(uid);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(db, null, 2), "utf-8");
}

export async function resetLocalDatabase(
  uid = "local-student",
  mode: "demo" | "empty" = "demo"
): Promise<AppDatabase> {
  const nextDb =
    mode === "empty" ? createEmptyDatabase() : INITIAL_DATABASE;
  await writeLocalDatabase(nextDb, uid);
  return nextDb;
}
