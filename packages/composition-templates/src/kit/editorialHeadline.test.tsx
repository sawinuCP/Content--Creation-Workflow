import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EditorialFootnote, EditorialHeadline } from "./editorialHeadline.js";
import paperOffice from "../../../../config/themes/paper-office.json";
import type { KitTheme } from "./theme.js";

describe("EditorialHeadline", () => {
  it("reveals emphasis at a narration-cued frame", () => {
    const props = { theme: paperOffice as KitTheme, headline: "A quiet change", emphasis: "A bigger consequence", frame: 30, fps: 30, emphasisAt: 60 };
    const before = renderToStaticMarkup(<EditorialHeadline {...props} />);
    const after = renderToStaticMarkup(<EditorialHeadline {...props} frame={90} />);
    expect(before).toContain("A bigger consequence");
    expect(before).toContain("opacity:0");
    expect(after).toContain("opacity:1");
  });
  it("renders supporting copy without a filled card", () => {
    const html = renderToStaticMarkup(<EditorialFootnote theme={paperOffice as KitTheme} text="The wording matters" frame={30} fps={30} />);
    expect(html).toContain("The wording matters");
    expect(html).not.toContain("border-radius:24px");
  });
});
