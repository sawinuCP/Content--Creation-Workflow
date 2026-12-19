/**
 * Node-only fixture loader. Kept separate from episode.ts so the browser
 * bundle (EpisodePlayer and the Docker renderer) never pulls in node:fs.
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { EpisodeScript, EpisodeStoryboard, TimingData } from "./episode.js";

export interface EpisodeFixtures {
  script: EpisodeScript;
  storyboard: EpisodeStoryboard;
  claims: Record<string, unknown>;
  timing: TimingData;
  timingSource: string;
}

export function spokenSha256(script: EpisodeScript): string {
  const text = script.beats.map((b) => b.spokenText).join(" ");
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export class StaleTimingError extends Error {}

/**
 * Picks the timing file. A generated out/timing-<episodeId>.json is used only when it was built from the
 * current spoken text; a generated file for an older script is an error, never silently replaced.
 */
export function loadEpisodeFixtures(repoRoot = process.cwd(), episodeDir?: string): EpisodeFixtures {
  const dir = episodeDir ?? path.join(repoRoot, "tests", "fixtures", "episode-d");
  const read = <T>(file: string): T => JSON.parse(readFileSync(path.join(dir, file), "utf8")) as T;
  const script = read<EpisodeScript>("script.json");
  const outTiming = path.join(repoRoot, "out", `timing-${script.episodeId}.json`);
  const dirTiming = path.join(dir, "timing.json");
  let timingPath: string;
  if (existsSync(outTiming)) {
    const generated = JSON.parse(readFileSync(outTiming, "utf8")) as TimingData & { scriptSha256?: string; deliverySha256?: string; speed?: number };
    const deliverySha256 = script.narrationDirection ? createHash("sha256").update(JSON.stringify(script.narrationDirection)).digest("hex") : undefined;
    if (generated.scriptSha256 !== spokenSha256(script) || generated.deliverySha256 !== deliverySha256 || (generated.speed !== undefined && generated.speed !== (script.narrationSpeed ?? 1))) {
      throw new StaleTimingError(
        `${path.relative(repoRoot, outTiming)} was built from a different version of the script. Run: npx tsx scripts/prepare-narration.ts, python scripts/kokoro-segment.py, npx tsx scripts/step3-timing.ts`,
      );
    }
    timingPath = outTiming;
  } else if (existsSync(dirTiming)) {
    if (script.narrationDirection) {
      const saved = JSON.parse(readFileSync(dirTiming, "utf8")) as TimingData & { deliverySha256?: string };
      const deliverySha256 = createHash("sha256").update(JSON.stringify(script.narrationDirection)).digest("hex");
      if (saved.deliverySha256 !== deliverySha256) {
        throw new StaleTimingError(`Episode timing.json predates the current narration direction. Regenerate narration and timing before rendering.`);
      }
    }
    timingPath = dirTiming;
  } else {
    throw new Error(
      `Missing timing data for "${script.episodeId}". Run: npx tsx scripts/prepare-narration.ts, python scripts/kokoro-segment.py, npx tsx scripts/step3-timing.ts`,
    );
  }
  return {
    script,
    storyboard: read<EpisodeStoryboard>("storyboard.json"),
    claims: read<Record<string, unknown>>("claims.json"),
    timing: JSON.parse(readFileSync(timingPath, "utf8")) as TimingData,
    timingSource: path.relative(repoRoot, timingPath),
  };
}
