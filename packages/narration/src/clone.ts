import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import type { VoiceConsent } from "@content-workflow/domain-schemas";
import { loadFeatureFlags } from "@content-workflow/local-storage";
import { runPythonWorker } from "./workers.js";

export async function writeConsent(projectRoot: string, consent: VoiceConsent): Promise<string> {
  const rel = "narration/voice-consent.json";
  await mkdir(path.join(projectRoot, "narration"), { recursive: true });
  await writeFile(path.join(projectRoot, rel), `${JSON.stringify(consent, null, 2)}\n`, "utf8");
  return rel;
}

export async function cloneSpeaker(opts: {
  pythonPath: string;
  projectRoot: string;
  consentPath: string;
}): Promise<Record<string, unknown>> {
  if (!(await loadFeatureFlags()).openVoiceV2) {
    throw new Error("OPENVOICE_DISABLED");
  }
  const outputPath = path.join(opts.projectRoot, "narration", "cloned-speaker.wav");
  return runPythonWorker(
    "python/tts-worker/worker.py",
    {
      op: "clone",
      consentPath: path.join(opts.projectRoot, opts.consentPath),
      outputPath,
    },
    opts.pythonPath,
  );
}

export async function deleteClonedVoice(opts: {
  pythonPath: string;
  projectRoot: string;
}): Promise<Record<string, unknown>> {
  const result = runPythonWorker(
    "python/tts-worker/worker.py",
    {
      op: "delete-clone",
      outputPath: path.join(opts.projectRoot, "narration", "cloned-speaker.wav"),
      consentPath: path.join(opts.projectRoot, "narration", "voice-consent.json"),
    },
    opts.pythonPath,
  );
  for (const extra of ["narration/cloned-speaker.wav", "narration/voice-consent.json"]) {
    await unlink(path.join(opts.projectRoot, extra)).catch(() => undefined);
  }
  return result;
}
