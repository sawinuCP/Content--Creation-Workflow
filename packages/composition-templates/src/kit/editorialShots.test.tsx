import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import paperOffice from "../../../../config/themes/paper-office.json";
import { BeforeAfter, EvidenceFocus, TimelineReveal } from "./editorialShots.js";
import type { KitTheme } from "./theme.js";

const common = { theme: paperOffice as KitTheme, fps: 30, durationFrames: 150 };

describe("editorial shot templates", () => {
  it("highlights a real substring of a supplied excerpt on its cue", () => {
    const props = { ...common, title: "Read the notice", excerpt: "Benefits end on Friday.", highlight: "Friday", source: "Creator-provided notice", highlightAt: 70 };
    const early = renderToStaticMarkup(<EvidenceFocus {...props} frame={20} />);
    const late = renderToStaticMarkup(<EvidenceFocus {...props} frame={110} />);
    expect(early).toContain("Benefits end on ");
    expect(late).toContain("Friday");
    expect(late).toContain("Creator-provided notice");
    expect(early).not.toBe(late);
  });
  it("reveals steps in sequence and draws a progress path", () => {
    const props = { ...common, title: "Check the process", items: [{ label: "Read", detail: "Notice date" }, { label: "Ask", detail: "Benefits deadline" }, { label: "Record", detail: "Next step" }], stepFrames: [0, 45, 95] };
    const early = renderToStaticMarkup(<TimelineReveal {...props} frame={10} />);
    const late = renderToStaticMarkup(<TimelineReveal {...props} frame={130} />);
    expect(late).toContain("Benefits deadline");
    expect(late).toContain("stroke-dasharray");
    expect(early).not.toBe(late);
  });
  it("changes the same field from before to after", () => {
    const props = { ...common, title: "Review the field", label: "DEMO FIELD", before: "Wrong category", after: "Corrected category", afterAt: 70 };
    const early = renderToStaticMarkup(<BeforeAfter {...props} frame={20} />);
    const late = renderToStaticMarkup(<BeforeAfter {...props} frame={110} />);
    expect(late).toContain("Wrong category");
    expect(late).toContain("Corrected category");
    expect(early).not.toBe(late);
  });
});
