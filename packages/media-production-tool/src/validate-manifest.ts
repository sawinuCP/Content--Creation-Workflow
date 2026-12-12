import { access, readFile, statfs } from "node:fs/promises";
import path from "node:path";
import type { CaptionTrack, ProductionManifest } from "@content-workflow/domain-schemas";
import { assertProjectRelative, PathSafetyError, resolveContained } from "@content-workflow/local-storage";
import { canvasForMode, SAFE_AREA } from "@content-workflow/composition-templates";

const MOTIONS = new Set(["slow-push-in", "snap-zoom", "static"]);
const TRANSITIONS = new Set(["cut", "dissolve"]);
const FITS = new Set(["cover", "contain"]);

export type ValidateContext = {
  projectRoot: string;
  manifest: ProductionManifest;
  minFreeBytes: number;
  mode: "validate-only" | "preview" | "final";
};

export async function validateProductionManifest(ctx: ValidateContext): Promise<string[]> {
  const errors: string[] = [];
  const { manifest, projectRoot } = ctx;
  if (manifest.output.videoCodec !== "h264") errors.push("videoCodec must be h264");
  if (manifest.output.audioCodec !== "aac") errors.push("audioCodec must be aac");
  if (manifest.output.fps !== 30) errors.push("fps must be 30");
  if (manifest.output.width !== 1080 || manifest.output.height !== 1920) {
    errors.push("output canvas must be 1080x1920");
  }
  if (!manifest.scenes.length) errors.push("manifest has no scenes");
  if (manifest.scenes[0]?.startMs !== 0) errors.push("timeline must start at 0");
  const last = manifest.scenes[manifest.scenes.length - 1];
  if (last && last.endMs !== manifest.output.durationMs) {
    errors.push("timeline must end at output.durationMs");
  }
  for (let i = 1; i < manifest.scenes.length; i++) {
    if (manifest.scenes[i].startMs !== manifest.scenes[i - 1].endMs) {
      errors.push(`gap or overlap at ${manifest.scenes[i].id}`);
    }
  }
  for (const scene of manifest.scenes) {
    if (!MOTIONS.has(scene.motion)) errors.push(`unsupported motion ${scene.motion}`);
    if (!TRANSITIONS.has(scene.transitionOut)) errors.push(`unsupported transition ${scene.transitionOut}`);
    if (!FITS.has(scene.fit)) errors.push(`unsupported fit ${scene.fit}`);
    try {
      await mustExist(projectRoot, scene.asset);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }
  try {
    await mustExist(projectRoot, manifest.audio.narration);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }
  try {
    await mustExist(projectRoot, manifest.captions.source);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }
  if (manifest.audio.music) {
    try {
      await mustExist(projectRoot, manifest.audio.music);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }
  for (const sfx of manifest.audio.sfx ?? []) {
    try {
      await mustExist(projectRoot, sfx);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  const fsInfo = await statfs(projectRoot);
  const free = Number(fsInfo.bavail) * Number(fsInfo.bsize);
  if (free < ctx.minFreeBytes) {
    errors.push(`Insufficient disk space (${Math.round(free / 1e6)} MB free)`);
  }

  const size = canvasForMode(ctx.mode === "preview" ? "preview" : "final");
  if (size.width / size.height !== 1080 / 1920) errors.push("preview/final aspect must match");
  if (SAFE_AREA.topPct + (1 - SAFE_AREA.bottomPct) <= 0) errors.push("invalid safe area");

  return errors;
}

export async function loadManifestFile(projectRoot: string, manifestPath: string): Promise<ProductionManifest> {
  const rel = assertProjectRelative(manifestPath);
  const abs = resolveContained(projectRoot, rel);
  const raw = JSON.parse(await readFile(abs, "utf8")) as ProductionManifest;
  return raw;
}

export async function loadCaptions(projectRoot: string, rel: string): Promise<CaptionTrack> {
  const abs = resolveContained(projectRoot, assertProjectRelative(rel));
  return JSON.parse(await readFile(abs, "utf8")) as CaptionTrack;
}

async function mustExist(projectRoot: string, rel: string): Promise<void> {
  let safe: string;
  try {
    safe = assertProjectRelative(rel);
  } catch (err) {
    if (err instanceof PathSafetyError) throw err;
    throw err;
  }
  const abs = resolveContained(projectRoot, safe);
  try {
    await access(abs);
  } catch {
    throw new Error(`Missing local asset: ${safe}`);
  }
  if (path.extname(abs).toLowerCase() === ".ttf" || path.extname(abs).toLowerCase() === ".otf") {
    /* fonts optional in ledger */
  }
}
