import { readFile } from "node:fs/promises";
import path from "node:path";
import type { CaptionTrack, NarrationResult, StoryboardScene, StoryboardVersion } from "@content-workflow/domain-schemas";
import { writeFileAtomic } from "@content-workflow/local-storage";
import { loadProject, recordArtifact, transitionTo, approveArtifact } from "@content-workflow/workflow-engine";
import { compileManifest } from "./compiler.js";
import { LEDGER, ensureFallbackGraphic, importAsset, loadLedger, saveLedger } from "./ledger.js";
import { mergeScenes, scenesFromWords, splitScene } from "./scenes.js";
import { getTemplate } from "./templates.js";

export async function generateStoryboard(projectRoot: string, templateId: string): Promise<StoryboardVersion> {
  const record = await loadProject(projectRoot);
  if (record.state !== "CAPTIONS_READY" && record.state !== "STORYBOARD_DRAFT" && record.state !== "ASSETS_READY") {
    throw new Error(`Cannot storyboard from state ${record.state}`);
  }
  const captions = JSON.parse(await readFile(path.join(projectRoot, "captions", "captions.json"), "utf8")) as CaptionTrack;
  const template = await getTemplate(templateId);
  let previous: StoryboardVersion | undefined;
  try {
    previous = JSON.parse(await readFile(path.join(projectRoot, "storyboard", "storyboard.json"), "utf8")) as StoryboardVersion;
  } catch {
    previous = undefined;
  }
  const lockedAssets = new Map(
    (previous?.scenes ?? []).filter((s) => s.locked && s.assetId).map((s) => [s.id, s.assetId!]),
  );
  const scenes = scenesFromWords(captions.words, captions.durationMs, template).map((scene) => ({
    ...scene,
    assetId: lockedAssets.get(scene.id) ?? scene.assetId,
    locked: lockedAssets.has(scene.id),
  }));
  const storyboard: StoryboardVersion = {
    schemaVersion: "1.0",
    version: (previous?.version ?? 0) + 1,
    templateId: template.id,
    durationMs: captions.durationMs,
    captionSha256: record.currentArtifacts.captions?.sha256 ?? "",
    narrationSha256: record.currentArtifacts.narration?.sha256 ?? "",
    scenes,
  };
  const json = `${JSON.stringify(storyboard, null, 2)}\n`;
  await writeFileAtomic(path.join(projectRoot, "storyboard", "storyboard.json"), json);
  await recordArtifact(projectRoot, "storyboard", "storyboard/storyboard.json", storyboard.version, json);
  if (record.state === "CAPTIONS_READY") await transitionTo(projectRoot, "STORYBOARD_DRAFT");
  return storyboard;
}

export async function updateStoryboard(
  projectRoot: string,
  mutate: (scenes: StoryboardScene[]) => StoryboardScene[],
): Promise<StoryboardVersion> {
  const board = JSON.parse(await readFile(path.join(projectRoot, "storyboard", "storyboard.json"), "utf8")) as StoryboardVersion;
  board.scenes = mutate(board.scenes);
  board.version += 1;
  const json = `${JSON.stringify(board, null, 2)}\n`;
  await writeFileAtomic(path.join(projectRoot, "storyboard", "storyboard.json"), json);
  await recordArtifact(projectRoot, "storyboard", "storyboard/storyboard.json", board.version, json);
  return board;
}

export async function assignSceneAsset(projectRoot: string, sceneId: string, assetId: string): Promise<StoryboardVersion> {
  return updateStoryboard(projectRoot, (scenes) =>
    scenes.map((s) => (s.id === sceneId ? { ...s, assetId } : s)),
  );
}

export async function lockScene(projectRoot: string, sceneId: string, locked: boolean): Promise<StoryboardVersion> {
  return updateStoryboard(projectRoot, (scenes) =>
    scenes.map((s) => (s.id === sceneId ? { ...s, locked } : s)),
  );
}

export async function setSceneOverlay(projectRoot: string, sceneId: string, overlayText: string): Promise<StoryboardVersion> {
  return updateStoryboard(projectRoot, (scenes) =>
    scenes.map((s) => (s.id === sceneId ? { ...s, overlayText } : s)),
  );
}

