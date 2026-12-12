import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeInitialProject, writeJsonAtomic } from "@content-workflow/local-storage";
import { loadProject, recordArtifact } from "@content-workflow/workflow-engine";
import { PathSafetyError } from "@content-workflow/local-storage";
import { assertCoverage, scenesFromWords } from "./scenes.js";
import { compileManifest } from "./compiler.js";
import { MIN_PNG, importAsset, loadLedger } from "./ledger.js";
import { attachFallbacksAndMarkAssetsReady, generateStoryboard, lockScene } from "./pipeline.js";
import { getTemplate } from "./templates.js";

async function captionsProject() {
  const root = await mkdtemp(path.join(os.tmpdir(), "cw-sb-"));
  const created = await writeInitialProject({ root, projectId: "sb", title: "SB", factual: false });
  const words = [
    { text: "Hello.", startMs: 0, endMs: 400 },
    { text: "World", startMs: 400, endMs: 800 },
    { text: "continues", startMs: 800, endMs: 1200 },
    { text: "here.", startMs: 1200, endMs: 1600 },
  ];
  const captions = { schemaVersion: "1.0", alignmentEngine: "t", alignmentVersion: "1", durationMs: 1600, words, pages: [] };
  const narration = {
    schemaVersion: "1.0",
    audioPath: "narration/narration.wav",
    sampleRate: 24000,
    durationMs: 1600,
    chunks: [],
    modelId: "placeholder-sine",
    modelVersion: "0.1.0",
    voice: "af_heart",
    speed: 1,
    promotedAudition: false,
    voiceKind: "synthetic-catalog",
    silenceWarnings: [],
  };
  await mkdir(path.join(created.projectRoot, "captions"), { recursive: true });
  await mkdir(path.join(created.projectRoot, "narration"), { recursive: true });
  await writeFile(path.join(created.projectRoot, "narration", "narration.wav"), Buffer.from("RIFF"));
  const capJson = `${JSON.stringify(captions, null, 2)}\n`;
  const narJson = `${JSON.stringify(narration, null, 2)}\n`;
  await writeFile(path.join(created.projectRoot, "captions", "captions.json"), capJson);
  await writeFile(path.join(created.projectRoot, "narration", "narration.json"), narJson);
  const rec = await loadProject(created.projectRoot);
  rec.state = "CAPTIONS_READY";
  rec.currentArtifacts.captions = { kind: "captions", path: "captions/captions.json", sha256: "cap", version: 1 };
  rec.currentArtifacts.narration = { kind: "narration", path: "narration/narration.json", sha256: "nar", version: 1 };
  await writeJsonAtomic(path.join(created.projectRoot, "project.json"), rec);
  return created.projectRoot;
}

describe("scene timing", () => {
  it("covers 0..duration with a boundary at punctuation", async () => {
    const template = await getTemplate("bold-centered-safe");
    const scenes = scenesFromWords(
      [
        { text: "Hello.", startMs: 0, endMs: 400 },
        { text: "World", startMs: 400, endMs: 1600 },
      ],
      1600,
      template,
    );
    assertCoverage(scenes, 1600);
    expect(scenes.some((s) => s.endMs === 400 || s.startMs === 400)).toBe(true);
  });
});

describe("storyboard pipeline", () => {
  it("locks an asset across regenerate and compiles a deterministic manifest", async () => {
    const projectRoot = await captionsProject();
    await generateStoryboard(projectRoot, "bold-centered-safe");
    await attachFallbacksAndMarkAssetsReady(projectRoot, "CC0");
    const firstId = JSON.parse(await readFile(path.join(projectRoot, "storyboard", "storyboard.json"), "utf8")).scenes[0].id;
    await lockScene(projectRoot, firstId, true);
    const lockedAsset = JSON.parse(await readFile(path.join(projectRoot, "storyboard", "storyboard.json"), "utf8")).scenes[0].assetId;
    await generateStoryboard(projectRoot, "bold-centered-safe");
    const after = JSON.parse(await readFile(path.join(projectRoot, "storyboard", "storyboard.json"), "utf8"));
    const lockedScene = after.scenes.find((s: { id: string }) => s.id === firstId);
    expect(lockedScene.assetId).toBe(lockedAsset);
    expect(lockedScene.locked).toBe(true);
    await attachFallbacksAndMarkAssetsReady(projectRoot, "CC0");

    const { approveGate2AndCompile } = await import("./pipeline.js");
    const a = await approveGate2AndCompile(projectRoot);
    const rec = await loadProject(projectRoot);
    rec.state = "ASSETS_READY";
    await writeJsonAtomic(path.join(projectRoot, "project.json"), rec);
    rec.approvals = rec.approvals.filter((x) => x.kind !== "storyboard");
    await writeJsonAtomic(path.join(projectRoot, "project.json"), rec);
    const b = await approveGate2AndCompile(projectRoot);
    expect(a.manifestSha256).toBe(b.manifestSha256);
    const ready = await loadProject(projectRoot);
    expect(ready.state).toBe("PRODUCTION_MANIFEST_READY");
  });

  it("supports three visual templates", async () => {
    for (const id of ["bold-centered-safe", "type-forward", "documentary-cut"]) {
      const projectRoot = await captionsProject();
      const board = await generateStoryboard(projectRoot, id);
      expect(board.templateId).toBe(id);
      expect(board.scenes[0].motion).toBe((await getTemplate(id)).motion);
    }
  });

  it("rejects path traversal and missing licenses at compile time", async () => {
    const projectRoot = await captionsProject();
    await generateStoryboard(projectRoot, "type-forward");
    await expect(importAsset(projectRoot, { sourcePath: "x", filename: "../secret.png", license: "CC0", source: "me", bytes: MIN_PNG })).rejects.toBeInstanceOf(PathSafetyError);

    await attachFallbacksAndMarkAssetsReady(projectRoot, "CC0");
    const ledger = await loadLedger(projectRoot);
    ledger.assets[0].license = "";
    const board = JSON.parse(await readFile(path.join(projectRoot, "storyboard", "storyboard.json"), "utf8"));
    await expect(
      compileManifest(projectRoot, "sb", board, ledger, "narration/narration.wav", "captions/captions.json", {
        targetIntegratedLufs: -14,
        truePeakCeilingDb: -1,
      }),
    ).rejects.toThrow(/license/i);

    ledger.assets[0].license = "CC0";
    await unlink(path.join(projectRoot, ledger.assets[0].path));
    await expect(
      compileManifest(projectRoot, "sb", board, ledger, "narration/narration.wav", "captions/captions.json", {
        targetIntegratedLufs: -14,
        truePeakCeilingDb: -1,
      }),
    ).rejects.toThrow(/Missing local asset/i);

    await expect(
      importAsset(projectRoot, { sourcePath: "x", filename: "clip.mp4", license: "CC0", source: "me", bytes: Buffer.from("not-a-video") }),
    ).rejects.toThrow(/non-seekable|Unsupported/i);
  });

  it("marks storyboard stale after narration artifact change", async () => {
    const projectRoot = await captionsProject();
    await generateStoryboard(projectRoot, "documentary-cut");
    await recordArtifact(projectRoot, "narration", "narration/narration.json", 2, "{}\n");
    const rec = await loadProject(projectRoot);
    expect(rec.currentArtifacts.storyboard?.stale).toBe(true);
  });
});
