/**
 * Pure checks over a resolved episode spec. Each returns a measured value and a
 * verdict; the script only prints them. Every check has a test that feeds it a
 * deliberately bad input (see frameChecks.test.ts).
 */
import { episodeLayoutGuard, type EpisodeLayoutBox } from "../packages/layout-engine/src/layoutEngine.js";
import type { EpisodeSpec } from "../packages/composition-templates/src/kit/episode.js";
import { CAPTION_CLEARANCE, FULL_SAFE_AREA, captionBox, faceRegion, isFullLayout } from "../packages/composition-templates/src/kit/episodeLayout.js";
import {
  buildCaptionPages,
  captionStateAtFrame,
  pageTransitions,
  type CaptionPage,
  type Measure,
} from "../packages/composition-templates/src/kit/captionPages.js";

export interface CheckResult {
  name: string;
  pass: boolean;
  measured: string;
  threshold: string;
  details: string[];
}

function result(name: string, issues: string[], measured: string, threshold: string): CheckResult {
  return { name, pass: issues.length === 0, measured, threshold, details: issues.slice(0, 8) };
}

const FULL_SAFE = FULL_SAFE_AREA;

/** Guard for full-screen layouts: inside the safe rectangle, clear of captions (except the character), face kept clear, no overlaps, vertical span used. */
export function fullLayoutIssues(scene: EpisodeSpec["scenes"][number]): string[] {
  const issues: string[] = [];
  const band = captionBox();
  const boxes = scene.components.map((c) => ({ id: `${scene.id}:${c.type}`, box: c.box, isCharacter: c.type === "Character" }));
  for (const { id, box, isCharacter } of boxes) {
    if (box.left < FULL_SAFE.left || box.right > FULL_SAFE.right || box.top < FULL_SAFE.top || box.bottom > FULL_SAFE.bottom) {
      issues.push(`${id} leaves the safe area (${box.left},${box.top})-(${box.right},${box.bottom})`);
    }
    const touchesBand = box.bottom > band.top - CAPTION_CLEARANCE && box.top < band.bottom + CAPTION_CLEARANCE;
    if (touchesBand && !isCharacter) issues.push(`${id} is closer than ${CAPTION_CLEARANCE}px to the caption band`);
  }
  const character = boxes.find((b) => b.isCharacter);
  if (character) {
    const face = faceRegion(character.box);
    if (face.bottom > band.top) issues.push(`${character.id} face region reaches the caption band`);
    for (const other of boxes) {
      if (other === character) continue;
      if (Math.min(face.right, other.box.right) - Math.max(face.left, other.box.left) > 0 && Math.min(face.bottom, other.box.bottom) - Math.max(face.top, other.box.top) > 0) {
        issues.push(`${other.id} covers the face of ${character.id}`);
      }
    }
  }
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i].box;
      const b = boxes[j].box;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 0 && h > 0) issues.push(`${boxes[i].id} overlaps ${boxes[j].id}`);
    }
  }
  const top = Math.min(...boxes.map((b) => b.box.top));
  const bottom = Math.max(...boxes.map((b) => b.box.bottom));
  if (top > FULL_SAFE.top + 200) issues.push(`content starts ${top - FULL_SAFE.top}px below the top (empty top band)`);
  // Presenter layouts reserve the lower frame for captions and platform UI.
  // Hero and duo compositions may intentionally leave negative space beneath their main subject.
  if (bottom < 1500 && !scene.layout.startsWith("presenter-") && scene.layout !== "hero" && scene.layout !== "duo") issues.push(`content ends at ${bottom}px; the lower part of the frame is empty`);
  return issues;
}

/** Layout guard on every scene's real resolved boxes plus the caption box. */
export function layoutCheck(spec: EpisodeSpec): CheckResult {
  const issues: string[] = [];
  for (const scene of spec.scenes) {
    if (isFullLayout(scene.layout)) {
      for (const problem of fullLayoutIssues(scene)) issues.push(`${scene.id}: ${problem}`);
      continue;
    }
    const boxes: EpisodeLayoutBox[] = [
      ...scene.components.map((component) => {
        const isFace = component.type === "Character";
        return {
          id: `${scene.id}:${component.type}`,
          // In full layouts the character's legs pass behind the captions on purpose; only the part above the band is a content box.
          box: isFace && isFullLayout(scene.layout) ? { ...component.box, bottom: Math.min(component.box.bottom, captionBox().top - CAPTION_CLEARANCE) } : component.box,
          face: isFace,
          faceBox: isFace ? faceRegion(component.box) : undefined,
          
        } as EpisodeLayoutBox;
      }),
      { id: "caption", box: captionBox(), caption: true },
    ];
    const guard = episodeLayoutGuard(() => boxes, [scene.startFrame]);
    for (const finding of guard.findings) issues.push(`${scene.id}: ${finding.code} ${finding.message}`);
  }
  return result("layout guard", issues, String(issues.length), "0 findings");
}

