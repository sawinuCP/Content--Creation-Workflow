import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

function sha(file: string): string { return createHash("sha256").update(readFileSync(file)).digest("hex"); }

export function episodeAudioDir(root: string, episodeId: string): string {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,100}$/.test(episodeId)) throw new Error(`Invalid episodeId for audio path: ${episodeId}`);
  return path.join(root, "out", "audio", episodeId);
}

/** Freezes the shared preparation outputs before render, after matching them to the current script. */
export function snapshotEpisodeAudio(root: string, episodeId: string, scriptSha256: string): { narration: string; mix: string } {
  const out = path.join(root, "out");
  const manifest = JSON.parse(readFileSync(path.join(out, "segments", "manifest.json"), "utf8")) as { episodeId?: string; scriptSha256?: string };
  const mixMeta = JSON.parse(readFileSync(path.join(out, "mix-input.json"), "utf8")) as { episodeId?: string; scriptSha256?: string; narrationSha256?: string; mixSha256?: string };
  const narrationSource = path.join(out, "narration-seg.wav");
  const mixSource = path.join(out, "mix-final.wav");
  if (!existsSync(narrationSource) || !existsSync(mixSource)) throw new Error("Narration or mix is missing; run audio preparation");
  const narrationSha256 = sha(narrationSource);
  const mixSha256 = sha(mixSource);
  if (manifest.episodeId !== episodeId || manifest.scriptSha256 !== scriptSha256 || mixMeta.episodeId !== episodeId || mixMeta.scriptSha256 !== scriptSha256 || mixMeta.narrationSha256 !== narrationSha256 || mixMeta.mixSha256 !== mixSha256) {
    throw new Error(`Audio outputs do not match ${episodeId} and its current script; rerun narration and mix`);
  }
  const dir = episodeAudioDir(root, episodeId);
  mkdirSync(dir, { recursive: true });
  const narration = path.join(dir, "narration.wav");
  const mix = path.join(dir, "mix.wav");
  copyFileSync(narrationSource, narration);
  copyFileSync(mixSource, mix);
  writeFileSync(path.join(dir, "manifest.json"), `${JSON.stringify({ episodeId, scriptSha256, narrationSha256, mixSha256 }, null, 2)}\n`);
  return { narration, mix };
}
