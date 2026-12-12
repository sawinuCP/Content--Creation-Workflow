import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { ClaudeError } from "./errors.js";
import { heuristicInputTokens } from "./pricing.js";
import type { ClaudeRequest, ClaudeResponse, ClaudeTransport, CountTokensResult } from "./types.js";

export type ReplayMode = "record" | "replay";

export type ReplayTransportOptions = {
  mode: ReplayMode;
  dir: string;
  /** Required in record mode; never called in replay mode. */
  live?: ClaudeTransport;
};

function stable(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(",")}}`;
}

export function replayKey(req: Pick<ClaudeRequest, "model" | "system" | "user" | "maxTokens" | "outputSchema" | "tools">): string {
  const payload = stable({
    model: req.model,
    system: req.system,
    user: req.user,
    maxTokens: req.maxTokens ?? null,
    outputSchema: req.outputSchema ?? null,
    tools: req.tools ?? null,
  });
  return createHash("sha256").update(payload).digest("hex");
}

function replayPath(dir: string, key: string): string {
  return path.join(dir, `${key}.json`);
}

export function createReplayTransport(opts: ReplayTransportOptions): ClaudeTransport {
  if (opts.mode === "record" && !opts.live) {
    throw new Error("Record mode requires a live transport");
  }
  return {
    async messages(req: ClaudeRequest): Promise<ClaudeResponse> {
      if (req.signal?.aborted) throw new ClaudeError("cancelled", "Claude request was cancelled", false);
      const key = replayKey(req);
      const file = replayPath(opts.dir, key);
      if (opts.mode === "record") {
        const response = await opts.live!.messages(req);
        await mkdir(opts.dir, { recursive: true });
        await writeFile(file, `${JSON.stringify({ key, request: { model: req.model }, response }, null, 2)}\n`, "utf8");
        return response;
      }
      let raw: string;
      try {
        raw = await readFile(file, "utf8");
      } catch {
        throw new ClaudeError(
          "replay_missing",
          `No recorded Claude response for request ${key.slice(0, 12)} in ${opts.dir}. Re-record with LLM_MODE=record.`,
          false,
        );
      }
      const parsed = JSON.parse(raw) as { response?: ClaudeResponse };
      if (!parsed.response || typeof parsed.response.text !== "string") {
        throw new ClaudeError("replay_invalid", `Recorded response ${key} is malformed.`, false);
      }
      return parsed.response;
    },
    async countTokens(req): Promise<CountTokensResult> {
      if (opts.mode === "record" && opts.live?.countTokens) return opts.live.countTokens(req);
      return { inputTokens: heuristicInputTokens(`${req.system}\n${req.user}`) };
    },
  };
}

export function resolveReplayMode(env: NodeJS.ProcessEnv = process.env): ReplayMode | undefined {
  const value = env.LLM_MODE?.toLowerCase();
  if (value === "record") return "record";
  if (value === "replay") return "replay";
  return undefined;
}

export function replayDirFromEnv(repoRoot: string, env: NodeJS.ProcessEnv = process.env): string {
  return path.resolve(env.LLM_REPLAY_DIR ?? path.join(repoRoot, "tests", "fixtures", "llm-replay"));
}
