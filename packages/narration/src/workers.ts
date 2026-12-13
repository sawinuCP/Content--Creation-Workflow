import { spawnSync } from "node:child_process";
import path from "node:path";
import { repoRootFromHere } from "@content-workflow/local-storage";

export type WorkerResult = Record<string, unknown>;

export function runPythonWorker(scriptRel: string, payload: unknown, pythonPath = "python"): WorkerResult {
  const script = path.join(repoRootFromHere(), scriptRel);
  const result = spawnSync(pythonPath, [script], {
    input: JSON.stringify(payload),
    encoding: "utf8",
    env: { ...process.env },
  });
  if (result.error) throw result.error;
  const parsed = JSON.parse(result.stdout || "{}") as WorkerResult;
  if (result.status !== 0 || parsed.status === "error") {
    throw new Error(String(parsed.code ?? parsed.message ?? result.stderr ?? "worker failed"));
  }
  return parsed;
}

export function synthesizeChunk(opts: {
  pythonPath: string;
  text: string;
  voice: string;
  speed: number;
  outputPath: string;
  language: string;
  voiceKind?: "synthetic-catalog" | "cloned";
  consentPath?: string;
  ffmpegPath?: string;
}): WorkerResult {
  return runPythonWorker(
    "python/tts-worker/worker.py",
    {
      op: "synthesize",
      text: opts.text,
      voice: opts.voice,
      speed: opts.speed,
      outputPath: opts.outputPath,
      language: opts.language,
      voiceKind: opts.voiceKind ?? "synthetic-catalog",
      consentPath: opts.consentPath,
      ffmpegPath: opts.ffmpegPath ?? "ffmpeg",
    },
    opts.pythonPath,
  );
}

export function alignChunks(opts: {
  pythonPath: string;
  chunks: Array<{ text: string; startMs: number; endMs: number }>;
  wavPath?: string;
  ffmpegPath?: string;
}): WorkerResult {
  return runPythonWorker(
    "python/alignment-worker/worker.py",
    {
      op: "align",
      chunks: opts.chunks,
      wavPath: opts.wavPath,
      ffmpegPath: opts.ffmpegPath ?? "ffmpeg",
    },
    opts.pythonPath,
  );
}
