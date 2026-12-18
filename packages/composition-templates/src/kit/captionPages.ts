/**
 * Caption pages: computed once from word timings, never per frame.
 *
 * A page is a short, fixed block of words (3 to 7, at most 2 lines at the
 * caption font size). Every word has a precomputed x/y inside the page, so the
 * box never resizes or re-wraps while words are highlighted one by one. Pages
 * never cross a sentence boundary. Pure module: the text measurer is injected
 * so Node tests and the browser (Remotion) share the same algorithm.
 */

export interface CaptionWordIn {
  word: string;
  startSec: number;
  endSec: number;
  sentenceIndex: number;
}

export interface PageWord {
  /** Display text (balanced quotes restored, stray quotes removed). */
  text: string;
  startSec: number;
  endSec: number;
  /** Position inside the page content box, in px. */
  x: number;
  y: number;
  width: number;
  /** Index into the original timing word list. */
  index: number;
}

export interface CaptionPage {
  startSec: number;
  endSec: number;
  words: PageWord[];
  lines: number;
  /** Content box (without padding). */
  widthPx: number;
  heightPx: number;
  text: string;
  sentenceIndex: number;
}

export interface CaptionPageOptions {
  fontSize: number;
  lineHeight: number;
  /** Space between words in px. */
  wordGapPx: number;
  /** Maximum content width of a page (band width minus padding and margin). */
  maxWidthPx: number;
  maxLines: number;
  minWords: number;
  maxWords: number;
}

export const DEFAULT_CAPTION_OPTIONS: CaptionPageOptions = {
  fontSize: 44,
  lineHeight: 1.12,
  wordGapPx: 12,
  maxWidthPx: 826,
  maxLines: 2,
  minWords: 3,
  maxWords: 7,
};

export type Measure = (text: string) => number;

