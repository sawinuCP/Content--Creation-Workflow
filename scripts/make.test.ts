import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("make CLI", () => {
  it("refuses an unconnected live idea request without an episode or dry fixture", () => {
    const tsx = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
    const r = spawnSync(process.execPath, [tsx, "scripts/make.ts"], { cwd: process.cwd(), encoding: "utf8" });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/--episode/);
    expect(r.stderr).toMatch(/--dry/);
  });
});
