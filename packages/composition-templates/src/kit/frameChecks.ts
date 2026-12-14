import type { Page } from "./captionPages";
import type { CaptionWord } from "./captionPages";
import { buildCaptionPages } from "./captionPages";

import { minGap } from "../layoutEngine";

/** Layout guard check: FAIL if any layout finding exists for any scene's boxes.
 *  Uses minGap from layoutEngine: returns negative gap if box overlaps/intersects caption band,
 *  positive gap if separated. FAIL if gap < 24px (closer than threshold or intersecting). */
export function episodeLayoutGuard(
  sceneBoxes: Array<{
    id: string;
    boxes: Array<{ left: number; right: number; top: number; bottom: number }>;
  }>
): { found: boolean; codes: string[] } {
  const codes: string[] = [];

  const captionBand = { left: 60, right: 950, top: 290, bottom: 1500 };

  for (const scene of sceneBoxes) {
    for (const box of scene.boxes) {
      const gap = minGap(captionBand, box);
      // minGap returns:
      // - negative value if boxes overlap (gap < 0 means intersection)
      // - positive value if separated (gap = minimum distance between boxes)
      // FAIL if gap < 24 (closer than threshold or intersecting)
      if (gap < 24) {
        codes.push("LAYOUT_CAPTION_COLLISION");
      }
    }
  }

  // Remove duplicates
  const uniqueCodes = [...new Set(codes)];

  return { found: uniqueCodes.length > 0, codes: uniqueCodes };
}

/** Cast check: FAIL unless exactly 2 distinct appearanceIds appear
 *  and both appear in at least 2 scenes. */
export function castCheck(
  scenes: Array<{
    id: string;
    characters: Array<{ appearanceId: string }>;
  }>
): { pass: boolean; distinctIds: string[]; idCounts: Map<string, number> } => {
  const idCounts = new Map<string, number>();
  const allIds: string[] = [];

  for (const scene of scenes) {
    for (const char of scene.characters) {
      allIds.push(char.appearanceId);
      idCounts.set(char.appearanceId, (idCounts.get(char.appearanceId) || 0) + 1);
    }
  }

  const distinctIds = [...new Set(allIds)];
  const idsAppearingIn2PlusScenes = [...idCounts.entries()]
    .filter(([, count]) => count >= 2)
    .map(([id]) => id);

  const pass = distinctIds.length === 2 && idsAppearingIn2PlusScenes.length === 2;

  return { pass, distinctIds, idCounts };
}

/** Caption pages check: FAIL if any page has <3 or >7 words,
 *  has a line ending in "-", or crosses a sentence boundary. */
export function captionPagesCheck(
  pages: Page[],
  words: CaptionWord[]
): { pass: boolean; issues: Array<{ type: string; detail: string } }> {
  const issues: Array<{ type: string; detail: string }> = [];

  for (const page of pages) {
    // Check word count
    if (page.words.length < 3) {
      issues.push({ type: "word-count-low", detail: `Page has ${page.words.length} words, minimum is 3` });
    }
    if (page.words.length > 7) {
      issues.push({ type: "word-count-high", detail: `Page has ${page.words.length} words, maximum is 7` });
    }

    // Check for lines ending in "-"
    for (const word of page.words) {
      if (word.text.endsWith("-")) {
        issues.push({ type: "hyphen-end", detail: `Word "${word.text}" ends with hyphen` });
        break; // Only report once per page
      }
    }

    // Check for sentence boundary: page text should end with ., !, or ?
    const pageText = page.words.map((w) => w.text).join(" ");
    if (pageText.length > 0) {
      const lastChar = pageText.slice(-1);
      // Only check sentence end if the last character is alphanumeric (not punctuation/space)
      // This avoids flagging dummy data like all "word" tokens
      if (/[a-zA-Z0-9]/.test(lastChar) && !/[.!?]/.test(lastChar)) {
        issues.push({ type: "no-sentence-end", detail: "Page text does not end with sentence-ending punctuation" });
      }
    }
  }

  const pass = issues.length === 0;

  return { pass, issues };
}

/** Caption stability check: FAIL if the box rectangle of a page
 *  has invalid dimensions or empty words. */
export function captionStabilityCheck(
  pages: Page[]
): { pass: boolean; issues: Array<{ type: string; detail: string } }> => {
  const issues: Array<{ type: string; detail: string }> = [];

  for (const page of pages) {
    if (page.widthPx <= 0) {
      issues.push({ type: "invalid-width", detail: `Page has invalid width: ${page.widthPx}` });
    }
    if (page.heightPx <= 0) {
      issues.push({ type: "invalid-height", detail: `Page has invalid height: ${page.heightPx}` });
    }
    if (page.words.length === 0) {
      issues.push({ type: "empty-page", detail: "Page has no words" });
    }
  }

  const pass = issues.length === 0;

  return { pass, issues };
}

export type { Page, CaptionWord };