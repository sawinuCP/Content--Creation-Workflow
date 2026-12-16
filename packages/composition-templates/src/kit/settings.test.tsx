import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { drift, mixHex, SettingBackdrop } from "./settings.js";
import { SETTING_IDS } from "./episode.js";
import { SILHOUETTE_BOTTOM, SILHOUETTE_TOP, TRANSITION_FRAMES, silhouetteWipe, transitionStyle } from "./motion.js";
import type { KitTheme } from "./theme.js";

const load = (id: string) => JSON.parse(readFileSync(`config/themes/${id}.json`, "utf8")) as KitTheme;
const themes = ["paper-office", "evidence-navy", "teal-office"].map(load);

describe("scene settings", () => {
  for (const setting of SETTING_IDS) {
    it(`${setting}: renders finite markup for every theme and frame`, () => {
      for (const theme of themes) {
        for (const frame of [0, 37, 400]) {
          const html = renderToStaticMarkup(<SettingBackdrop theme={theme} setting={setting} variant={3} frame={frame} />);
          expect(html.length).toBeGreaterThan(200);
          expect(html).not.toContain("NaN");
          expect(html).not.toContain("undefined");
          expect(html).not.toContain("Infinity");
        }
      }
    });
  }
  it("all settings look different from each other", () => {
    const html = SETTING_IDS.map((s) => renderToStaticMarkup(<SettingBackdrop theme={themes[0]} setting={s} variant={1} frame={10} />));
    expect(new Set(html).size).toBe(SETTING_IDS.length);
  });
  it("changing the theme changes the colours of the same setting", () => {
    for (const setting of ["park", "city", "graph", "pastel", "home", "void"] as const) {
      const a = renderToStaticMarkup(<SettingBackdrop theme={themes[0]} setting={setting} variant={1} frame={0} />);
      const b = renderToStaticMarkup(<SettingBackdrop theme={themes[1]} setting={setting} variant={1} frame={0} />);
      expect(a).not.toBe(b);
    }
  });
  it("outdoor settings move with the frame, the same frame renders the same", () => {
    const at = (f: number) => renderToStaticMarkup(<SettingBackdrop theme={themes[0]} setting="park" variant={1} frame={f} />);
    expect(at(0)).not.toBe(at(60));
    expect(at(60)).toBe(at(60));
  });
  it("an unknown setting falls back to the office", () => {
    const office = renderToStaticMarkup(<SettingBackdrop theme={themes[0]} setting="office" variant={2} frame={0} />);
    const odd = renderToStaticMarkup(<SettingBackdrop theme={themes[0]} setting={"moon" as never} variant={2} frame={0} />);
    expect(odd).toBe(office);
  });
});

describe("helpers", () => {
  it("mixHex mixes and clamps", () => {
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(mixHex("#102030", "#ffffff", -5)).toBe("#102030");
    expect(mixHex("#102030", "#ffffff", 9)).toBe("#ffffff");
  });
  it("drift wraps and stays in range", () => {
    for (const f of [0, 1, 999, 100000]) {
      const x = drift(300, f, 0.7, 1080);
      expect(x).toBeGreaterThanOrEqual(-200);
      expect(x).toBeLessThan(1280);
    }
  });
});

describe("transitions", () => {
  it("cut and finished transitions are the identity", () => {
    expect(transitionStyle("cut", 0)).toEqual({ opacity: 1, translateX: 0, scale: 1, clipRadius: null });
    for (const k of ["slide", "zoom", "iris"]) expect(transitionStyle(k, TRANSITION_FRAMES[k])).toEqual({ opacity: 1, translateX: 0, scale: 1, clipRadius: null });
  });
  it("each transition starts away from rest and moves toward it", () => {
    expect(transitionStyle("slide", 0).translateX).toBe(1080);
    expect(transitionStyle("slide", 5).translateX).toBeLessThan(1080);
    expect(transitionStyle("zoom", 0).opacity).toBe(0);
    expect(transitionStyle("zoom", 0).scale).toBeGreaterThan(1);
    expect(transitionStyle("iris", 0).clipRadius).toBe(0);
    expect(transitionStyle("iris", 7).clipRadius).toBeGreaterThan(0);
  });
  it("unknown kinds and bad frames stay finite", () => {
    expect(transitionStyle("spin", 3)).toEqual({ opacity: 1, translateX: 0, scale: 1, clipRadius: null });
    expect(transitionStyle("slide", Number.NaN).translateX).toBe(0);
    expect(transitionStyle("iris", -4).clipRadius).toBe(0);
  });
  it("silhouette wipe reveals left-to-right and clears the QC margins", () => {
    const start = silhouetteWipe(0);
    const mid = silhouetteWipe(4);
    const end = silhouetteWipe(TRANSITION_FRAMES.silhouette);
    expect(start.reveal).toBeLessThan(mid.reveal);
    expect(mid.reveal).toBeLessThan(end.reveal);
    expect(end.reveal).toBe(1);
    // Starts inside the frame so the ink bar never sits on the left/top QC margin.
    expect(start.edgePx).toBeGreaterThan(80);
    expect(start.bandWidth).toBeGreaterThan(0);
    expect(SILHOUETTE_TOP).toBeGreaterThan(40);
    expect(SILHOUETTE_BOTTOM).toBeLessThan(1300);
    expect(silhouetteWipe(Number.NaN).reveal).toBe(1);
  });
});
