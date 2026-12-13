#!/usr/bin/env node
/**
 * Offline fixture renderer for the v3 Evidence + Office workflow.
 *
 *   npm run sample:render -- --episode A
 *   npm run sample:render -- --episode all
 *
 * This command is the explicit fixture override. Pass --no-allow-fixture to prove
 * the package guard refuses fixture packages. It never calls a model or the network.
 */
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  CaptionTrack,
  PublishPack,
  QCReport,
  RiskFinding,
  ScriptVersionV2,
  StoryboardVersionV2,
} from "@content-workflow/domain-schemas";
import { loadAppConfig, sha256Buffer, writeFileAtomic, writeJsonAtomic } from "@content-workflow/local-storage";
import { loadProject } from "@content-workflow/workflow-engine";
import {
  approveClaims,
  bannedPhraseGuard,
  buildNarrationPlan,
  claimLedgerSha256,
  claimUseGuard,
  chooseFormat,
  componentBoxes,
  contrastValidator,
  disclosureDecision,
  FIXTURE_EPISODES,
  FIXTURE_WATERMARK,
  fixtureGuard,
  fixtureLedger,
  loadV3Configs,
  numberGuard,
  safeZoneValidator,
  scriptFor,
  sourceCardGuard,
  validateThemeLayout,
  variationGuard,
  wordCount,
  wordingGuard,
  writePackage,
  wpmGuard,
  type FixtureEpisode,
  type VariationEntry,
} from "@content-workflow/shorts-v3";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function has(flag: string): boolean {
  return process.argv.includes(flag);
}

/**
 * Accept bare positional tokens when a launcher drops the flag names
 * (npm on Windows can forward only the values of `--episode A`).
 */
function positionalArgs(): string[] {
  const valueFlags = new Set(["--episode", "--root"]);
  const out: string[] = [];
  for (let i = 2; i < process.argv.length; i++) {
    const token = process.argv[i];
    if (token.startsWith("--")) {
      if (valueFlags.has(token)) i++;
      continue;
    }
    out.push(token);
  }
  return out;
}

function selectedEpisodes(): FixtureEpisode[] {
  const positional = positionalArgs().find((token) => token.toLowerCase() !== "no-allow-fixture");
  const raw = (arg("--episode") ?? positional ?? "A").toUpperCase();
  if (raw === "ALL") return FIXTURE_EPISODES;
  const found = FIXTURE_EPISODES.filter((e) => (raw.length === 1 ? e.id === raw : e.projectId.toUpperCase().includes(raw)));
  if (found.length === 0) throw new Error(`Unknown fixture episode "${raw}". Use A, B, C, or all.`);
  return found;
}

async function run(exe: string, args: string[], cwd?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(exe, args, { cwd, windowsHide: true });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += String(d)));
    child.stderr.on("data", (d) => (err += String(d)));
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(out);
      else reject(new Error(`${exe} exited ${code}\n${err.slice(-4000)}`));
    });
  });
}

