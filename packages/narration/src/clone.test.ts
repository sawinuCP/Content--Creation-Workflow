import { mkdir, mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { access } from "node:fs/promises";
import { cloneSpeaker, deleteClonedVoice, writeConsent } from "./clone.js";

afterEach(() => {
  delete process.env.CONTENT_WORKFLOW_OPENVOICE;
});

describe("openvoice clone stub", () => {
  it("refuses to clone when the flag is off", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-clone-"));
    await expect(cloneSpeaker({ pythonPath: "python", projectRoot: root, consentPath: "x" })).rejects.toThrow(
      /OPENVOICE_DISABLED/,
    );
  });

  it("requires consent, writes a placeholder speaker, then deletes local refs", async () => {
    process.env.CONTENT_WORKFLOW_OPENVOICE = "1";
    const root = await mkdtemp(path.join(os.tmpdir(), "cw-clone-"));
    await mkdir(path.join(root, "narration"), { recursive: true });
    await expect(
      cloneSpeaker({ pythonPath: "python", projectRoot: root, consentPath: "narration/voice-consent.json" }),
    ).rejects.toThrow(/CONSENT/);
    const rel = await writeConsent(root, { speakerName: "local-user", grantedAt: new Date().toISOString(), grantedBy: "local-user" });
    const cloned = await cloneSpeaker({ pythonPath: "python", projectRoot: root, consentPath: rel });
    expect(cloned.status).toBe("ok");
    expect(cloned.weightsLoaded).toBe(false);
    await access(path.join(root, "narration", "cloned-speaker.wav"));
    await deleteClonedVoice({ pythonPath: "python", projectRoot: root });
    await expect(access(path.join(root, "narration", "cloned-speaker.wav"))).rejects.toThrow();
    await expect(access(path.join(root, "narration", "voice-consent.json"))).rejects.toThrow();
  });
});
