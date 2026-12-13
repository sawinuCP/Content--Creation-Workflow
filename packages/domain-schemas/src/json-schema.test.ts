import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { validateJson, type JsonSchema } from "./json-schema.js";

const jsonDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "json");

async function loadSchema(name: string): Promise<JsonSchema> {
  return JSON.parse(await readFile(path.join(jsonDir, name), "utf8")) as JsonSchema;
}

describe("versioned JSON schemas", () => {
  it("accepts representative local artifacts and rejects missing required fields", async () => {
    const briefSchema = await loadSchema("creative-brief.json");
    const brief = {
      schemaVersion: "1.0",
      version: 1,
      idea: "x",
      message: "m",
      audience: "a",
      objective: "o",
      cta: "c",
      targetDurationMs: 60000,
      language: "en",
      factual: false,
      tone: "direct",
    };
    expect(validateJson(brief, briefSchema)).toEqual([]);
    expect(validateJson({ schemaVersion: "1.0" }, briefSchema).join(" ")).toMatch(/missing/);

    const manifestSchema = await loadSchema("production-manifest.json");
    const manifest = {
      schemaVersion: "1.1",
      projectId: "p",
      output: {
        width: 1080,
        height: 1920,
        fps: 30,
        durationMs: 2000,
        videoCodec: "h264",
        audioCodec: "aac",
        path: "output/final.mp4",
      },
      audio: {},
      captions: {},
      scenes: [{ id: "s1" }],
    };
    expect(validateJson(manifest, manifestSchema)).toEqual([]);
    expect(validateJson({ ...manifest, schemaVersion: "1.0" }, manifestSchema).join(" ")).toMatch(/const/);

    const qcSchema = await loadSchema("qc-report.json");
    expect(validateJson({ schemaVersion: "1.0", passed: true, findings: [] }, qcSchema)).toEqual([]);

    const renderSchema = await loadSchema("render-report.json");
    expect(
      validateJson(
        {
          schemaVersion: "1.0",
          mode: "preview",
          compositor: "ffmpeg-filtergraph",
          ffmpegVersion: "n",
          width: 540,
          height: 960,
          fps: 30,
          durationMs: 10000,
          stages: ["qc"],
        },
        renderSchema,
      ),
    ).toEqual([]);
  });
});
