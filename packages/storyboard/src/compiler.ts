import { access } from "node:fs/promises";
import path from "node:path";
import type { AssetLedger, ProductionManifest, StoryboardVersion } from "@content-workflow/domain-schemas";
import { assertProjectRelative, sha256Buffer } from "@content-workflow/local-storage";
import { assertCoverage } from "./scenes.js";
import { getTemplate } from "./templates.js";

const MOTIONS = new Set(["slow-push-in", "snap-zoom", "static"]);
const TRANSITIONS = new Set(["cut", "dissolve"]);
const FITS = new Set(["cover", "contain"]);

export async function compileManifest(
  projectRoot: string,
  projectId: string,
  storyboard: StoryboardVersion,
  ledger: AssetLedger,
  narrationPath: string,
  captionPath: string,
  audio: { targetIntegratedLufs: number; truePeakCeilingDb: number },
): Promise<{ manifest: ProductionManifest; json: string; sha256: string }> {
  await getTemplate(storyboard.templateId);
  assertCoverage(storyboard.scenes, storyboard.durationMs);
  const scenes: ProductionManifest["scenes"] = [];
  for (const scene of storyboard.scenes) {
    if (!scene.assetId) throw new Error(`Scene ${scene.id} has no asset`);
    const asset = ledger.assets.find((a) => a.id === scene.assetId);
    if (!asset) throw new Error(`Scene ${scene.id} asset ${scene.assetId} is not in the ledger`);
    if (!asset.license?.trim()) throw new Error(`Asset ${asset.id} is missing a license`);
    const assetPath = assertProjectRelative(asset.path);
    await mustExist(projectRoot, assetPath);
    if (!MOTIONS.has(scene.motion)) throw new Error(`Unsupported motion ${scene.motion}`);
    if (!TRANSITIONS.has(scene.transitionOut)) throw new Error(`Unsupported transition ${scene.transitionOut}`);
    if (!FITS.has(scene.fit)) throw new Error(`Unsupported fit ${scene.fit}`);
    scenes.push({
      id: scene.id,
      startMs: scene.startMs,
      endMs: scene.endMs,
      asset: assetPath,
      fit: scene.fit,
      motion: scene.motion,
      overlayText: scene.overlayText,
      transitionOut: scene.transitionOut,
    });
  }
  const narration = assertProjectRelative(narrationPath);
  const captions = assertProjectRelative(captionPath);
  await mustExist(projectRoot, narration);
  await mustExist(projectRoot, captions);
  if (!ledger.assets.some((a) => a.kind === "font")) {
    throw new Error("Caption/overlay font must be recorded in the asset ledger");
  }

  const manifest: ProductionManifest = {
    schemaVersion: "1.1",
    projectId,
    output: {
      width: 1080,
      height: 1920,
      fps: 30,
      durationMs: storyboard.durationMs,
      videoCodec: "h264",
      audioCodec: "aac",
      path: "output/final.mp4",
    },
    audio: {
      narration,
      duckUnderNarration: true,
      targetIntegratedLufs: audio.targetIntegratedLufs,
      truePeakCeilingDb: audio.truePeakCeilingDb,
      ...(ledger.assets.find((a) => a.kind === "music")
        ? { music: ledger.assets.find((a) => a.kind === "music")!.path }
        : {}),
      ...(ledger.assets.some((a) => a.kind === "sfx")
        ? { sfx: ledger.assets.filter((a) => a.kind === "sfx").map((a) => a.path) }
        : {}),
    },
    captions: {
      source: captions,
      burnIn: true,
      exportSrt: true,
      style: storyboard.templateId,
    },
    scenes,
  };
  const json = `${JSON.stringify(manifest, null, 2)}\n`;
  return { manifest, json, sha256: sha256Buffer(json) };
}

async function mustExist(projectRoot: string, rel: string): Promise<void> {
  try {
    await access(path.join(projectRoot, rel));
  } catch {
    throw new Error(`Missing local asset: ${rel}`);
  }
}
