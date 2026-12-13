import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeInitialProject, writeJsonAtomic } from "@content-workflow/local-storage";
import { loadProject } from "@content-workflow/workflow-engine";
import { containsSecret, redactSecrets } from "./redact.js";
import { buildComplianceFlags, renderComplianceMarkdown } from "./compliance.js";
import { archiveProject, checksumTree, preflightDisk, restoreProject, softDeleteProject } from "./archive.js";
import { deliverProject, writeCompliancePackage } from "./packager.js";
import { REQUIRED_OUTPUT } from "./inventory.js";
import { sampleVisionQc } from "./vision.js";
import { appendUsage } from "@content-workflow/usage-ledger";

async function projectWithLedger() {
  const root = await mkdtemp(path.join(os.tmpdir(), "cw-del-"));
  const created = await writeInitialProject({ root, projectId: "pack", title: "Pack", factual: false });
  await mkdir(path.join(created.projectRoot, "assets"), { recursive: true });
  await mkdir(path.join(created.projectRoot, "narration"), { recursive: true });
  await mkdir(path.join(created.projectRoot, "output"), { recursive: true });
  return { root, ...created };
}

describe("compliance flags", () => {
  it("flags generated media, missing license, cloned voice without consent, and CC-BY attribution", async () => {
    const { projectRoot } = await projectWithLedger();
    await writeJsonAtomic(path.join(projectRoot, "assets", "asset-ledger.json"), {
      schemaVersion: "1.0",
      assets: [
        { id: "a1", kind: "generated", path: "assets/source/a.png", sha256: "x", source: "fallback", license: "", retrievedAt: "t" },
        { id: "a2", kind: "image", path: "assets/source/b.png", sha256: "y", source: "web", license: "CC-BY-4.0", retrievedAt: "t" },
      ],
    });
    await writeJsonAtomic(path.join(projectRoot, "narration", "narration.json"), {
      schemaVersion: "1.0",
      audioPath: "narration/narration.wav",
      sampleRate: 24000,
      durationMs: 1000,
      chunks: [],
      modelId: "x",
      modelVersion: "1",
      voice: "clone",
      speed: 1,
      promotedAudition: false,
      voiceKind: "cloned",
      silenceWarnings: [],
    });
    const rec = await loadProject(projectRoot);
    const flags = await buildComplianceFlags(projectRoot, rec);
    const byId = Object.fromEntries(flags.map((f) => [f.id, f]));
    expect(byId["generated-realistic-media"].ok).toBe(false);
    expect(byId["missing-license"].ok).toBe(false);
    expect(byId["cloned-voice-consent"].ok).toBe(false);
    expect(byId["attribution-required"].ok).toBe(false);
    const md = renderComplianceMarkdown("pack", flags);
    expect(md).toContain("generated-realistic-media");
    expect(containsSecret(md)).toBe(false);
  });
});

describe("redaction", () => {
  it("strips API keys from logs and packages", () => {
    const dirty = "ANTHROPIC_API_KEY=sk-ant-secretvalue Bearer sk-ant-secretvalue hello";
    const clean = redactSecrets(dirty);
    expect(containsSecret(clean)).toBe(false);
    expect(clean).not.toContain("secretvalue");
  });
});

describe("archive restore deliver", () => {
  it("archives, restores checksums, and delivers only after QC_PASSED with a complete package", async () => {
    const { root, projectRoot, record } = await projectWithLedger();
    await writeFile(path.join(projectRoot, "secret-note.txt"), "plain");
    const archived = await archiveProject({ contentRoot: root, projectId: record.projectId, projectRoot });
    const live = await checksumTree(projectRoot);
    expect(archived.checksums["secret-note.txt"]).toBe(live["secret-note.txt"]);

    await softDeleteProject({ contentRoot: root, projectId: record.projectId, projectRoot });
    const restored = await restoreProject({
      contentRoot: root,
      archiveDir: archived.archiveDir,
      projectId: record.projectId,
    });
    const again = await checksumTree(restored);
    expect(again["secret-note.txt"]).toBe(archived.checksums["secret-note.txt"]);

    for (const rel of REQUIRED_OUTPUT) {
      await mkdir(path.dirname(path.join(restored, rel)), { recursive: true });
      await writeFile(path.join(restored, rel), rel === "output/final.mp4" ? Buffer.alloc(4096) : `${rel}\n`);
    }
    const rec = await loadProject(restored);
    rec.state = "QC_PASSED";
    await writeJsonAtomic(path.join(restored, "project.json"), rec);
    await writeJsonAtomic(path.join(restored, "assets", "asset-ledger.json"), {
      schemaVersion: "1.0",
      assets: [{ id: "a1", kind: "image", path: "assets/source/a.png", sha256: "x", source: "me", license: "CC0", retrievedAt: "t" }],
    });
    await writeJsonAtomic(path.join(restored, "narration", "narration.json"), {
      schemaVersion: "1.0",
      voiceKind: "synthetic-catalog",
      voice: "af_heart",
      audioPath: "narration/n.wav",
      sampleRate: 24000,
      durationMs: 1,
      chunks: [],
      modelId: "p",
      modelVersion: "1",
      speed: 1,
      promotedAudition: false,
      silenceWarnings: [],
    });
    const delivered = await deliverProject(restored);
    expect(delivered.state).toBe("DELIVERED");
    const pack = await readFile(path.join(restored, "output", "compliance-checklist.md"), "utf8");
    expect(pack).toContain("platform-ai-disclosure");
    expect(containsSecret(pack)).toBe(false);
  });

  it("soaks ten lightweight projects through archive without leftover temp", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-soak-"));
    for (let i = 0; i < 10; i++) {
      const created = await writeInitialProject({ root, projectId: `soak-${i}`, title: `Soak ${i}`, factual: false });
      await archiveProject({ contentRoot: root, projectId: created.record.projectId, projectRoot: created.projectRoot });
    }
    const { readdir } = await import("node:fs/promises");
    await expect(readdir(path.join(root, "projects"))).resolves.toHaveLength(10);
  });

  it("blocks render-style disk preflight", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "cw-disk-"));
    await expect(preflightDisk(dir, Number.MAX_SAFE_INTEGER)).rejects.toThrow(/disk/i);
  });
});

describe("vision QC", () => {
  it("samples frames without auto-reject when flagged and budget remains", async () => {
    const { projectRoot } = await projectWithLedger();
    const off = await sampleVisionQc({ projectRoot, enabled: false, budgetUsd: 1 });
    expect(off.sampled).toBe(0);
    const on = await sampleVisionQc({ projectRoot, enabled: true, budgetUsd: 1, frameCount: 3 });
    expect(on.sampled).toBe(3);
    expect(on.autoRejected).toBe(false);
    await appendUsage(projectRoot, {
      at: new Date().toISOString(),
      stage: "qc",
      model: "claude-haiku-5-5",
      inputTokens: 1,
      outputTokens: 1,
      estimatedCostUsd: 0.99,
    });
    const skipped = await sampleVisionQc({ projectRoot, enabled: true, budgetUsd: 1 });
    expect(skipped.skippedReason).toBe("budget");
    expect(skipped.autoRejected).toBe(false);
  });
});
