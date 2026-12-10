import { resetLocalDatabase } from "@/lib/db/local-server";
import { ProfileSchema, ProjectSchema } from "@/lib/schemas";

async function main() {
  const db = await resetLocalDatabase();

  const profileCheck = ProfileSchema.safeParse(db.profile);
  if (!profileCheck.success) {
    console.error("Seed profile validation failed:", profileCheck.error.format());
    process.exit(1);
  }

  for (const project of db.projects) {
    const projectCheck = ProjectSchema.safeParse(project);
    if (!projectCheck.success) {
      console.error(
        `Seed project ${project.id} validation failed:`,
        projectCheck.error.format()
      );
      process.exit(1);
    }
  }

  console.log(
    `Seeded .local-data/db.json with profile (${db.profile.name}), ${db.projects.length} projects, and ${db.sampleJds.length} sample JDs.`
  );
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
