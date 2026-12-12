import { afterEach, describe, expect, it } from "vitest";
import { assertLanguageAllowed, flagFromEnv, loadFeatureFlags } from "./index.js";

afterEach(() => {
  delete process.env.CONTENT_WORKFLOW_OPENVOICE;
  delete process.env.CONTENT_WORKFLOW_LANG_EXPERIMENTAL;
});

describe("feature flags", () => {
  it("defaults Phase 8 flags off", async () => {
    const flags = await loadFeatureFlags();
    expect(flags.openVoiceV2).toBe(false);
    expect(flags.batchApi).toBe(false);
    expect(flagFromEnv("extraTemplates")).toBe(false);
  });

  it("allows env override on", async () => {
    process.env.CONTENT_WORKFLOW_OPENVOICE = "1";
    expect((await loadFeatureFlags()).openVoiceV2).toBe(true);
  });
});

describe("languages", () => {
  it("allows benchmarked English and blocks Spanish until experimental flag", async () => {
    await expect(assertLanguageAllowed("en")).resolves.toMatchObject({ id: "en" });
    await expect(assertLanguageAllowed("es")).rejects.toThrow(/LANGUAGE_NOT_BENCHMARKED/);
    process.env.CONTENT_WORKFLOW_LANG_EXPERIMENTAL = "1";
    await expect(assertLanguageAllowed("es")).resolves.toMatchObject({ id: "es" });
  });
});
