/**
 * Real, video-free checks on the resolved episode D spec.
 * Usage: npx tsx scripts/spec-checks.ts   (exit code 1 on any FAIL)
 */
import path from "node:path";
import { readFileSync } from "node:fs";
import { buildEpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";
import { loadEpisodeFixtures } from "../packages/composition-templates/src/kit/episodeLoad.js";
import { episodeDirFromArgv } from "./episodeArgs.js";
import { runSpecChecks } from "./frameChecks.js";
import type { KitTheme } from "../packages/composition-templates/src/kit/theme.js";
import { checkEpisodeProductionPlan } from "./productionPlan.js";
import { resolveTheme } from "./themes.js";

const root = process.cwd();
const episodeDir = episodeDirFromArgv(process.argv, root);
const themeFlag = process.argv.indexOf("--theme");
const themeArg = themeFlag >= 0 ? process.argv[themeFlag + 1] : process.argv.slice(2).find((a, i, all) => !a.startsWith("--") && all[i - 1] !== "--episode");
const themeId = resolveTheme(root, themeArg, episodeDir);
const theme = JSON.parse(readFileSync(path.join(root, "config/themes", `${themeId}.json`), "utf8")) as KitTheme;
const f = loadEpisodeFixtures(root, episodeDir);
if (checkEpisodeProductionPlan(episodeDir, f.script, f.storyboard)) {
  console.log("PASS production-plan  all planned shots have executable bindings");
}
const spec = buildEpisodeSpec(f.script, f.storyboard, f.timing, theme);
const results = runSpecChecks(spec, (text) => text.length * 44 * 0.6);
let failed = 0;
for (const r of results) {
  if (!r.pass) failed++;
  console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name.padEnd(18)} measured: ${r.measured}  (threshold: ${r.threshold})`);
  for (const d of r.details) console.log(`        - ${d}`);
}
process.exit(failed ? 1 : 0);
