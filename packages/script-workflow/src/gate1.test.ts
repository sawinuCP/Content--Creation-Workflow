import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { writeInitialProject } from "@content-workflow/local-storage";
import { approveArtifact, recordArtifact, WorkflowError } from "@content-workflow/workflow-engine";
import { importSource } from "./sources.js";
import { estimateDurationMs, wordCount } from "./audition.js";

function spoken(words: number): string {
  return Array.from({ length: words }, (_, i) => `word${i}`).join(" ");
}

describe("duration estimate", () => {
  it("maps 150 words at 150wpm to about 60s", () => {
    expect(wordCount(spoken(150))).toBe(150);
    expect(estimateDurationMs(spoken(150))).toBe(60000);
  });
});

describe("gate 1", () => {
  it("blocks script approval without a measured audition", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-g1-"));
    const created = await writeInitialProject({ root, projectId: "g1", title: "Gate", factual: false });
    const brief = {
      ...created.brief,
      message: "m",
      audience: "a",
      objective: "o",
      cta: "c",
      tone: "direct",
    };
    const briefJson = `${JSON.stringify(brief, null, 2)}\n`;
    await writeFile(path.join(created.projectRoot, created.record.currentArtifacts.brief!.path), briefJson);
    await recordArtifact(created.projectRoot, "brief", created.record.currentArtifacts.brief!.path, 1, briefJson);
    await approveArtifact(created.projectRoot, "brief");

    const script = {
      schemaVersion: "1.0",
      version: 1,
      treatmentTitle: "t",
      spokenText: spoken(130),
      beats: [
        { id: "1", purpose: "hook", text: "a" },
        { id: "2", purpose: "context", text: "b" },
        { id: "3", purpose: "progression", text: "c" },
        { id: "4", purpose: "progression", text: "d" },
        { id: "5", purpose: "payoff", text: "e" },
        { id: "6", purpose: "close", text: "f" },
      ],
      claims: [],
    };
    const json = `${JSON.stringify(script, null, 2)}\n`;
    await writeFile(path.join(created.projectRoot, "script", "script-v001.json"), json);
    const { loadProject, transitionTo } = await import("@content-workflow/workflow-engine");
    let rec = await loadProject(created.projectRoot);
    if (rec.state === "BRIEF_APPROVED") {
      rec = await transitionTo(created.projectRoot, "CLAIMS_DRAFT");
      rec = await transitionTo(created.projectRoot, "CLAIMS_VERIFIED");
      rec = await transitionTo(created.projectRoot, "SCRIPT_DRAFT");
    }
    await recordArtifact(created.projectRoot, "script", "script/script-v001.json", 1, json);
    await expect(approveArtifact(created.projectRoot, "script")).rejects.toBeInstanceOf(WorkflowError);
  });

  it("rejects unknown evidence ids", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-ev-"));
    const created = await writeInitialProject({ root, projectId: "ev", title: "Ev", factual: true });
    await importSource(created.projectRoot, { title: "Doc", body: "Kokoro is 82 million parameters." });
    const { validateClaims, readResearchIndex } = await import("@content-workflow/workflow-engine");
    const research = await readResearchIndex(created.projectRoot);
    const errors = validateClaims(
      {
        schemaVersion: "1.0",
        version: 1,
        treatmentTitle: "t",
        spokenText: "x",
        beats: [],
        claims: [{ claimId: "c1", text: "invented", evidenceIds: ["nope"] }],
      },
      research,
      true,
    );
    expect(errors.join(" ")).toMatch(/unknown evidence/);
  });

  it("blocks approval when measured duration is too long", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-long-"));
    const created = await writeInitialProject({ root, projectId: "long", title: "Long", factual: false });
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
    const { transitionTo } = await import("@content-workflow/workflow-engine");
    await transitionTo(created.projectRoot, "CLAIMS_DRAFT");
    await transitionTo(created.projectRoot, "CLAIMS_VERIFIED");
    await transitionTo(created.projectRoot, "SCRIPT_DRAFT");
    const script = {
      schemaVersion: "1.0",
      version: 1,
      treatmentTitle: "overrun",
      spokenText: spoken(250),
      beats: [
        { id: "1", purpose: "hook", text: "a" },
        { id: "2", purpose: "context", text: "b" },
        { id: "3", purpose: "progression", text: "c" },
        { id: "4", purpose: "progression", text: "d" },
        { id: "5", purpose: "payoff", text: "e" },
        { id: "6", purpose: "close", text: "f" },
      ],
      claims: [],
    };
    const json = `${JSON.stringify(script, null, 2)}\n`;
    await writeFile(path.join(created.projectRoot, "script", "script-v001.json"), json);
    await recordArtifact(created.projectRoot, "script", "script/script-v001.json", 1, json);
    const { produceAudition } = await import("./audition.js");
    await produceAudition(created.projectRoot, { ffmpegPath: "ffmpeg", ffprobePath: "ffprobe" });
    await expect(approveArtifact(created.projectRoot, "script")).rejects.toThrow(/outside/i);
  });
});
