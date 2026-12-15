import path from "node:path";

export const DEFAULT_EPISODE_DIR = path.join("tests", "fixtures", "episode-d");

/** `--episode <dir>` (relative to the repo root or absolute); defaults to the Episode D fixture. */
export function episodeDirFromArgv(argv: string[], root: string): string {
  const i = argv.indexOf("--episode");
  if (i < 0) return path.join(root, DEFAULT_EPISODE_DIR);
  const v = argv[i + 1];
  if (!v || v.startsWith("--")) throw new Error("--episode needs a folder, e.g. --episode tests/fixtures/episode-d");
  return path.resolve(root, v);
}

/** Final video name stem. The Episode D fixture keeps its historical name. */
export function videoStem(episodeId: string): string {
  return episodeId === "episode-d-fixture" ? "episode-d" : episodeId;
}

export function finalVideoName(episodeId: string, theme: string): string {
  const stem = videoStem(episodeId);
  return theme === "paper-office" ? `final-${stem}.mp4` : `final-${stem}-${theme}.mp4`;
}
