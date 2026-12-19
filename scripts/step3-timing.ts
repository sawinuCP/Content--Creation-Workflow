/**
 * Step 3: build out/timing-<episodeId>.json from the per-sentence Kokoro
 * manifest, then report plosive-onset error for 10 words.
 *
 * Word times: sentence-exact + character/syllable heuristic, refined to the
 * nearest energy minimum within +/-60 ms. Method string is recorded in the
 * output. Measurement is written to out/timing-report.txt.
 */

import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import {
  buildSentenceTimings,
  detectOnsetErrors,
  energyEnvelope,
  refineWordBoundaries,
  summarizeOnsetErrors,
} from "@content-workflow/narration";
import { readFileSync } from "node:fs";
import { episodeDirFromArgv } from "./episodeArgs";
import { spokenTextSha256 } from "./narrationInput";
import { decodePcm16Wav } from "@content-workflow/media-production-tool";

interface ManifestSentence {
  index: number;
  file: string;
  text: string;
  startSec: number;
  seconds: number;
  sha256: string;
  pauseAfterMs?: number;
  speed?: number;
}

interface Manifest {
  episodeId?: string;
  scriptSha256?: string;
  inputSha256?: string;
  engine: string;
  engineVersion: string;
  voice: string;
  speed: number;
  sampleRate: number;
  gapMs: number;
  /** Silence appended after the last word (included in durationSec). */
  tailSec?: number;
  sentences: ManifestSentence[];
  output: string;
  durationSec: number;
  outputSha256: string;
}

const ROOT = process.cwd();
const PLOSIVE_CANDIDATES = [
  "cuts",
  "but",
  "total",
  "dropped",
  "percent",
  "because",
  "did",
  "better",
  "point",
  "counting",
];

