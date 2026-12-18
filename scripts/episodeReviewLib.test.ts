import { describe, expect, it } from "vitest";
import paperOffice from "../config/themes/paper-office.json";
import { buildEpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";
import { loadEpisodeFixtures } from "../packages/composition-templates/src/kit/episodeLoad.js";
import type { KitTheme } from "../packages/composition-templates/src/kit/theme.js";
import { episodeReviewHtml } from "./episodeReviewLib.js";

describe("episode review page", () => {
  it("shows each timed scene, source and purpose, with seek controls", () => {
    const { script, storyboard, timing } = loadEpisodeFixtures();
    storyboard.scenes[0].shotPurpose = "Read the source";
    storyboard.scenes[0].media = { kind: "image", file: "media/notice.jpg", source: "Creator", license: "Owned" };
    const spec = buildEpisodeSpec(script, storyboard, timing, paperOffice as KitTheme);
    const html = episodeReviewHtml(spec, "../video.mp4", "abc123");
    expect(html.match(/class="shot"/g)).toHaveLength(spec.scenes.length);
    expect(html).toContain("Read the source");
    expect(html).toContain("Creator (Owned)");
    expect(html).toContain("data-seek=");
    expect(html).toContain("abc123");
  });
});
