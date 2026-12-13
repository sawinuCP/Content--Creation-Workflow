#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const vitest = path.join(repo, "node_modules", "vitest", "vitest.mjs");
const testFile = path.join(repo, "packages", "media-production-tool", "src", "remotion.spike.test.ts");

const result = spawnSync(
  process.execPath,
  [vitest, "run", testFile, "--reporter=verbose"],
  {
    cwd: repo,
    stdio: "inherit",
    env: {
      ...process.env,
      RUN_REMOTION_SPIKE: "1",
      REMOTION_IMAGE: process.env.REMOTION_IMAGE ?? "content-workflow/remotion-renderer:4.0.548",
    },
  },
);

if (result.status !== 0) {
  console.error("Remotion spike failed. Is Docker running and the image built?");
  process.exit(result.status ?? 1);
}
