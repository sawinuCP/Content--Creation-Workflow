import path from "node:path";
import { mkdir, rm, writeFile } from "node:fs/promises";
import type { ProductionManifest } from "@content-workflow/domain-schemas";
import { resolveContained } from "@content-workflow/local-storage";
import { motionScale } from "@content-workflow/composition-templates";
import { runProcess } from "./runner.js";

const DISSOLVE_SEC = 0.2;

export async function composeVisual(
  ffmpegPath: string,
  projectRoot: string,
  manifest: ProductionManifest,
  size: { width: number; height: number; fps: number },
  workDir: string,
  themeZones: { topPx: number; bottomPx: number; leftPx: number; rightPx: number },
): Promise<string> {
  await mkdir(workDir, { recursive: true });
  const clips: string[] = [];
  for (const [i, scene] of manifest.scenes.entries()) {
    const src = resolveContained(projectRoot, scene.asset);
    const out = path.join(workDir, `scene-${i}.mp4`);
    const duration = Math.max(0.05, (scene.endMs - scene.startMs) / 1000);
    const fadeIn = i > 0 && manifest.scenes[i - 1].transitionOut === "dissolve";
    const fadeOut = scene.transitionOut === "dissolve";
    const vf = sceneVideoFilter(scene, size, duration, fadeIn, fadeOut, scene.overlayText, themeZones);
    const ext = path.extname(src).toLowerCase();
    const isStill = [".png", ".jpg", ".jpeg", ".webp"].includes(ext);
    const args = ["-y"];
    if (isStill) args.push("-loop", "1", "-framerate", String(size.fps));
    args.push("-i", src, "-t", duration.toFixed(3), "-vf", vf, "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "ultrafast", out);
    await runProcess(ffmpegPath, args, { timeoutMs: 90_000 });
    clips.push(out);
  }
  const concatPath = path.join(workDir, "visual.mp4");
  if (clips.length === 1) {
    await runProcess(ffmpegPath, ["-y", "-i", path.basename(clips[0]), "-c", "copy", path.basename(concatPath)], {
      timeoutMs: 30_000,
      cwd: workDir,
    });
    return concatPath;
  }
  await writeFile(
    path.join(workDir, "concat.txt"),
    clips.map((c) => `file '${path.basename(c).replaceAll("'", "\\'")}'`).join("\n") + "\n",
    "utf8",
  );
  await runProcess(
    ffmpegPath,
    ["-y", "-f", "concat", "-safe", "0", "-i", "concat.txt", "-c", "copy", path.basename(concatPath)],
    { timeoutMs: 90_000, cwd: workDir },
  );
  return concatPath;
}

export function escapeDrawtext(text: string): string {
  return text
    .replaceAll("\\", "\\\\")
    .replaceAll("'", "\u2019")
    .replaceAll(":", " ")
    .replaceAll("%", "pct")
    .replaceAll("[", "(")
    .replaceAll("]", ")")
    .slice(0, 80);
}

export function sceneVideoFilter(
  scene: ProductionManifest["scenes"][number],
  size: { width: number; height: number; fps: number },
  durationSec: number,
  fadeIn: boolean,
  fadeOut: boolean,
  overlayText = scene.overlayText,
  themeZones: { topPx: number; bottomPx: number; leftPx: number; rightPx: number },
): string {
  const frames = Math.max(2, Math.round(durationSec * size.fps));
  const zoom = motionScale(scene.motion);
  let vf: string;
  if (scene.motion === "slow-push-in") {
    const step = (1.08 - 1) / frames;
    vf = `scale=${size.width * 2}:${size.height * 2}:force_original_aspect_ratio=increase,crop=${size.width * 2}:${size.height * 2},zoompan=z=min(zoom+${step.toFixed(6)}\\,1.08):x=iw/2-(iw/zoom/2):y=ih/2-(ih/zoom/2):d=${frames}:s=${size.width}x${size.height}:fps=${size.fps},setsar=1`;
  } else if (scene.fit === "contain") {
    vf = `scale=${size.width}:${size.height}:force_original_aspect_ratio=decrease,pad=${size.width}:${size.height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${size.fps}`;
  } else {
    vf = `scale=${Math.round(size.width * zoom)}:${Math.round(size.height * zoom)}:force_original_aspect_ratio=increase,crop=${size.width}:${size.height},setsar=1,fps=${size.fps}`;
  }
  const fades: string[] = [];
  const fadeDur = Math.min(DISSOLVE_SEC, Math.max(0.05, durationSec / 4));
  if (fadeIn) fades.push(`fade=t=in:st=0:d=${fadeDur.toFixed(3)}`);
  if (fadeOut) {
    const st = Math.max(0, durationSec - fadeDur);
    fades.push(`fade=t=out:st=${st.toFixed(3)}:d=${fadeDur.toFixed(3)}`);
  }
if (overlayText?.trim()) {
    const fs = Math.max(18, Math.round(size.height * 0.045));
    const y = themeZones.topPx;
    const text = escapeDrawtext(overlayText.trim());
    const font =
      process.platform === "win32" ? ":fontfile='C\\:/Windows/Fonts/arial.ttf'" : "";
    vf = `${vf},drawtext=text='${text}':fontsize=${fs}:fontcolor=white:borderw=3:bordercolor=black:x=(w-text_w)/2:y=${y}${font}`;
  }
  if (fades.length) vf = `${vf},${fades.join(",")}`;
  return vf;
}

export async function burnCaptions(
  ffmpegPath: string,
  videoPath: string,
  assPath: string,
  outputPath: string,
): Promise<void> {
  await runProcess(
    ffmpegPath,
    [
      "-y",
      "-i",
      path.basename(videoPath),
      "-vf",
      `subtitles=${path.basename(assPath)}`,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-preset",
      "ultrafast",
      "-an",
      path.basename(outputPath),
    ],
    { timeoutMs: 90_000, cwd: path.dirname(assPath) },
  );
}

export async function extractCover(ffmpegPath: string, videoPath: string, coverPath: string): Promise<void> {
  await runProcess(ffmpegPath, ["-y", "-ss", "0.05", "-i", videoPath, "-frames:v", "1", coverPath], { timeoutMs: 20_000 });
}

export async function extractFrame(ffmpegPath: string, videoPath: string, atSec: number, pngPath: string): Promise<void> {
  await runProcess(
    ffmpegPath,
    ["-y", "-ss", atSec.toFixed(3), "-i", videoPath, "-frames:v", "1", pngPath],
    { timeoutMs: 20_000 },
  );
}

export async function extractFramePpm(ffmpegPath: string, videoPath: string, atSec: number, ppmPath: string): Promise<void> {
  await runProcess(
    ffmpegPath,
    ["-y", "-ss", atSec.toFixed(3), "-i", videoPath, "-frames:v", "1", ppmPath],
    { timeoutMs: 20_000 },
  );
}

export async function wipeDir(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true });
}
