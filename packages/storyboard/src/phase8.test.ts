import { afterEach, describe, expect, it } from "vitest";
import { pickStoryboardOverlays } from "./ab-eval.js";
import { getTemplate, loadTemplates } from "./templates.js";

afterEach(() => {
  delete process.env.CONTENT_WORKFLOW_EXTRA_TEMPLATES;
});

describe("phase 8 templates and A/B", () => {
  it("hides experimental templates unless flagged", async () => {
    const ids = (await loadTemplates()).map((t) => t.id);
    expect(ids).toEqual(["bold-centered-safe", "type-forward", "documentary-cut"]);
    await expect(getTemplate("kinetic-stack")).rejects.toThrow(/Unknown template/);
    process.env.CONTENT_WORKFLOW_EXTRA_TEMPLATES = "1";
    expect((await loadTemplates()).map((t) => t.id)).toContain("kinetic-stack");
    expect((await loadTemplates()).map((t) => t.id)).toContain("poster-card");
    const extra = await getTemplate("poster-card");
    expect(extra.fit).toBe("contain");
  });

  it("prefers Haiku overlays when quality is close", () => {
    const picked = pickStoryboardOverlays(
      { model: "haiku", overlays: ["Measure first", "Then lock"] },
      { model: "sonnet", overlays: ["Measure the duration first", "Then lock the script"] },
    );
    expect(picked.model).toBe("haiku");
  });
});
