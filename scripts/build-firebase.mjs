import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apiDir = path.join(root, "src", "app", "api");
const hiddenApiDir = path.join(root, "src", "_api_server_only");

let movedApi = false;

try {
  if (fs.existsSync(apiDir)) {
    fs.renameSync(apiDir, hiddenApiDir);
    movedApi = true;
  }

  execSync("npx next build", {
    stdio: "inherit",
    env: {
      ...process.env,
      FIREBASE_STATIC_EXPORT: "true",
    },
  });
} finally {
  if (movedApi && fs.existsSync(hiddenApiDir)) {
    fs.renameSync(hiddenApiDir, apiDir);
  }
}
