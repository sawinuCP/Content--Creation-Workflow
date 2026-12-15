import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { OfficeBackdrop } from "./components";
import paperOfficeTheme from "../../../../config/themes/paper-office.json";
import evidenceNavyTheme from "../../../../config/themes/evidence-navy.json";
import tealOfficeTheme from "../../../../config/themes/teal-office.json";

describe("OfficeBackdrop", () => {
  const themes = [paperOfficeTheme, evidenceNavyTheme, tealOfficeTheme];

  for (let v = 0; v <= 7; v += 1) {
    it(`variant ${v} renders non-empty markup without NaN/undefined`, () => {
      const theme = themes[0];
      const markup = renderToStaticMarkup(
        <OfficeBackdrop theme={theme} variant={v} />
      );
      expect(markup.length).toBeGreaterThan(100);
      expect(markup).not.toContain("NaN");
      expect(markup).not.toContain("undefined");
    });
  }

  it("variants 0..6 give 7 different markup strings", () => {
    const markups = [0, 1, 2, 3, 4, 5, 6].map((v) =>
      renderToStaticMarkup(<OfficeBackdrop theme={themes[0]} variant={v} />)
    );
    for (let i = 0; i < markups.length; i += 1) {
      for (let j = i + 1; j < markups.length; j += 1) {
        expect(markups[i]).not.toBe(markups[j]);
      }
    }
  });

  it("variant 7 equals variant 0 and variant -1 equals variant 6", () => {
    const markup7 = renderToStaticMarkup(
      <OfficeBackdrop theme={themes[0]} variant={7} />
    );
    const markup0 = renderToStaticMarkup(
      <OfficeBackdrop theme={themes[0]} variant={0} />
    );
    expect(markup7).toBe(markup0);

    const markupNeg1 = renderToStaticMarkup(
      <OfficeBackdrop theme={themes[0]} variant={-1} />
    );
    const markup6 = renderToStaticMarkup(
      <OfficeBackdrop theme={themes[0]} variant={6} />
    );
    expect(markupNeg1).toBe(markup6);
  });

  it("renders with evidence-navy.json for variants 3..6 without throw", () => {
    expect(() => {
      renderToStaticMarkup(<OfficeBackdrop theme={evidenceNavyTheme} variant={3} />);
      renderToStaticMarkup(<OfficeBackdrop theme={evidenceNavyTheme} variant={4} />);
      renderToStaticMarkup(<OfficeBackdrop theme={evidenceNavyTheme} variant={5} />);
      renderToStaticMarkup(<OfficeBackdrop theme={evidenceNavyTheme} variant={6} />);
    }).not.toThrow();
  });

  it("renders with teal-office.json for variants 3..6 without throw", () => {
    expect(() => {
      renderToStaticMarkup(<OfficeBackdrop theme={tealOfficeTheme} variant={3} />);
      renderToStaticMarkup(<OfficeBackdrop theme={tealOfficeTheme} variant={4} />);
      renderToStaticMarkup(<OfficeBackdrop theme={tealOfficeTheme} variant={5} />);
      renderToStaticMarkup(<OfficeBackdrop theme={tealOfficeTheme} variant={6} />);
    }).not.toThrow();
  });
});