const OPEN_QUOTE = /^['"‘“]+/;
const CLOSE_QUOTE = /['"’”]+$/;
const CONJUNCTIONS = new Set(["but", "so", "because", "versus", "and", "than", "while", "though", "still", "if", "when"]);
const FUNCTION_WORDS = new Set([
  "a", "an", "the", "of", "to", "in", "on", "for", "and", "but", "so", "than", "as", "at", "by", "that", "is", "are", "was", "or",
]);

interface RawToken {
  index: number;
  raw: string;
  core: string;
  opens: boolean;
  closes: boolean;
  trailingPunct: string;
}

function tokenize(word: string, index: number): RawToken {
  let core = word.trim();
  const opens = OPEN_QUOTE.test(core);
  core = core.replace(OPEN_QUOTE, "");
  // A trailing apostrophe after letters (it') is a closing quote; "AI's" is not affected.
  const closes = CLOSE_QUOTE.test(core);
  core = core.replace(CLOSE_QUOTE, "");
  const punct = core.match(/[.,;:!?]+$/);
  return { index, raw: word, core, opens, closes, trailingPunct: punct ? punct[0] : "" };
}

function displayTokens(tokens: RawToken[]): string[] {
  const first = tokens.findIndex((t) => t.opens);
  let last = -1;
  tokens.forEach((t, i) => {
    if (t.closes) last = i;
  });
  const balanced = first >= 0 && last >= first;
  return tokens.map((t, i) => {
    let text = t.core;
    if (balanced && i === first) text = `“${text}`;
    if (balanced && i === last) text = `${text}”`;
    return text;
  });
}

function fitLines(widths: number[], gap: number, maxWidth: number, maxLines: number): number[][] | null {
  // Greedy fill; if it needs more than maxLines return null. For two lines,
  // choose the split that minimises the widest line (balanced lines).
  const total = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1);
  if (total <= maxWidth) return [widths.map((_, i) => i)];
  if (maxLines < 2) return null;
  let best: number[][] | null = null;
  let bestWidest = Number.POSITIVE_INFINITY;
  for (let split = 1; split < widths.length; split += 1) {
    const a = widths.slice(0, split);
    const b = widths.slice(split);
    const wa = a.reduce((x, y) => x + y, 0) + gap * (a.length - 1);
    const wb = b.reduce((x, y) => x + y, 0) + gap * (b.length - 1);
    if (wa <= maxWidth && wb <= maxWidth) {
      const widest = Math.max(wa, wb);
      if (widest < bestWidest) {
        bestWidest = widest;
        best = [a.map((_, i) => i), b.map((_, i) => i + split)];
      }
    }
  }
  return best;
}

function layoutPage(tokens: RawToken[], measure: Measure, opts: CaptionPageOptions) {
  const texts = displayTokens(tokens);
  const widths = texts.map((t) => measure(t));
  let lines = fitLines(widths, opts.wordGapPx, opts.maxWidthPx, opts.maxLines);
  let finalTexts = texts;
  let finalWidths = widths;
  if (!lines) {
    // Restored quotes may be the reason; retry with plain tokens.
    const plain = tokens.map((t) => t.core);
    const plainWidths = plain.map((t) => measure(t));
    lines = fitLines(plainWidths, opts.wordGapPx, opts.maxWidthPx, opts.maxLines);
    finalTexts = plain;
    finalWidths = plainWidths;
  }
  return lines ? { lines, texts: finalTexts, widths: finalWidths } : null;
}

function partitionSentence(tokens: RawToken[], measure: Measure, opts: CaptionPageOptions): RawToken[][] {
  const n = tokens.length;
  const INF = 1e9;
  const best: number[] = new Array(n + 1).fill(INF);
  const prev: number[] = new Array(n + 1).fill(-1);
  best[0] = 0;
  for (let i = 0; i < n; i += 1) {
    if (best[i] >= INF) continue;
    for (let j = i + 1; j <= Math.min(n, i + opts.maxWords); j += 1) {
      const slice = tokens.slice(i, j);
      const laid = layoutPage(slice, measure, opts);
      if (!laid) continue;
      const size = j - i;
      let cost = Math.pow(size - 5, 2) * 0.5;
      if (size < opts.minWords && n >= opts.minWords) cost += 8;
      if (j < n && CONJUNCTIONS.has(tokens[j].core.toLowerCase())) cost -= 1.5;
      if (j < n && FUNCTION_WORDS.has(slice[slice.length - 1].core.toLowerCase())) cost += 2.5;
      const opens = slice.some((t) => t.opens);
      const closes = slice.some((t) => t.closes);
      if (opens !== closes) cost += 6;
      if (laid.lines.length === 2) cost += 0.3;
      if (best[i] + cost < best[j]) {
        best[j] = best[i] + cost;
        prev[j] = i;
      }
    }
  }
  if (best[n] >= INF) {
    // No feasible partition (token wider than the band): one word per page.
    return tokens.map((t) => [t]);
  }
  const pages: RawToken[][] = [];
  let at = n;
  while (at > 0) {
    const from = prev[at];
    pages.unshift(tokens.slice(from, at));
    at = from;
  }
  return pages;
}

export function buildCaptionPages(
  words: CaptionWordIn[],
  measure: Measure,
  partial: Partial<CaptionPageOptions> = {},
): CaptionPage[] {
  const opts = { ...DEFAULT_CAPTION_OPTIONS, ...partial };
  const lineHeightPx = opts.fontSize * opts.lineHeight;
  const pages: CaptionPage[] = [];
  let i = 0;
  while (i < words.length) {
    let j = i;
    while (j < words.length && words[j].sentenceIndex === words[i].sentenceIndex) j += 1;
    const tokens = words.slice(i, j).map((w, k) => tokenize(w.word, i + k));
    for (const group of partitionSentence(tokens, measure, opts)) {
      const laid = layoutPage(group, measure, opts) ?? {
        lines: [group.map((_, k) => k)],
        texts: group.map((t) => t.core),
        widths: group.map((t) => measure(t.core)),
      };
      const lineWidths = laid.lines.map(
        (line) => line.reduce((sum, idx) => sum + laid.widths[idx], 0) + opts.wordGapPx * (line.length - 1),
      );
      const widthPx = Math.max(...lineWidths);
      const pageWords: PageWord[] = [];
      laid.lines.forEach((line, lineIndex) => {
        let x = (widthPx - lineWidths[lineIndex]) / 2;
        for (const idx of line) {
          const source = words[group[idx].index];
          pageWords.push({
            text: laid.texts[idx],
            startSec: source.startSec,
            endSec: source.endSec,
            x: Math.round(x * 100) / 100,
            y: Math.round(lineIndex * lineHeightPx * 100) / 100,
            width: laid.widths[idx],
            index: group[idx].index,
          });
          x += laid.widths[idx] + opts.wordGapPx;
        }
      });
      pageWords.sort((a, b) => a.index - b.index);
      pages.push({
        startSec: pageWords[0].startSec,
        endSec: pageWords[pageWords.length - 1].endSec,
        words: pageWords,
        lines: laid.lines.length,
        widthPx,
        heightPx: laid.lines.length * lineHeightPx,
        text: pageWords.map((w) => w.text).join(" "),
        sentenceIndex: words[group[0].index].sentenceIndex,
      });
    }
    i = j;
  }
  return pages;
}

export interface PageTransition {
  /** Frame (inclusive) where the page starts to fade in. */
  showFrame: number;
  /** Frame where the page is fully gone. */
  hideFrame: number;
}

export const ENTER_FRAMES = 3;
export const EXIT_FRAMES = 3;
export const RISE_PX = 12;

/**
 * Show/hide frames per page. Neighbouring pages (inside a sentence or across
 * a short sentence gap) have overlapping visibility windows; the state function
 * selects one page at a time so centered text never doubles
 * while words follow each other; after a pause of 0.5 s or more the next page
 * leads its first word by 3 frames and the previous one lingers 2 frames.
 */
export function pageTransitions(pages: CaptionPage[], fps: number): PageTransition[] {
  const leadFor = (gapSec: number) => (gapSec < 0.2 ? 1 : gapSec < 0.5 ? 2 : 3);
  return pages.map((page, index) => {
    const prevEnd = index > 0 ? pages[index - 1].endSec : -Infinity;
    const gapBefore = page.startSec - prevEnd;
    const nextStart = index < pages.length - 1 ? pages[index + 1].startSec : Infinity;
    const gapAfter = nextStart - page.endSec;
    const endFrame = Math.round(page.endSec * fps);
    // Short gaps: hand over with a symmetric cross-fade (sum of opacities stays ~1).
    // Long gaps (>= 0.5 s): the page lingers 2 frames, then fades out.
    const exitStart =
      gapAfter < 0.5 ? Math.round(nextStart * fps) - leadFor(gapAfter) : endFrame + 2;
    return {
      showFrame: Math.round(page.startSec * fps) - leadFor(gapBefore),
      hideFrame: exitStart + EXIT_FRAMES,
    };
  });
}

export interface PageState {
  page: CaptionPage;
  opacity: number;
  translateY: number;
  /** Index into page.words of the active word, or -1 before the first word. */
  activeWord: number;
}

export const DEFAULT_LEAD_FRAMES = 1;

/** Pure function used by the renderer and by tests: which pages are visible at a frame. */
export function captionStateAtFrame(
  pages: CaptionPage[],
  transitions: PageTransition[],
  frame: number,
  fps: number,
  leadFrames: number = DEFAULT_LEAD_FRAMES,
): PageState[] {
  const states: PageState[] = [];
  pages.forEach((page, index) => {
    const t = transitions[index];
    if (frame < t.showFrame || frame > t.hideFrame) return;
    const enter = Math.min(1, Math.max(0, (frame - t.showFrame) / ENTER_FRAMES));
    const exit = Math.min(1, Math.max(0, (t.hideFrame - frame) / EXIT_FRAMES));
    const opacity = Math.min(enter, exit);
    if (opacity <= 0) return;
    let active = -1;
    page.words.forEach((word, wordIndex) => {
      if (frame >= Math.round(word.startSec * fps) - leadFrames) active = wordIndex;
    });
    states.push({ page, opacity, translateY: (1 - enter) * RISE_PX, activeWord: active });
  });
  // Two centered pages composited at once create unreadable doubled text.
  // Hand off on the incoming page's first highlighted word instead. Keep the
  // selected page fully opaque during that short handoff.
  if (states.length > 1) {
    const incoming = states[states.length - 1];
    const handoffFrame = Math.round(incoming.page.startSec * fps) - leadFrames;
    const selected = frame >= handoffFrame ? incoming : states[0];
    return [{ ...selected, opacity: 1, translateY: 0 }];
  }
  return states;
}
