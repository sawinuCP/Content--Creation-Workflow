import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeInitialProject, writeJsonAtomic } from "@content-workflow/local-storage";
import { approveArtifact, loadProject, recordArtifact, transitionTo } from "@content-workflow/workflow-engine";
import { isAllowedForward } from "@content-workflow/domain-schemas";
import { chunkHash } from "./text.js";
import { finalizeNarration } from "./pipeline.js";
import { synthesizeChunk } from "./workers.js";

const cfg = { ffmpegPath: "ffmpeg", ffprobePath: "ffprobe", pythonPath: "python" };

async function approvedScriptProject(spoken: string) {
  const root = await mkdtemp(path.join(os.tmpdir(), "cw-nar-"));
  const created = await writeInitialProject({ root, projectId: "nar", title: "Nar", factual: false });
  const brief = {
    ...created.brief,
    message: "m",
    audience: "a",
    objective: "o",
    cta: "c",
    tone: "direct",
    targetDurationMs: 52000,
  };
  const briefJson = `${JSON.stringify(brief, null, 2)}\n`;
  await writeFile(path.join(created.projectRoot, created.record.currentArtifacts.brief!.path), briefJson);
  await recordArtifact(created.projectRoot, "brief", created.record.currentArtifacts.brief!.path, 1, briefJson);
  await approveArtifact(created.projectRoot, "brief");
  if (await isAllowedForward("BRIEF_APPROVED", "CLAIMS_DRAFT")) {
    await transitionTo(created.projectRoot, "CLAIMS_DRAFT");
    await transitionTo(created.projectRoot, "CLAIMS_VERIFIED");
  }
  await transitionTo(created.projectRoot, "SCRIPT_DRAFT");
  const script = {
    schemaVersion: "1.0",
    version: 1,
    treatmentTitle: "t",
    spokenText: spoken,
    beats: [
      { id: "1", purpose: "hook", text: "a" },
      { id: "2", purpose: "context", text: "b" },
      { id: "3", purpose: "progression", text: "c" },
      { id: "4", purpose: "progression", text: "d" },
      { id: "5", purpose: "payoff", text: "e" },
      { id: "6", purpose: "close", text: "f" },
    ],
    claims: [],
    measuredAuditionMs: 52000,
  };
  const json = `${JSON.stringify(script, null, 2)}\n`;
  await mkdir(path.join(created.projectRoot, "script"), { recursive: true });
  await writeFile(path.join(created.projectRoot, "script", "script-v001.json"), json);
  await recordArtifact(created.projectRoot, "script", "script/script-v001.json", 1, json);
  await writeJsonAtomic(path.join(created.projectRoot, "narration", "audition-v001.json"), {
    scriptSha256: (await loadProject(created.projectRoot)).currentArtifacts.script?.sha256,
    wavPath: "narration/audition-v001.wav",
    engine: "ffmpeg-placeholder",
  });
  await approveArtifact(created.projectRoot, "script", {
    gate1: { minMs: 1000, maxMs: 120000, toleranceMs: 120000 },
  });
  return created.projectRoot;
}

describe("narration pipeline", () => {
  it("reaches CAPTIONS_READY on CPU without GPU and does not allow storyboard before captions", async () => {
    const projectRoot = await approvedScriptProject("Hello world. This is a second sentence for chunks.");
    expect(isAllowedForward("SCRIPT_APPROVED", "STORYBOARD_DRAFT")).toBe(false);
    expect(isAllowedForward("CAPTIONS_READY", "STORYBOARD_DRAFT")).toBe(true);
    const result = await finalizeNarration(projectRoot, cfg);
    const rec = await loadProject(projectRoot);
    expect(rec.state).toBe("CAPTIONS_READY");
    expect(result.narration.modelId).toBe("placeholder-sine");
    expect(result.captions.words.length).toBeGreaterThan(3);
    expect(result.captions.pages.length).toBeGreaterThan(0);
    expect(result.narration.chunks.length).toBeGreaterThanOrEqual(2);
  }, 240_000);

  it("reuses a cached chunk when only the second sentence changes", async () => {
    const projectRoot = await approvedScriptProject("Alpha sentence one. Bravo sentence two.");
    const first = await finalizeNarration(projectRoot, cfg);
    const kept = first.narration.chunks[0];
    const script = JSON.parse(await (await import("node:fs/promises")).readFile(path.join(projectRoot, "script/script-v001.json"), "utf8"));
    script.spokenText = "Alpha sentence one. Charlie sentence three.";
    const json = `${JSON.stringify(script, null, 2)}\n`;
    await writeFile(path.join(projectRoot, "script/script-v001.json"), json);
    await recordArtifact(projectRoot, "script", "script/script-v001.json", 1, json);
    const second = await finalizeNarration(projectRoot, cfg);
    expect(second.narration.chunks[0].hash).toBe(kept.hash);
    expect(second.narration.chunks[0].cached).toBe(true);
    expect(second.narration.chunks[1].hash).not.toBe(first.narration.chunks[1].hash);
    expect(second.narration.chunks[1].cached).toBe(false);
  }, 420_000);

  it("writes cache files so a retry can skip completed chunks", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "cw-cache-"));
    await mkdir(path.join(dir, "narration", "cache"), { recursive: true });
    const hash = chunkHash("placeholder-sine", "0.1.0", "af_heart", 1, "Only chunk");
    const wav = path.join(dir, "narration", "cache", `${hash}.wav`);
    synthesizeChunk({
      pythonPath: "python",
      text: "Only chunk",
      voice: "af_heart",
      speed: 1,
      outputPath: wav,
      language: "en",
    });
    const again = synthesizeChunk({
      pythonPath: "python",
      text: "Only chunk",
      voice: "af_heart",
      speed: 1,
      outputPath: wav,
      language: "en",
    });
    expect(again.status).toBe("ok");
  });
});