export async function splitStoryboardScene(projectRoot: string, sceneId: string, atMs: number): Promise<StoryboardVersion> {
  return updateStoryboard(projectRoot, (scenes) => splitScene(scenes, sceneId, atMs));
}

export async function mergeStoryboardScenes(projectRoot: string, leftId: string): Promise<StoryboardVersion> {
  return updateStoryboard(projectRoot, (scenes) => mergeScenes(scenes, leftId));
}

export async function attachFallbacksAndMarkAssetsReady(projectRoot: string, license = "generated-internal"): Promise<void> {
  const board = JSON.parse(await readFile(path.join(projectRoot, "storyboard", "storyboard.json"), "utf8")) as StoryboardVersion;
  let ledger = await loadLedger(projectRoot);
  for (const scene of board.scenes) {
    if (scene.assetId) continue;
    await ensureFallbackGraphic(projectRoot, scene.fallbackVisual);
    const imported = await importAsset(projectRoot, {
      sourcePath: scene.fallbackVisual,
      filename: path.basename(scene.fallbackVisual),
      license,
      source: "generated-fallback",
      kind: "generated",
      bytes: await readFile(path.join(projectRoot, scene.fallbackVisual)),
    });
    scene.assetId = imported.asset.id;
    ledger = imported.ledger;
  }
  const json = `${JSON.stringify(board, null, 2)}\n`;
  await writeFileAtomic(path.join(projectRoot, "storyboard", "storyboard.json"), json);
  await recordArtifact(projectRoot, "storyboard", "storyboard/storyboard.json", board.version, json);
  if (!ledger.assets.some((a) => a.kind === "font")) {
    const noteRel = "assets/source/system-caption-font.txt";
    await writeFileAtomic(
      path.join(projectRoot, noteRel),
      "System caption/overlay font: Arial (Windows) or Liberation Sans. Not bundled.\n",
    );
    ledger.assets.push({
      id: "font-system-caption",
      kind: "font",
      path: noteRel,
      sha256: "system-caption-font",
      source: "system-installed",
      license: "system-installed",
      retrievedAt: new Date().toISOString(),
      attribution: "Arial / Liberation Sans",
    });
    ledger = { ...ledger, assets: [...ledger.assets] };
  }
  const ledgerJson = await saveLedger(projectRoot, ledger);
  await recordArtifact(projectRoot, "assets", LEDGER, 1, ledgerJson);
  const rec = await loadProject(projectRoot);
  if (rec.state === "STORYBOARD_DRAFT") await transitionTo(projectRoot, "ASSETS_READY");
}

export async function approveGate2AndCompile(
  projectRoot: string,
  audio = { targetIntegratedLufs: -14, truePeakCeilingDb: -1 },
): Promise<{ manifestSha256: string }> {
  const rec = await loadProject(projectRoot);
  const board = JSON.parse(await readFile(path.join(projectRoot, "storyboard", "storyboard.json"), "utf8")) as StoryboardVersion;
  const ledger = await loadLedger(projectRoot);
  if (board.scenes.some((s) => !s.assetId)) throw new Error("Every scene needs an asset before gate 2");
  if (!rec.currentArtifacts.assets || rec.currentArtifacts.assets.stale) {
    throw new Error("Asset ledger is missing or stale");
  }
  await approveArtifact(projectRoot, "storyboard");
  const narration = JSON.parse(await readFile(path.join(projectRoot, "narration", "narration.json"), "utf8")) as NarrationResult;
  const compiled = await compileManifest(
    projectRoot,
    rec.projectId,
    board,
    ledger,
    narration.audioPath,
    "captions/captions.json",
    audio,
  );
  await writeFileAtomic(path.join(projectRoot, "manifests", "production.json"), compiled.json);
  await recordArtifact(projectRoot, "manifest", "manifests/production.json", 1, compiled.json);
  const after = await loadProject(projectRoot);
  if (after.state === "STORYBOARD_APPROVED") await transitionTo(projectRoot, "PRODUCTION_MANIFEST_READY");
  return { manifestSha256: compiled.sha256 };
}
