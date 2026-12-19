/**
 * Writes out/narration-input.json for scripts/kokoro-segment.py from an episode's script.json.
 *   npx tsx scripts/prepare-narration.ts [--episode <dir>]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { episodeDirFromArgv } from "./episodeArgs";
import { buildNarrationInput } from "./narrationInput";
import { validateScript } from "../packages/composition-templates/src/kit/episode.js";

const root = process.cwd();
const dir = episodeDirFromArgv(process.argv.slice(2), root);
const script = JSON.parse(readFileSync(path.join(dir, "script.json"), "utf8"));
validateScript(script);
const book = JSON.parse(readFileSync(path.join(root, "config", "pronunciations.json"), "utf8")) as {
  overrides: Array<{ surface: string; replacement: string }>;
};
const input = buildNarrationInput(script, book.overrides);
mkdirSync(path.join(root, "out"), { recursive: true });
writeFileSync(path.join(root, "out", "narration-input.json"), `${JSON.stringify(input, null, 2)}\n`, "utf8");
const changed = input.sentences.filter((s) => s.text !== s.synthText).length;
console.log(`narration-input: episode=${input.episodeId} sentences=${input.sentences.length} pronunciation-changed=${changed}`);