async function main(): Promise<void> {
  const manifest = JSON.parse(
    await readFile(path.join(ROOT, "out", "segments", "manifest.json"), "utf8"),
  ) as Manifest;
  const script = JSON.parse(readFileSync(path.join(episodeDirFromArgv(process.argv.slice(2), ROOT), "script.json"), "utf8"));
  if (!manifest.episodeId || !manifest.scriptSha256) {
    throw new Error("out/segments/manifest.json has no episodeId/scriptSha256 (old narration). Run: npx tsx scripts/prepare-narration.ts, then python scripts/kokoro-segment.py");
  }
  if (manifest.episodeId !== script.episodeId || manifest.scriptSha256 !== spokenTextSha256(script)) {
    throw new Error(`out/narration is for "${manifest.episodeId}" / another version of the script, not "${script.episodeId}". Run prepare-narration.ts and kokoro-segment.py again.`);
  }
  const currentInput = JSON.parse(await readFile(path.join(ROOT, "out", "narration-input.json"), "utf8")) as { inputSha256?: string };
  if (manifest.inputSha256 && currentInput.inputSha256 !== manifest.inputSha256) throw new Error("Narration direction changed after synthesis; rerun Kokoro before timing");
  const wav = decodePcm16Wav(await readFile(path.join(ROOT, manifest.output)));
  if (Math.abs(wav.durationSec - manifest.durationSec) > 0.001) {
    throw new Error(
      `manifest duration ${manifest.durationSec} != wav duration ${wav.durationSec}`,
    );
  }

  const timings = buildSentenceTimings(
    manifest.sentences.map((sentence) => sentence.text),
    manifest.sentences.map((sentence) => sentence.seconds),
    { gapMs: manifest.gapMs, gapMsBySentence: manifest.sentences.map((sentence) => sentence.pauseAfterMs ?? manifest.gapMs) },
  );
  const tailSec = manifest.tailSec ?? 0;
  if (Math.abs(timings.durationSec + tailSec - manifest.durationSec) > 0.001) {
    throw new Error(
      `timing duration ${timings.durationSec} + tail ${tailSec} != narration duration ${manifest.durationSec}`,
    );
  }

  for (const sentence of timings.sentences) {
    const source = manifest.sentences[sentence.sentenceIndex];
    if (Math.abs(sentence.startSec - source.startSec) > 0.002) {
      throw new Error(
        `sentence ${sentence.sentenceIndex} start ${sentence.startSec} != manifest ${source.startSec}`,
      );
    }
  }

  const envelope = energyEnvelope(wav.samples, wav.sampleRate, 0.025, 0.005);
  const words = refineWordBoundaries(timings.words, envelope, 0.06);
  const onsetErrors = detectOnsetErrors(words, envelope, PLOSIVE_CANDIDATES, 10);
  const summary = summarizeOnsetErrors(onsetErrors);

  const timing = {
    episodeId: manifest.episodeId,
    scriptSha256: manifest.scriptSha256,
    narrationInputSha256: manifest.inputSha256,
    deliverySha256: script.narrationDirection ? createHash("sha256").update(JSON.stringify(script.narrationDirection)).digest("hex") : undefined,
    method: "sentence-exact+heuristic-words",
    accuracyBasis: "self-measured (same energy signal)",
    engine: manifest.engine,
    engineVersion: manifest.engineVersion,
    voice: manifest.voice,
    speed: manifest.speed,
    sampleRate: manifest.sampleRate,
    gapMs: manifest.gapMs,
    durationSec: manifest.durationSec,
    tailSec,
    narration: manifest.output,
    narrationSha256: manifest.outputSha256,
    sentences: manifest.sentences.map((sentence, index) => ({
      ...sentence,
      startSec: Number(timings.sentences[index].startSec.toFixed(6)),
      endSec: Number(timings.sentences[index].endSec.toFixed(6)),
    })),
    words: words.map((word) => ({
      word: word.word,
      startSec: Number(word.startSec.toFixed(6)),
      endSec: Number(word.endSec.toFixed(6)),
      sentenceIndex: word.sentenceIndex,
    })),
  };
  await writeFile(
    path.join(ROOT, "out", `timing-${manifest.episodeId}.json`),
    `${JSON.stringify(timing, null, 2)}\n`,
    "utf8",
  );

  const lines = [
    "Step 3 word timing — sentence-exact + heuristic words",
    "",
    `method=${timing.method}`,
    `accuracyBasis=${timing.accuracyBasis}`,
    "NOTE: words are snapped to energy minima and then checked against energy onsets; the",
    `engine=${manifest.engine}@${manifest.engineVersion} voice=${manifest.voice} speed=${manifest.speed}`,
    `sampleRate=${manifest.sampleRate} gapMs=${manifest.gapMs}`,
    `sentences=${timing.sentences.length} words=${timing.words.length}`,
    `durationSec=${timing.durationSec} narrationDurationSec=${manifest.durationSec}`,
    "",
    "Plosive-onset words (expected = shipped word start; detected = steepest",
    "20 ms energy rise within +/-80 ms). Error = |detected - expected|.",
    "",
    "| word | sentence | expectedSec | detectedSec | errorMs |",
    "| --- | ---: | ---: | ---: | ---: |",
  ];
  for (const error of onsetErrors) {
    lines.push(
      `| ${error.word} | ${words.find((w) => w.word === error.word && w.startSec === error.expectedStartSec)?.sentenceIndex ?? "?"} | ` +
        `${error.expectedStartSec.toFixed(3)} | ` +
        `${error.detectedOnsetSec === null ? "none" : error.detectedOnsetSec.toFixed(3)} | ` +
        `${error.errorMs === null ? "n/a" : error.errorMs.toFixed(1)} |`,
    );
  }
  lines.push("");
  lines.push(`measuredWords=${summary.n} meanErrorMs=${summary.meanMs?.toFixed(1) ?? "n/a"}`);
  lines.push(`maxErrorMs=${summary.maxMs?.toFixed(1) ?? "n/a"}`);
  const measuredOk = summary.n >= 1 && summary.meanMs !== undefined && summary.meanMs <= 80 && summary.maxMs !== undefined && summary.maxMs <= 150;
  const pass = summary.n >= 10 && measuredOk;
  lines.push(`required: n>=10 meanMs<=80 maxMs<=150`);
  // Too few plosive words to measure is "unverified", not "wrong": short scripts must still render.
  // A real measurement (n>=10) that misses the thresholds still fails.
  const tooFew = summary.n < 10;
  const acceptable = pass || (tooFew && (summary.n === 0 || measuredOk));
  if (tooFew) lines.push(`NOTE: only ${summary.n} plosive-onset words in this script, so the accuracy gate cannot be fully evaluated (UNVERIFIED, not failed).${summary.n ? ` The ${summary.n} measured words are within the limits: ${measuredOk}` : " No onset errors could be measured."}`);
  lines.push(`VERDICT=${pass ? "PASS" : tooFew ? "UNVERIFIED" : "FAIL"}`);
  lines.push(`PASS=${pass}`);
  const report = lines.join("\n") + "\n";
  await writeFile(path.join(ROOT, "out", "timing-report.txt"), report, "utf8");
  console.log(report);
  process.exit(acceptable ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
