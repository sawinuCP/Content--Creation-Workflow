import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import paperOffice from "../../../../config/themes/paper-office.json";
import { ComparisonStage } from "./comparisonStage.js";
import type { KitTheme } from "./theme.js";

describe("ComparisonStage", () => {
  const common = { theme: paperOffice as KitTheme, title: "Compare the offers", left: "Base pay", right: "Benefits", takeaway: "Check total compensation", fps: 30, durationFrames: 180 };
  it("keeps the full comparison text in one shot and stages its reveals", () => {
    const early = renderToStaticMarkup(<ComparisonStage {...common} frame={15} />);
    const middle = renderToStaticMarkup(<ComparisonStage {...common} frame={85} />);
    const late = renderToStaticMarkup(<ComparisonStage {...common} frame={155} />);
    for (const html of [early, middle, late]) {
      expect(html).toContain("Base pay");
      expect(html).toContain("Benefits");
      expect(html).toContain("Check total compensation");
    }
    expect(early).not.toBe(middle);
    expect(middle).not.toBe(late);
    expect(late).toContain("opacity:1");
  });
  it("uses approved cue frames when supplied", () => {
    const beforeCue = renderToStaticMarkup(<ComparisonStage {...common} frame={75} revealFrames={{ right: 90, takeaway: 140 }} />);
    const afterCue = renderToStaticMarkup(<ComparisonStage {...common} frame={105} revealFrames={{ right: 90, takeaway: 140 }} />);
    expect(beforeCue).toContain("opacity:0");
    expect(afterCue).not.toBe(beforeCue);
  });
});

import { cardFontSize } from "./comparisonStage.js";
describe("cardFontSize", () => {
  it("shrinks long single words so they never break mid-word", () => {
    expect(cardFontSize("pay range")).toBeGreaterThan(cardFontSize("total compensation"));
    expect(cardFontSize("compensation") * 12 * 0.62).toBeLessThanOrEqual(300);
    expect(cardFontSize("a")).toBe(53);
  });
});
