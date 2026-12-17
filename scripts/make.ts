/**
 * npm run make -- --dry [--theme paper-office] [--skip-render]
 *
 * Offline, deterministic run of the finished-episode path: fixture claims ->
 * gate 0 -> guards -> render (episode-d) -> subtitles, transcript, cover -> QC -> package.
 * The result is a folder in out/runs/<episode>/output with the 10 required files.
 * Nothing is published or uploaded. Without --dry the idea-to-script stages need the
 * model API key and are not wired yet, so the command refuses instead of guessing.
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  FIXTURE_WATERMARK, bannedPhraseGuard, chooseFormat, gate0Findings, hasErrors, loadV3Configs,
  numberGuard, wordingGuard, wpmGuard, writeClaimApproval, writePackage, PackageRefused,
} from "@content-workflow/shorts-v3";
import type { ClaimLedger, PublishPack, RiskFinding } from "@content-workflow/domain-schemas";
import { buildCaptionPages } from "../packages/composition-templates/src/kit/captionPages.js";
import { lastRunProblems } from "./renderImage.js";
import { episodeDirFromArgv, finalVideoName } from "./episodeArgs.js";
import { loadEpisodeFixtures } from "../packages/composition-templates/src/kit/episodeLoad.js";
import {
  DEFAULT_QC_LIMITS, evaluateQc, parseEbur128, parseFraction, sha256, srtFromPages, transcriptFromBeats, type ProbeFacts,
} from "./makeLib.js";

const root = process.cwd();
const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const value = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const FFMPEG = process.env.FFMPEG_PATH ?? "ffmpeg";
const FFPROBE = process.env.FFPROBE_PATH ?? "ffprobe";
const stageTimes: Array<{ stage: string; seconds: number }> = [];

function stage<T>(name: string, fn: () => T): T {
  const t0 = Date.now();
  console.log(`[make] ${name} ...`);
  try {
    return fn();
  } finally {
    const seconds = (Date.now() - t0) / 1000;
    stageTimes.push({ stage: name, seconds });
    console.log(`[make] ${name} done in ${seconds.toFixed(1)} s`);
  }
}

function fail(message: string, findings: RiskFinding[] = []): never {
  console.error(`\n[make] STOPPED: ${message}`);
  for (const f of findings) console.error(`  - [${f.severity}] ${f.code}: ${f.message}`);
  process.exit(1);
}

function run(cmd: string, argv: string[], label: string) {
  const r = spawnSync(cmd, argv, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, cwd: root });
  if (r.status !== 0) fail(`${label} failed (exit ${r.status}): ${(r.stderr || r.stdout || "").slice(-1500)}`);
  return r;
}

function probe(file: string): ProbeFacts {
  const p = run(FFPROBE, ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:format=duration,size", "-of", "json", file], "ffprobe");
  const j = JSON.parse(p.stdout) as { streams: Array<Record<string, string | number>>; format: { duration: string; size: string } };
  const v = j.streams.find((s) => s.codec_type === "video");
  const a = j.streams.find((s) => s.codec_type === "audio");
  if (!v || !a) fail(`final video must have both a video and an audio stream (found: ${j.streams.map((s) => s.codec_type).join(", ")})`);
  const loud = spawnSync(FFMPEG, ["-hide_banner", "-nostats", "-i", file, "-vn", "-af", "ebur128=peak=true,volumedetect", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const e = parseEbur128(loud.stderr);
  const mean = /mean_volume:\s*(-?\d+(?:\.\d+)?)/.exec(loud.stderr);
  if (!e || !mean) fail("could not measure loudness with ffmpeg");
  const head = readFileSync(file).subarray(0, 1_000_000);
  const moov = head.indexOf("moov");
  const mdat = head.indexOf("mdat");
  return {
    width: Number(v!.width), height: Number(v!.height), fps: parseFraction(String(v!.r_frame_rate)),
    durationMs: Math.round(Number(j.format.duration) * 1000), videoCodec: String(v!.codec_name), audioCodec: String(a!.codec_name),
    pixelFormat: String(v!.pix_fmt), fileSizeBytes: Number(j.format.size), integratedLufs: e!.integratedLufs,
    truePeakDb: e!.truePeakDb, meanVolumeDb: Number(mean![1]), seekable: moov >= 0 && (mdat < 0 || moov < mdat),
  };
}

async function main() {
  if (!flag("dry")) {
    console.error('npm run make needs --dry for now. Shortcuts that need no extra flags: npm run make:dry, make:g-story, make:e-myth, make:f-howto. The idea -> script stages call the model API (parked until the key is ready).\nUsage: npm run make -- --dry [--theme paper-office] [--skip-render]');
    process.exit(2);
  }
  const theme = value("theme", "paper-office");
  const cfg = await loadV3Configs(root);
  const episodeDir = episodeDirFromArgv(process.argv.slice(2), root);
  const fx = loadEpisodeFixtures(root, episodeDir);
  const episodeId = fx.script.episodeId as string;
  const runDir = path.join(root, "out", "runs", episodeId);
  rmSync(runDir, { recursive: true, force: true });
  mkdirSync(runDir, { recursive: true });
  const ledger = JSON.parse(readFileSync(path.join(episodeDir, "claims.json"), "utf8")) as ClaimLedger;
  const beats = fx.script.beats as Array<{ spokenText: string }>;
  const spoken = beats.map((b) => b.spokenText).join(" ");

  // 1. Gate 0 (dry: a fixture approval is written and clearly labelled)
  const gate = await stage("gate 0 (claims)", async () =>
    writeClaimApproval(runDir, ledger, ledger.claims.map((c) => ({ claimId: c.id, decision: "approved" as const, note: "dry run: fixture approval" }))),
  ).then((x) => x);
  if (!gate.passed) fail("gate 0 refused the claim ledger", gate.findings);

  // 2. Deterministic guards on the spoken script
  const format = chooseFormat([], cfg.formats);
  const durationMs = Math.round((fx.timing.durationSec as number) * 1000);
  const findings: RiskFinding[] = stage("guards", () => [
    ...gate0Findings(ledger, gate.approval),
    ...numberGuard(spoken, ledger.claims),
    ...wordingGuard(spoken),
    ...bannedPhraseGuard(spoken, cfg.channel.bannedPhrases),
    ...wpmGuard(spoken, durationMs, cfg.formats.formats[format]),
  ]);
  if (hasErrors(findings)) fail("a deterministic guard blocked the script", findings.filter((f) => f.severity === "error"));

  // 3. Render
  const finalMp4 = path.join(root, "out", finalVideoName(episodeId, theme));
  if (flag("skip-render")) {
    if (!existsSync(finalMp4)) fail(`--skip-render but ${finalMp4} does not exist`);
    // --skip-render is not a licence to package a stale video: verify it still
    // matches the current code, exactly like the render branch below.
    const stale = lastRunProblems(root, finalMp4);
    if (stale.length) fail("--skip-render would reuse a video that is not fresh", stale.map((message) => ({ severity: "error", code: "STALE_VIDEO", message }) as RiskFinding));
    console.log(`[make] reusing ${path.relative(root, finalMp4)} (modified ${statSync(finalMp4).mtime.toISOString()})`);
  } else {
    stage("render (episode-d: narration, mix, Docker render, mux)", () => {
      const tsx = path.join(root, "node_modules", "tsx", "dist", "cli.mjs");
      const r = spawnSync(process.execPath, [tsx, "scripts/episode-d.ts", "--theme", theme, "--episode", episodeDir], { cwd: root, stdio: "inherit" });
      if (r.status !== 0) fail("episode-d failed (see output above)");
    });
    const stale = lastRunProblems(root, finalMp4);
    if (stale.length) fail("render finished but the video is not fresh", stale.map((message) => ({ severity: "error", code: "STALE_VIDEO", message }) as RiskFinding));
  }

  // 4. Files that sit next to the video
  const outDir = path.join(runDir, "output");
  mkdirSync(outDir, { recursive: true });
  const pages = buildCaptionPages(fx.timing.words, (t: string) => t.length * 44 * 0.6);
  copyFileSync(finalMp4, path.join(outDir, "final.mp4"));
  writeFileSync(path.join(outDir, "final.srt"), srtFromPages(pages));
  writeFileSync(path.join(outDir, "transcript.txt"), transcriptFromBeats(beats));
  stage("cover", () => run(FFMPEG, ["-y", "-v", "error", "-ss", "1.0", "-i", finalMp4, "-frames:v", "1", path.join(outDir, "cover.png")], "cover"));

  // 5. QC on the real file
  const facts = stage("QC (ffprobe + loudness)", () => probe(path.join(outDir, "final.mp4")));
  const qc = evaluateQc(facts, { ...DEFAULT_QC_LIMITS, minDurationMs: cfg.formats.formats[format].minDurationMs, maxDurationMs: cfg.formats.formats[format].maxDurationMs });

  // 6. Asset ledger from the real files used by the mix
  const assets: Array<{ id: string; kind: "sfx" | "music" | "generated"; path: string; sha256: string; source: string; license: string; retrievedAt: string; attribution?: string }> = [];
  const now = new Date().toISOString();
  const sfxDir = path.join(root, "out", "sfx");
  if (existsSync(sfxDir)) {
    for (const f of readdirSync(sfxDir).filter((n) => n.endsWith(".wav")).sort()) {
      assets.push({ id: `sfx-${f.replace(".wav", "")}`, kind: "sfx", path: `out/sfx/${f}`, sha256: sha256(readFileSync(path.join(sfxDir, f))), source: "Earshot (github.com/Leonxlnx/earshot), seed 1", license: "Generated locally; tool is MIT", retrievedAt: now });
    }
  }
  const bed = path.join(root, "out", "music-bed.wav");
  if (existsSync(bed)) assets.push({ id: "music-bed", kind: "music", path: "out/music-bed.wav", sha256: sha256(readFileSync(bed)), source: "scripts/sfxTrack.ts padGraph (synthetic Cmaj7 pad)", license: "Generated locally; no third-party material", retrievedAt: now });
  assets.push({ id: "narration", kind: "generated", path: "out/narration-seg.wav", sha256: existsSync(path.join(root, "out/narration-seg.wav")) ? sha256(readFileSync(path.join(root, "out/narration-seg.wav"))) : "missing", source: "Kokoro-82M via kokoro-onnx (voice af_sarah)", license: "Apache-2.0 model; synthetic voice disclosed", retrievedAt: now });

  // 7. Package
  const publish: PublishPack = {
    schemaVersion: "1.0", episodeId, title: fx.script.title as string, format, fixture: true, doNotPublish: true,
    caption: `${fx.script.title as string} (fixture, not for publishing)`, hashtags: ["#jobs", "#AI", "#economy"],
    disclosures: ["Synthetic voice (Kokoro). Illustrated characters. Fixture data: do not publish."],
    sources: ledger.claims.flatMap((c) => c.sources.map((s) => ({ claimId: c.id, publisher: s.publisher, title: s.title, ...(s.url ? { url: s.url } : {}) }))),
    artifacts: Object.fromEntries(["final.mp4", "final.srt", "cover.png", "transcript.txt"].map((n) => [n, `output/${n}`])),
    watermark: FIXTURE_WATERMARK, createdAt: now,
  };
  const manifest = {
    schemaVersion: "1.0", episodeId, theme, format, fixture: true, createdAt: now, dryRun: true,
    files: Object.fromEntries(["final.mp4", "final.srt", "cover.png", "transcript.txt"].map((n) => [n, { bytes: statSync(path.join(outDir, n)).size, sha256: sha256(readFileSync(path.join(outDir, n))) }])),
    stageSeconds: stageTimes,
  };
  try {
    const result = await writePackage({ projectRoot: runDir, publish, qc, manifest, ledger: { schemaVersion: "1.0", assets }, findings, fixture: true, allowFixture: true });
    console.log(`\n[make] package written: ${path.relative(root, outDir)}`);
    console.log(`[make] files: ${result.files.join(", ")}`);
  } catch (error) {
    if (error instanceof PackageRefused) fail(error.message, error.findings);
    throw error;
  }
  console.log(`[make] QC ${qc.passed ? "PASSED" : "FAILED"}: ${qc.findings.map((f) => f.code).join(", ") || "no findings"}`);
  console.log(`[make] total ${stageTimes.reduce((s, x) => s + x.seconds, 0).toFixed(1)} s`);
  // Picture must keep changing: measured on the rendered pixels, not on the storyboard.
  const motion = spawnSync(process.execPath, [path.join(root, "node_modules", "tsx", "dist", "cli.mjs"), "scripts/motion-check.ts", path.join(outDir, "final.mp4")], { encoding: "utf8", cwd: root });
  console.log(`[make] motion check: ${(motion.stdout || motion.stderr || "").trim().split("\n").slice(-4).join(" | ")}`);
  if (!qc.passed || motion.status !== 0) process.exit(1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exit(1);
});
