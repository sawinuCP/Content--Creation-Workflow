/**
 * Real, video-free checks on the resolved episode D spec.
 * Usage: npx tsx scripts/spec-checks.ts   (exit code 1 on any FAIL)
 */
import path from "node:path";
import { readFileSync } from "node:fs";
import { buildEpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";
import { loadEpisodeFixtures } from "../packages/composition-templates/src/kit/episodeLoad.js";
import { runSpecChecks } from "../packages/composition-templates/src/kit/frameChecks.js";
import type { KitTheme } from "../packages/composition-templates/src/kit/theme.js";

const root = process.cwd();
const themeId = process.argv[2] ?? "paper-office";
const theme = JSON.parse(readFileSync(path.join(root, "config/themes", `${themeId}.json`), "utf8")) as KitTheme;
const f = loadEpisodeFixtures(root);
const spec = buildEpisodeSpec(f.script, f.storyboard, f.timing, theme);
const results = runSpecChecks(spec, (text) => text.length * 44 * 0.6);
let failed = 0;
for (const r of results) {
  if (!r.pass) failed++;
  console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name.padEnd(18)} measured: ${r.measured}  (threshold: ${r.threshold})`);
  for (const d of r.details) console.log(`        - ${d}`);
}
process.exit(failed ? 1 : 0);
