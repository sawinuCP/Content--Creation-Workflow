import { mkdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const cli = path.join(repoRoot, "apps", "local-api", "src", "cli.ts");

describe("CLI acceptance", () => {
  const tmp = path.join(os.tmpdir(), `cw-cli-${process.pid}`);

  beforeAll(async () => {
    await mkdir(tmp, { recursive: true });
  });

  afterAll(async () => {
    await rm(tmp, { recursive: true, force: true });
  });

  it("create -> status -> validate stays BRIEF_DRAFT across a second status (restart)", () => {
    const env = { ...process.env, CONTENT_WORKFLOW_ROOT: tmp };
    const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
    const run = (args: string[]) =>
      spawnSync(process.execPath, [tsxCli, cli, ...args], {
        env,
        encoding: "utf8",
        cwd: repoRoot,
        windowsHide: true,
      });

    const create = run(["project", "create", "--id", "demo-short", "--title", "Demo"]);
    expect(create.stderr + create.stdout).not.toMatch(/Cannot find/);
    expect(create.status, create.stderr).toBe(0);
    expect(create.stdout).toMatch(/BRIEF_DRAFT/);

    const status1 = run(["project", "status", "--id", "demo-short"]);
    expect(status1.status, status1.stderr).toBe(0);
    expect(status1.stdout).toMatch(/BRIEF_DRAFT/);

    const status2 = run(["project", "status", "--id", "demo-short"]);
    expect(status2.status, status2.stderr).toBe(0);
    expect(status2.stdout).toMatch(/BRIEF_DRAFT/);

    const validate = run(["project", "validate", "--id", "demo-short"]);
    expect(validate.status, validate.stderr).toBe(0);
  });
});
