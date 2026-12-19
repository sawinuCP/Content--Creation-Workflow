import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import timing from "../../../../tests/fixtures/episode-d/timing.json";
import paperOffice from "../../../../config/themes/paper-office.json";
import {
  buildCaptionPages,
  captionStateAtFrame,
  DEFAULT_CAPTION_OPTIONS,
  DEFAULT_LEAD_FRAMES,
  pageTransitions,
  type CaptionWordIn,
} from "./captionPages.js";
import { CaptionTrack } from "./components.js";
import type { KitTheme } from "./theme.js";

const FPS = 30;
const words = timing.words as CaptionWordIn[];
// Conservative estimate: bold Arial averages about 0.55 em per character.
const measure = (text: string) => text.length * DEFAULT_CAPTION_OPTIONS.fontSize * 0.6;
const pages = buildCaptionPages(words, measure);
const transitions = pageTransitions(pages, FPS);

describe("caption pages", () => {
  it("covers all 105 words exactly once, in order", () => {
    const indexes = pages.flatMap((page) => page.words.map((word) => word.index));
    expect(indexes).toEqual(words.map((_, i) => i));
  });

  it("keeps every page to at most 2 lines, inside the band width, with 3-7 words", () => {
    for (const page of pages) {
      expect(page.lines, page.text).toBeLessThanOrEqual(2);
      expect(page.widthPx, page.text).toBeLessThanOrEqual(DEFAULT_CAPTION_OPTIONS.maxWidthPx);
      expect(page.words.length, page.text).toBeLessThanOrEqual(7);
    }
    const short = pages.filter((page) => page.words.length < 3);
    // Only a sentence that itself has fewer than 3 words may produce a short page.
    for (const page of short) {
      const sentenceWords = words.filter((word) => word.sentenceIndex === page.sentenceIndex);
      expect(sentenceWords.length, page.text).toBeLessThan(3);
    }
  });

  it("never splits a page across a sentence boundary", () => {
    for (const page of pages) {
      const sentences = new Set(page.words.map((word) => words[word.index].sentenceIndex));
      expect(sentences.size, page.text).toBe(1);
    }
  });

  it("has no line ending in a hyphen and keeps hyphenated words whole", () => {
    for (const page of pages) {
      for (const word of page.words) expect(word.text.endsWith("-"), page.text).toBe(false);
    }
    const all = pages.map((page) => page.text).join(" ");
    for (const token of ["twenty-one", "forty-one", "fifty-nine", "five-point-six", "four-point-one"]) {
      expect(all).toContain(token);
    }
    expect(pages.flatMap((page) => page.words.map((word) => word.text)).filter((t) => /^-|-$/.test(t))).toEqual([]);
  });

  it("has no unmatched quote characters; balanced quotes become curly pairs", () => {
    for (const page of pages) {
      const straight = page.text.match(/['"]/g) ?? [];
      // Apostrophes inside words (AI's, isn't) are allowed; leading/trailing straight quotes are not.
      for (const word of page.words) expect(/^['"]|['"]$/.test(word.text), page.text).toBe(false);
      const opens = (page.text.match(/“/g) ?? []).length;
      const closes = (page.text.match(/”/g) ?? []).length;
      expect(opens, page.text).toBe(closes);
      void straight;
    }
    const quoted = pages.map((page) => page.text).filter((text) => text.includes("“"));
    expect(quoted.length).toBeGreaterThanOrEqual(2);
  });

  it("gives every word a fixed position inside its page (no drift between frames)", () => {
    const theme = paperOffice as KitTheme;
    const target = pages[2];
    const startFrame = Math.round(target.startSec * FPS);
    const endFrame = Math.round(target.endSec * FPS) - 2;
    const boxes = new Set<string>();
    const wordPositions = new Map<string, Set<string>>();
    for (let frame = startFrame + 1; frame <= endFrame; frame += 1) {
      const markup = renderToStaticMarkup(
        React.createElement(CaptionTrack, { theme, words, globalFrame: frame, fps: FPS, fallback: "" }),
      );
      // Only the target page is fully visible; take its box and word offsets.
      const pageMarkup = markup.split("<div data-caption-page=").filter((chunk) => chunk.startsWith(`"${target.words[0].index}"`))[0];
      expect(pageMarkup, `frame ${frame}`).toBeTruthy();
      boxes.add(pageMarkup.match(/data-caption-box="([^"]+)"/)![1]);
      for (const match of pageMarkup.matchAll(/data-word="(\d+)" style="position:absolute;left:([\d.]+)px;top:([\d.]+)px;width:([\d.]+)px/g)) {
        const key = match[1];
        const value = `${match[2]},${match[3]},${match[4]}`;
        if (!wordPositions.has(key)) wordPositions.set(key, new Set());
        wordPositions.get(key)!.add(value);
      }
    }
    expect(boxes.size).toBe(1);
    for (const [key, set] of wordPositions) expect(set.size, `word ${key}`).toBe(1);
  });

  it("starts each word highlight within 1 frame of its audio start (all 105 words)", () => {
    const lastFrame = Math.round(timing.durationSec * FPS);
    const firstActive = new Map<number, number>();
    for (let frame = 0; frame <= lastFrame; frame += 1) {
      for (const state of captionStateAtFrame(pages, transitions, frame, FPS, DEFAULT_LEAD_FRAMES)) {
        if (state.activeWord < 0 || state.opacity <= 0) continue;
        const word = state.page.words[state.activeWord];
        if (!firstActive.has(word.index)) firstActive.set(word.index, frame);
      }
    }
    const errors: number[] = [];
    words.forEach((word, index) => {
      const expected = Math.round(word.startSec * FPS) - DEFAULT_LEAD_FRAMES;
      const got = firstActive.get(index);
      expect(got, `word ${index} ${word.word} never became active`).toBeDefined();
      errors.push(Math.abs((got as number) - Math.max(0, expected)));
    });
    const mean = errors.reduce((a, b) => a + b, 0) / errors.length;
    const max = Math.max(...errors);
     
    console.log(`highlight error frames: mean=${mean.toFixed(3)} max=${max} over ${errors.length} words`);
    expect(max).toBeLessThanOrEqual(1);
  });

  it("highlights only the active letters, without boxes or underline", () => {
    const theme = paperOffice as KitTheme;
    const frame = Math.round(words[0].startSec * FPS);
    const markup = renderToStaticMarkup(React.createElement(CaptionTrack, { theme, words, globalFrame: frame, fps: FPS, fallback: "" }));
    const activeStyle = markup.match(/data-word="0" style="([^"]+)"/)?.[1];
    expect(activeStyle?.toLowerCase()).toContain(`color:${theme.palette.highlight.toLowerCase()}`);
    expect(activeStyle).toContain("text-shadow:");
    expect(activeStyle).not.toContain("background-color");
    expect(activeStyle).not.toContain("text-decoration");
    const otherStyle = markup.match(/data-word="1" style="([^"]+)"/)?.[1];
    expect(otherStyle?.toLowerCase()).toContain(`color:${theme.palette.white.toLowerCase()}`);
  });

  it("never leaves the band empty while words are being spoken or doubles caption pages", () => {
    const lastFrame = Math.round(timing.words[timing.words.length - 1].endSec * FPS);
    let emptyRun = 0;
    let maxEmpty = 0;
    let overlapRun = 0;
    let maxOverlap = 0;
    for (let frame = 0; frame <= lastFrame; frame += 1) {
      const visible = captionStateAtFrame(pages, transitions, frame, FPS).length;
      emptyRun = visible === 0 ? emptyRun + 1 : 0;
      overlapRun = visible > 1 ? overlapRun + 1 : 0;
      maxEmpty = Math.max(maxEmpty, emptyRun);
      maxOverlap = Math.max(maxOverlap, overlapRun);
    }
    expect(maxEmpty).toBeLessThanOrEqual(Math.floor(0.4 * FPS));
    expect(maxOverlap).toBe(0);
  });
});
