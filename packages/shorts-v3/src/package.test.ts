import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { PublishPack, QCReport } from "@content-workflow/domain-schemas";
import { FIXTURE_WATERMARK } from "./guards.js";
import { PackageRefused, writePackage } from "./package.js";

let temp: string | undefined;
afterEach(async () => {
  if (temp) await rm(temp, { recursive: true, force: true });
  temp = undefined;
});

function publish(fixture: boolean): PublishPack {
  return {
    schemaVersion: "1.0",
    episodeId: "fixture-v3-test",
    title: "Test package",
    format: "decoder",
    fixture,
    doNotPublish: fixture,
    caption: "Caption",
    hashtags: ["#jobs"],
    disclosures: ["Written with AI assistance; verified by a human."],
    sources: [{ claimId: "c1", publisher: "Example Corp", title: "Filing" }],
    artifacts: {},
    createdAt: "2026-12-11T00:00:00.000Z",
  };
}

const qc: QCReport = { schemaVersion: "1.0", passed: true, findings: [] };

const ledger = {
  schemaVersion: "1.0" as const,
  assets: [
    {
      id: "a1",
      kind: "font" as const,
      path: "theme/fonts/Inter",
      sha256: "abc",
      source: "bundled",
      license: "SIL Open Font License 1.1",
      retrievedAt: "2026-12-11T00:00:00.000Z",
    },
  ],
};

async function project(): Promise<string> {
  temp = await mkdtemp(path.join(os.tmpdir(), "v3-package-"));
  await mkdir(path.join(temp, "output"), { recursive: true });
  for (const rel of ["final.mp4", "cover.png", "final.srt", "transcript.txt"]) {
    await writeFile(path.join(temp, "output", rel), "placeholder", "utf8");
  }
  return temp;
}

describe("v3 package writer", () => {
  it("refuses a fixture package without the explicit override", async () => {
    const root = await project();
    await expect(
      writePackage({ projectRoot: root, publish: publish(true), qc, manifest: {}, ledger, findings: [], fixture: true }),
    ).rejects.toBeInstanceOf(PackageRefused);
    await expect(readFile(path.join(root, "output", "publish-pack.json"), "utf8")).rejects.toThrow();
  });

  it("writes a complete fixture package with the watermark visible in JSON and markdown", async () => {
    const root = await project();
    const result = await writePackage({
      projectRoot: root,
      publish: publish(true),
      qc,
      manifest: { fixture: true },
      ledger,
      findings: [],
      fixture: true,
      allowFixture: true,
    });
    expect(result.allowed).toBe(true);
    expect(result.missing).toEqual([]);
    const pack = await readFile(path.join(root, "output", "publish-pack.json"), "utf8");
    expect(pack).toContain(FIXTURE_WATERMARK);
    expect(pack).toContain('"doNotPublish": true');
    expect(await readFile(path.join(root, "output", "compliance-checklist.md"), "utf8")).toContain(FIXTURE_WATERMARK);
    expect(await readFile(path.join(root, "output", "credits.md"), "utf8")).toContain(FIXTURE_WATERMARK);
  });

  it("writes a normal package without a fixture watermark", async () => {
    const root = await project();
    const result = await writePackage({
      projectRoot: root,
      publish: { ...publish(false), watermark: undefined },
      qc,
      manifest: {},
      ledger,
      findings: [],
      fixture: false,
    });
    expect(result.allowed).toBe(true);
    const pack = await readFile(path.join(root, "output", "publish-pack.json"), "utf8");
    expect(pack).not.toContain(FIXTURE_WATERMARK);
  });

  it("reports incomplete packages", async () => {
    const root = await project();
    await rm(path.join(root, "output", "final.mp4"));
    await expect(
      writePackage({ projectRoot: root, publish: publish(false), qc, manifest: {}, ledger, findings: [], fixture: false }),
    ).rejects.toThrow(/Package incomplete/);
  });
});
