/**
 * Node-only fixture loader. Kept separate from episode.ts so the browser
 * bundle (EpisodePlayer and the Docker renderer) never pulls in node:fs.
 */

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

export function loadEpisodeFixtures(repoRoot = process.cwd()): EpisodeFixtures {
  const fixtureDir = path.join(repoRoot, "tests", "fixtures", "episode-d");
  const read = <T>(file: string): T => JSON.parse(readFileSync(path.join(fixtureDir, file), "utf8")) as T;
  const outTiming = path.join(repoRoot, "out", "timing-episode-d.json");
  const fixtureTiming = path.join(fixtureDir, "timing.json");
  const timingPath = existsSync(outTiming) ? outTiming : fixtureTiming;
  if (!existsSync(timingPath)) {
    throw new Error(
      `Missing timing data. Run "python scripts/kokoro-segment.py" then "npx tsx scripts/step3-timing.ts".`,
    );
  }
  return {
    script: read<EpisodeScript>("script.json"),
    storyboard: read<EpisodeStoryboard>("storyboard.json"),
    claims: read<Record<string, unknown>>("claims.json"),
    timing: JSON.parse(readFileSync(timingPath, "utf8")) as TimingData,
    timingSource: path.relative(repoRoot, timingPath),
  };
}
