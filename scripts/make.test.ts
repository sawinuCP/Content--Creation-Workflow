import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("npm run make", () => {
  it("refuses to run without --dry and says why (the live stages need the API key)", () => {
    const tsx = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
    const r = spawnSync(process.execPath, [tsx, "scripts/make.ts"], { cwd: process.cwd(), encoding: "utf8" });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/--dry/);
    expect(r.stderr).toMatch(/API/);
  });
});
