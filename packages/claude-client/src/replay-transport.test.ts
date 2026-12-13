import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ClaudeError } from "./errors.js";
import { createMockTransport, jsonResponse } from "./mock-transport.js";
import { createReplayTransport, replayDirFromEnv, replayKey, resolveReplayMode } from "./replay-transport.js";
import type { ClaudeRequest } from "./types.js";

const req: ClaudeRequest = {
  model: "claude-test",
  system: "system",
  user: "user",
  maxTokens: 512,
  outputSchema: { type: "object" },
};

let temp: string | undefined;
afterEach(async () => {
  if (temp) await rm(temp, { recursive: true, force: true });
  temp = undefined;
});

describe("LLM replay transport", () => {
  it("records a live response and replays it without calling the live transport", async () => {
    temp = await mkdtemp(path.join(os.tmpdir(), "llm-replay-"));
    let liveCalls = 0;
    const live = createMockTransport(() => {
      liveCalls++;
      return jsonResponse("claude-test", { ok: true });
    });
    const recorder = createReplayTransport({ mode: "record", dir: temp, live });
    const recorded = await recorder.messages(req);
    expect(recorded.text).toBe('{"ok":true}');

    const replay = createReplayTransport({ mode: "replay", dir: temp });
    const replayed = await replay.messages(req);
    expect(replayed.text).toBe(recorded.text);
    expect(replayed.usage).toEqual(recorded.usage);
    expect(liveCalls).toBe(1);
  });

  it("fails closed when a recording is missing", async () => {
    temp = await mkdtemp(path.join(os.tmpdir(), "llm-replay-"));
    const replay = createReplayTransport({ mode: "replay", dir: temp });
    await expect(replay.messages(req)).rejects.toMatchObject({ code: "replay_missing" });
  });

  it("uses a stable key independent of object key order", () => {
    const a = replayKey({ ...req, outputSchema: { type: "object", required: ["x"] } });
    const b = replayKey({ ...req, outputSchema: { required: ["x"], type: "object" } });
    expect(a).toBe(b);
  });

  it("changes the key when the model or prompt changes", () => {
    expect(replayKey(req)).not.toBe(replayKey({ ...req, model: "other" }));
    expect(replayKey(req)).not.toBe(replayKey({ ...req, user: "other" }));
  });

  it("counts tokens heuristically in replay mode", async () => {
    temp = await mkdtemp(path.join(os.tmpdir(), "llm-replay-"));
    const replay = createReplayTransport({ mode: "replay", dir: temp });
    const counted = await replay.countTokens!({ model: req.model, system: "a", user: "b" });
    expect(counted.inputTokens).toBeGreaterThan(0);
  });

  it("does not construct a recorder without a live transport", () => {
    expect(() => createReplayTransport({ mode: "record", dir: "x" })).toThrow(/live transport/);
  });

  it("throws a ClaudeError for a malformed recording", async () => {
    temp = await mkdtemp(path.join(os.tmpdir(), "llm-replay-"));
    const key = replayKey(req);
    const { writeFile, mkdir } = await import("node:fs/promises");
    await mkdir(temp, { recursive: true });
    await writeFile(path.join(temp, `${key}.json`), '{"response":{"text":3}}', "utf8");
    const replay = createReplayTransport({ mode: "replay", dir: temp });
    await expect(replay.messages(req)).rejects.toBeInstanceOf(ClaudeError);
  });

  it("reads LLM_MODE and LLM_REPLAY_DIR", () => {
    expect(resolveReplayMode({ LLM_MODE: "replay" } as NodeJS.ProcessEnv)).toBe("replay");
    expect(resolveReplayMode({ LLM_MODE: "record" } as NodeJS.ProcessEnv)).toBe("record");
    expect(resolveReplayMode({} as NodeJS.ProcessEnv)).toBeUndefined();
    expect(replayDirFromEnv("C:/repo", { LLM_REPLAY_DIR: "C:/tmp/r" } as NodeJS.ProcessEnv)).toBe(path.resolve("C:/tmp/r"));
  });
});