function srtTime(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const milli = Math.floor(ms % 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(milli).padStart(3, "0")}`;
}

function srtFor(episode: FixtureEpisode): string {
  return `${episode.components
    .map((c, i) => `${i + 1}\n${srtTime(c.startMs)} --> ${srtTime(c.endMs)}\n${(c.text ?? c.type).replace(/\n/g, " ")}\n`)
    .join("\n")}\n`;
}

function captionTrack(episode: FixtureEpisode, script: ScriptVersionV2): CaptionTrack {
  const words = script.spokenText.split(/\s+/).filter(Boolean);
  const step = episode.durationMs / words.length;
  return {
    schemaVersion: "1.0",
    alignmentEngine: "fixture-deterministic",
    alignmentVersion: "3.0.0",
    durationMs: episode.durationMs,
    words: words.map((text, i) => ({ text, startMs: Math.round(i * step), endMs: Math.round((i + 1) * step) })),
    pages: episode.components.map((c) => ({
      startMs: c.startMs,
      endMs: c.endMs,
      lines: (c.text ?? c.type).split("\n"),
    })),
  };
}

function filterPath(p: string): string {
  return `'${p.replace(/\\/g, "/").replace(/:/g, "\\:")}'`;
}

async function renderEpisode(
  ffmpegPath: string,
  projectRoot: string,
  episode: FixtureEpisode,
  theme: Awaited<ReturnType<typeof loadV3Configs>>["theme"],
): Promise<void> {
  const textDir = path.join(projectRoot, "temp", "drawtext");
  await mkdir(textDir, { recursive: true });
  const fontFile = "C:/Windows/Fonts/arialbd.ttf";
  const filters: string[] = [
    `drawbox=x=0:y=0:w=1080:h=16:color=0xA9321B:t=fill`,
    `drawbox=x=0:y=${1920 - 10}:w=1080:h=10:color=0x121212:t=fill`,
  ];

  async function textFile(name: string, text: string): Promise<string> {
    const file = path.join(textDir, `${name}.txt`);
    await writeFile(file, `${text}\n`, "utf8");
    return file;
  }

  const watermark = await textFile("watermark", FIXTURE_WATERMARK);
  filters.push(
    `drawtext=textfile=${filterPath(watermark)}:fontfile=${filterPath(fontFile)}:fontsize=38:fontcolor=0xFFFFFF:x=(w-text_w)/2:y=52:box=1:boxcolor=0xA9321B@1.0:boxborderw=18`,
  );
  const label = await textFile("label", "EVIDENCE + OFFICE  ·  FIXTURE EPISODE");
  filters.push(
    `drawtext=textfile=${filterPath(label)}:fontfile=${filterPath(fontFile)}:fontsize=26:fontcolor=0x3B556D:x=72:y=150`,
  );

  for (const c of episode.components) {
    const enable = `between(t,${(c.startMs / 1000).toFixed(3)},${(c.endMs / 1000).toFixed(3)})`;
    if (c.type === "chart" && c.chart) {
      const chart = c.chart;
      const max = Math.max(...chart.values.map((v) => Math.abs(v)), 1);
      const titleFile = await textFile(`${c.id}-title`, chart.title);
      filters.push(
        `drawbox=x=90:y=760:w=900:h=${Math.min(760, 190 + chart.values.length * 140)}:color=0xFFFDF7:t=fill:enable='${enable}'`,
        `drawbox=x=90:y=760:w=12:h=${Math.min(760, 190 + chart.values.length * 140)}:color=0xA9321B:t=fill:enable='${enable}'`,
        `drawtext=textfile=${filterPath(titleFile)}:fontfile=${filterPath(fontFile)}:fontsize=44:fontcolor=0x121212:x=130:y=800:enable='${enable}'`,
      );
      for (const [i, value] of chart.values.entries()) {
        const barWidth = Math.max(24, Math.round((Math.abs(value) / max) * 520));
        const y = 900 + i * 130;
        const labelFile = await textFile(`${c.id}-${i}`, `${chart.labels[i] ?? ""}  ${value}${chart.unit ?? ""}`);
        filters.push(
          `drawtext=textfile=${filterPath(labelFile)}:fontfile=${filterPath(fontFile)}:fontsize=34:fontcolor=0x3B556D:x=130:y=${y}:enable='${enable}'`,
          `drawbox=x=400:y=${y + 42}:w=${barWidth}:h=54:color=0xA9321B:t=fill:enable='${enable}'`,
        );
      }
      continue;
    }
    if (c.type === "source-card" && c.sourceCard) {
      const cardFile = await textFile(`${c.id}`, `${c.sourceCard.label}\n${c.sourceCard.publisher}\n${c.sourceCard.title}`);
      filters.push(
        `drawbox=x=90:y=1120:w=900:h=300:color=0xFFFDF7:t=fill:enable='${enable}'`,
        `drawbox=x=90:y=1120:w=14:h=300:color=0xA9321B:t=fill:enable='${enable}'`,
        `drawtext=textfile=${filterPath(cardFile)}:fontfile=${filterPath(fontFile)}:fontsize=36:fontcolor=0x121212:x=140:y=1170:line_spacing=14:enable='${enable}'`,
      );
      continue;
    }
    const fontSize = c.type === "hook" ? 82 : c.type === "payoff" ? 66 : 60;
    const y = c.type === "hook" ? 300 : c.type === "payoff" ? 780 : 520;
    const bodyFile = await textFile(c.id, c.text ?? c.type);
    filters.push(
      `drawtext=textfile=${filterPath(bodyFile)}:fontfile=${filterPath(fontFile)}:fontsize=${fontSize}:fontcolor=0x121212:x=(w-text_w)/2:y=${y}:line_spacing=16:enable='${enable}'`,
    );
    const captionFile = await textFile(`${c.id}-caption`, (c.text ?? c.type).replace(/\n/g, " ").slice(0, 88));
    filters.push(
      `drawtext=textfile=${filterPath(captionFile)}:fontfile=${filterPath(fontFile)}:fontsize=38:fontcolor=0x3B556D:x=(w-text_w)/2:y=1440:enable='${enable}'`,
    );
  }

  const out = path.join(projectRoot, "output", "final.mp4");
  await mkdir(path.dirname(out), { recursive: true });
  const filter = `${filters.join(",")},format=yuv420p[v]`;
  await run(ffmpegPath, [
    "-y",
    "-f",
    "lavfi",
    "-i",
    `color=c=0xF5F1E8:s=1080x1920:r=30:d=${episode.durationMs / 1000}`,
    "-f",
    "lavfi",
    "-i",
    "anullsrc=channel_layout=stereo:sample_rate=48000",
    "-filter_complex",
    `[0:v]${filter}`,
    "-map",
    "[v]",
    "-map",
    "1:a",
    "-t",
    String(episode.durationMs / 1000),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "23",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    out,
  ]);
  await run(ffmpegPath, ["-y", "-ss", "1", "-i", out, "-frames:v", "1", path.join(projectRoot, "output", "cover.png")]);
  void theme;
}

async function probe(ffprobePath: string, file: string): Promise<{ width: number; height: number; fps: number; durationMs: number; videoCodec: string; audioCodec: string }> {
  const raw = await run(ffprobePath, ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", file]);
  const parsed = JSON.parse(raw) as {
    streams?: Array<{ codec_type?: string; codec_name?: string; width?: number; height?: number; avg_frame_rate?: string; duration?: string }>;
    format?: { duration?: string };
  };
  const video = parsed.streams?.find((s) => s.codec_type === "video");
  const audio = parsed.streams?.find((s) => s.codec_type === "audio");
  const [num, den] = (video?.avg_frame_rate ?? "30/1").split("/").map(Number);
  return {
    width: video?.width ?? 1080,
    height: video?.height ?? 1920,
    fps: den ? Math.round((num / den) * 100) / 100 : 30,
    durationMs: Math.round(Number(parsed.format?.duration ?? video?.duration ?? 0) * 1000),
    videoCodec: video?.codec_name ?? "h264",
    audioCodec: audio?.codec_name ?? "aac",
  };
}

async function sha256File(file: string): Promise<string> {
  const hash = createHash("sha256");
  hash.update(await readFile(file));
  return hash.digest("hex");
}

async function renderOne(
  episode: FixtureEpisode,
  configs: Awaited<ReturnType<typeof loadV3Configs>>,
  ffmpegPath: string,
  ffprobePath: string,
  root: string,
  allowFixture: boolean,
): Promise<void> {
  const format = configs.formats.formats[episode.format];
  const projectRoot = path.join(root, "projects", episode.projectId);
  if (!episode.projectId.startsWith("fixture-v3-")) throw new Error("Refusing to clean a non-fixture project");
  await rm(projectRoot, { recursive: true, force: true });
  for (const dir of ["claims", "script", "narration", "captions", "storyboard", "assets", "previews", "output", "temp", "logs"]) {
    await mkdir(path.join(projectRoot, dir), { recursive: true });
  }

  const now = new Date().toISOString();
  const initial = {
    schemaVersion: "1.0" as const,
    projectId: episode.projectId,
    title: episode.title,
    state: "CLAIMS_DRAFT" as const,
    createdAt: now,
    updatedAt: now,
    language: "en",
    locale: "en-US",
    factual: true,
    currentArtifacts: {},
    approvals: [],
    fixture: true,
    format: episode.format,
    v3: { themeId: configs.theme.id },
  };
  await writeJsonAtomic(path.join(projectRoot, "project.json"), initial);
  await writeJsonAtomic(path.join(projectRoot, "project.json.bak"), initial);

  const ledger = fixtureLedger(episode);
  await writeJsonAtomic(path.join(projectRoot, "claims", "claim-ledger.json"), ledger);
  await approveClaims(projectRoot, episode.decisions);

  const script = scriptFor(episode);
  const scriptJson = `${JSON.stringify(script, null, 2)}\n`;
  await writeFileAtomic(path.join(projectRoot, "script", "script-v2.json"), scriptJson);
  const captions = captionTrack(episode, script);
  await writeJsonAtomic(path.join(projectRoot, "captions", "captions.json"), captions);
  const narration = buildNarrationPlan(script, format, configs.pronunciations);
  await writeJsonAtomic(path.join(projectRoot, "narration", "narration-plan.json"), narration);
  const storyboard: StoryboardVersionV2 = {
    schemaVersion: "2.0",
    version: 1,
    format: episode.format,
    themeId: "evidence-office",
    durationMs: episode.durationMs,
    captionSha256: sha256Buffer(`${JSON.stringify(captions, null, 2)}\n`),
    narrationSha256: sha256Buffer(`${JSON.stringify(script, null, 2)}\n`),
    components: episode.components,
    fixture: true,
  };
  await writeJsonAtomic(path.join(projectRoot, "storyboard", "storyboard-v2.json"), storyboard);

  const approval = JSON.parse(await readFile(path.join(projectRoot, "claims", "claim-approval.json"), "utf8")) as Parameters<typeof claimUseGuard>[0]["approval"];
  const findings: RiskFinding[] = [
    ...numberGuard(script.spokenText, ledger.claims),
    ...claimUseGuard({
      scriptClaims: script.claims,
      ledger,
      approval,
      ledgerSha256: claimLedgerSha256(ledger),
    }),
    ...wordingGuard(script.spokenText),
    ...bannedPhraseGuard(script.spokenText, configs.channel.bannedPhrases),
    ...wpmGuard(script.spokenText, episode.durationMs, format),
    ...validateThemeLayout(configs.theme),
    ...contrastValidator(configs.theme.contrastPairs, configs.theme.palette),
    ...sourceCardGuard({
      claims: ledger.claims,
      usedClaimIds: script.claims.map((c) => c.claimId),
      sourceCards: episode.components.flatMap((c) =>
        c.sourceCard ? [{ claimId: c.sourceCard.claimId, sourceId: c.sourceCard.sourceId, durationMs: c.sourceCard.durationMs }] : [],
      ),
      minimumMs: configs.channel.disclosure.minimumSourceCardMs,
    }),
  ];

  for (const kind of ["hook", "body", "caption", "source-card"] as const) {
    findings.push(...safeZoneValidator(componentBoxes(kind, configs.theme.safeZones), configs.theme.safeZones));
  }

  const disclosure = disclosureDecision({
    text: script.spokenText,
    hasNumbers: ledger.claims.some((c) => c.usedInScript && c.numbers.length > 0),
    syntheticVoice: true,
    aiAssisted: true,
    sponsored: false,
    labels: {
      aiAssistance: configs.channel.disclosure.aiAssistanceLabel,
      syntheticVoice: configs.channel.disclosure.syntheticVoiceLabel,
      sponsorship: configs.channel.disclosure.sponsorshipLabel,
    },
  });
  findings.push(...disclosure.findings);

  const history = await loadHistory(root);
  const prior = history.filter((h) => h.episodeId !== episode.projectId);
  const candidate: VariationEntry = {
    format: episode.format,
    hookLayout: episode.hookLayout,
    chartType: episode.components.find((c) => c.chart)?.chart?.type,
  };
  findings.push(...variationGuard(prior, candidate, configs.channel.variation));

  const fixture = fixtureGuard({ fixture: true, allowFixture });
  findings.push(...fixture.findings);
  if (!fixture.allowed) {
    throw new Error(`Fixture package refused. Pass without --no-allow-fixture to render QA fixtures.\n${FIXTURE_WATERMARK}`);
  }
  if (findings.some((f) => f.severity === "error")) {
    throw new Error(`Guards failed for fixture ${episode.id}:\n${findings.filter((f) => f.severity === "error").map((f) => `- ${f.code}: ${f.message}`).join("\n")}`);
  }

  console.log(`[${episode.id}] rendering ${episode.durationMs / 1000}s ${episode.format} fixture...`);
  await renderEpisode(ffmpegPath, projectRoot, episode, configs.theme);
  await writeFileAtomic(path.join(projectRoot, "output", "final.srt"), srtFor(episode));
  await writeFileAtomic(path.join(projectRoot, "output", "transcript.txt"), `${script.spokenText}\n`);
  await writeJsonAtomic(path.join(projectRoot, "narration", "captions.json"), captions);

  const info = await probe(ffprobePath, path.join(projectRoot, "output", "final.mp4"));
  const checksum = await sha256File(path.join(projectRoot, "output", "final.mp4"));
  const qc: QCReport = {
    schemaVersion: "1.0",
    passed: info.width === 1080 && info.height === 1920,
    findings: [
      { code: "FIXTURE_SAMPLE", severity: "warning", message: `${FIXTURE_WATERMARK} — illustrative data only.` },
      ...findings.filter((f) => f.severity === "warning").map((f) => ({ code: f.code, severity: "warning" as const, message: f.message })),
    ],
    width: info.width,
    height: info.height,
    fps: info.fps,
    durationMs: info.durationMs,
    videoCodec: info.videoCodec,
    audioCodec: info.audioCodec,
    pixelFormat: "yuv420p",
    checksum,
  };

  const ledgerAssets = {
    schemaVersion: "1.0" as const,
    assets: [
      {
        id: "asset-theme-background",
        kind: "generated" as const,
        path: "generated/evidence-office/paper",
        sha256: sha256Buffer(JSON.stringify(configs.theme)),
        source: "theme:evidence-office",
        license: "internal-generated",
        retrievedAt: now,
      },
      {
        id: "asset-font-inter",
        kind: "font" as const,
        path: "theme/fonts/Inter",
        sha256: sha256Buffer("Inter:3.0.0"),
        source: "bundled font manifest",
        license: "SIL Open Font License 1.1",
        retrievedAt: now,
      },
    ],
  };

  const sources = ledger.claims
    .filter((c) => c.usedInScript)
    .flatMap((c) => c.sources.map((s) => ({ claimId: c.id, publisher: s.publisher, title: s.title, url: s.url })));
  const publish: PublishPack = {
    schemaVersion: "1.0",
    episodeId: episode.projectId,
    title: episode.title,
    format: episode.format,
    fixture: true,
    doNotPublish: true,
    caption: episode.caption,
    hashtags: episode.hashtags,
    disclosures: disclosure.labels,
    sources,
    artifacts: {
      final: "output/final.mp4",
      captions: "output/final.srt",
      cover: "output/cover.png",
      transcript: "output/transcript.txt",
      credits: "output/credits.md",
      ledger: "output/asset-ledger.json",
      compliance: "output/compliance-checklist.md",
      manifest: "output/manifest.json",
      qc: "output/qc-report.json",
    },
    createdAt: now,
  };

  const manifest = {
    schemaVersion: "3.0",
    episodeId: episode.projectId,
    title: episode.title,
    format: episode.format,
    themeId: configs.theme.id,
    fixture: true,
    watermark: FIXTURE_WATERMARK,
    output: { width: 1080, height: 1920, fps: 30, durationMs: info.durationMs, videoCodec: "h264", audioCodec: "aac" },
    narrationPlan: "narration/narration-plan.json",
    captions: "captions/captions.json",
    storyboard: "storyboard/storyboard-v2.json",
    claims: "claims/claim-ledger.json",
    scenes: episode.components.map((c) => ({
      id: c.id,
      type: c.type,
      startMs: c.startMs,
      endMs: c.endMs,
      layout: c.layout,
      text: c.text,
      claimIds: c.claimIds ?? [],
    })),
  };

  await writePackage({
    projectRoot,
    publish,
    qc,
    manifest,
    ledger: ledgerAssets,
    findings,
    fixture: true,
    allowFixture,
    credits: ["Fixture render for QA only. All statistics are illustrative and must not be published."],
  });

  const record = await loadProject(projectRoot);
  const packaged = {
    ...record,
    state: "PACKAGED" as const,
    fixture: true,
    format: episode.format,
    v3: {
      claimLedgerPath: "claims/claim-ledger.json",
      claimApprovalPath: "claims/claim-approval.json",
      publishPackPath: "output/publish-pack.json",
      themeId: configs.theme.id,
    },
    updatedAt: new Date().toISOString(),
  };
  await writeJsonAtomic(path.join(projectRoot, "project.json"), packaged);
  await writeJsonAtomic(path.join(projectRoot, "project.json.bak"), packaged);

  await saveHistory(root, [...prior, { episodeId: episode.projectId, format: episode.format, hookLayout: episode.hookLayout, chartType: candidate.chartType }]);
  console.log(`[${episode.id}] package ready: ${path.join(projectRoot, "output")}`);
  console.log(`[${episode.id}] ${FIXTURE_WATERMARK}`);
}

async function loadHistory(root: string): Promise<Array<VariationEntry & { episodeId: string }>> {
  try {
    const raw = JSON.parse(await readFile(path.join(root, "samples", "history.json"), "utf8")) as { entries?: Array<VariationEntry & { episodeId: string }> };
    return raw.entries ?? [];
  } catch {
    return [];
  }
}

async function saveHistory(root: string, entries: Array<VariationEntry & { episodeId: string }>): Promise<void> {
  await writeJsonAtomic(path.join(root, "samples", "history.json"), { schemaVersion: "1.0", entries });
}

async function main(): Promise<void> {
  const episodes = selectedEpisodes();
  const allowFixture = !has("--no-allow-fixture") && !positionalArgs().includes("no-allow-fixture");
  const configs = await loadV3Configs(repoRoot);
  const app = await loadAppConfig(arg("--root"));
  for (const episode of episodes) {
    await renderOne(episode, configs, app.ffmpegPath, app.ffprobePath, app.root, allowFixture);
  }
  console.log(`Rendered ${episodes.length} fixture episode(s). Nothing was uploaded.`);
}

void main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