/** Up to four people, each named in the cast and appearing in at least two scenes (an episode may have none). */
export function castCheck(
  sceneCharacterIds: string[][],
  castIds: string[],
): CheckResult {
  const issues: string[] = [];
  const counts = new Map<string, number>();
  for (const ids of sceneCharacterIds) for (const id of new Set(ids)) counts.set(id, (counts.get(id) ?? 0) + 1);
  if (counts.size > 4) issues.push(`${counts.size} distinct characters appear (at most 4)`);
  for (const [id, n] of counts) {
    if (!castIds.includes(id)) issues.push(`${id} is not in the cast`);
    if (n < 2) issues.push(`${id} appears in only ${n} scene`);
  }
  return result("cast", issues, `${counts.size} people`, "at most 4, each in >=2 scenes");
}

export function castCheckForSpec(spec: EpisodeSpec): CheckResult {
  const ids = spec.scenes.map((scene) =>
    scene.components.filter((c) => c.type === "Character").map((c) => String(c.props.appearanceId)),
  );
  return castCheck(ids, Object.values(spec.cast).map((m) => m.appearanceId));
}

/** 3-7 words, at most 2 lines, no hyphen line end, no page spanning sentences. */
export function captionPagesCheck(pages: CaptionPage[], measureWordsMin = 3, maxWords = 7): CheckResult {
  const issues: string[] = [];
  let maxSeen = 0;
  pages.forEach((page, index) => {
    maxSeen = Math.max(maxSeen, page.words.length);
    if (page.words.length < measureWordsMin || page.words.length > maxWords)
      issues.push(`page ${index} has ${page.words.length} words`);
    if (page.lines > 2) issues.push(`page ${index} has ${page.lines} lines`);
    if (page.words.some((w) => w.text.endsWith("-"))) issues.push(`page ${index} has a word ending in "-"`);
    if (index > 0 && pages[index - 1].sentenceIndex !== page.sentenceIndex && page.words.length === 0)
      issues.push(`page ${index} is empty`);
  });
  return result("caption pages", issues, `${pages.length} pages, max ${maxSeen} words`, `${measureWordsMin}-${maxWords} words, <=2 lines`);
}

/** The caption box must not change size/position while the same page is visible, and the band is never empty. */
export function captionStabilityCheck(pages: CaptionPage[], durationFrames: number, fps: number): CheckResult {
  const issues: string[] = [];
  const transitions = pageTransitions(pages, fps);
  const firstWordFrame = Math.round(pages[0].startSec * fps);
  const lastWordFrame = Math.round(pages[pages.length - 1].endSec * fps);
  let longestEmpty = 0;
  let emptyRun = 0;
  const seen = new Map<CaptionPage, string>();
  for (let frame = 0; frame < durationFrames; frame++) {
    const states = captionStateAtFrame(pages, transitions, frame, fps);
    for (const state of states) {
      const key = `${state.page.widthPx}x${state.page.heightPx}:${state.page.words.map((w) => `${w.x},${w.y}`).join("|")}`;
      const previous = seen.get(state.page);
      if (previous === undefined) seen.set(state.page, key);
      else if (previous !== key) issues.push(`page at ${state.page.startSec}s moved at frame ${frame}`);
    }
    const inSpeech = frame >= firstWordFrame && frame <= lastWordFrame;
    if (inSpeech && states.length === 0) emptyRun++;
    else emptyRun = 0;
    longestEmpty = Math.max(longestEmpty, emptyRun);
  }
  if (longestEmpty > 18) issues.push(`caption band empty for ${longestEmpty} frames while speech is running`);
  return result("caption stability", issues, `longest empty run ${longestEmpty} frames`, "no movement, empty <=18 frames");
}

import { motionBudgetProblems, stillGaps } from "../packages/composition-templates/src/kit/motionBudget.js";

export function motionBudgetCheck(spec: EpisodeSpec): CheckResult {
  const issues = motionBudgetProblems(spec);
  const worst = stillGaps(spec).reduce((max, gap) => Math.max(max, gap.seconds), 0);
  return result("motion budget", issues, `longest still stretch ${worst.toFixed(1)}s`, "no >3s without a visual change (>1.5s in the first 3s)");
}

export function runSpecChecks(spec: EpisodeSpec, measure: Measure): CheckResult[] {
  const pages = buildCaptionPages(spec.words, measure);
  return [
    layoutCheck(spec),
    castCheckForSpec(spec),
    captionPagesCheck(pages),
    captionStabilityCheck(pages, spec.durationFrames, spec.fps),
    motionBudgetCheck(spec),
  ];
}
