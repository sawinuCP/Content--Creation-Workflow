import type { CaptionPage, CaptionTrack, CaptionWord } from "@content-workflow/domain-schemas";

const MAX_LINE = 42;
const MAX_LINES = 2;
const MAX_CPS = 20;

export function pageCaptions(words: CaptionWord[]): CaptionPage[] {
  if (!words.length) return [];
  const pages: CaptionPage[] = [];
  let buffer: CaptionWord[] = [];

  const flush = () => {
    if (!buffer.length) return;
    const lines = wrapLines(buffer.map((w) => w.text).join(" "));
    pages.push({
      startMs: buffer[0].startMs,
      endMs: buffer[buffer.length - 1].endMs,
      lines,
    });
    buffer = [];
  };

  for (const word of words) {
    const trial = [...buffer, word];
    const text = trial.map((w) => w.text).join(" ");
    const duration = Math.max(1, trial[trial.length - 1].endMs - trial[0].startMs);
    const cps = (text.replace(/\s/g, "").length * 1000) / duration;
    const lines = wrapLines(text);
    if (buffer.length && (lines.length > MAX_LINES || cps > MAX_CPS || text.length > MAX_LINE * MAX_LINES)) {
      flush();
    }
    buffer.push(word);
  }
  flush();
  return pages;
}

function wrapLines(text: string): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > MAX_LINE && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, MAX_LINES);
}

export function toSrt(pages: CaptionPage[]): string {
  return pages
    .map((page, i) => {
      const next = pages[i + 1];
      const end = next && next.startMs < page.endMs ? next.startMs : page.endMs;
      if (end < page.startMs) {
        throw new Error("SRT timestamps are not monotonic");
      }
      return `${i + 1}\n${fmt(page.startMs)} --> ${fmt(end)}\n${page.lines.join("\n")}\n`;
    })
    .join("\n");
}

export function assertCaptionTiming(track: CaptionTrack): void {
  let prev = -1;
  for (const word of track.words) {
    if (word.startMs < prev || word.endMs <= word.startMs) {
      throw new Error("Word timings are not monotonic");
    }
    if (word.endMs > track.durationMs + 25) {
      throw new Error("Caption word exceeds narration duration");
    }
    prev = word.startMs;
  }
  for (let i = 0; i < track.pages.length; i++) {
    const page = track.pages[i];
    if (i > 0 && page.startMs < track.pages[i - 1].startMs) {
      throw new Error("SRT timestamps are not monotonic");
    }
    if (page.endMs > track.durationMs + 25) {
      throw new Error("Caption page exceeds narration duration");
    }
  }
}

function fmt(ms: number): string {
  const clamped = Math.max(0, ms);
  const h = Math.floor(clamped / 3600000);
  const m = Math.floor((clamped % 3600000) / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const milli = clamped % 1000;
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(milli, 3)}`;
}

export function buildCaptionTrack(
  words: CaptionWord[],
  durationMs: number,
  alignmentEngine: string,
  alignmentVersion: string,
): CaptionTrack {
  const track: CaptionTrack = {
    schemaVersion: "1.0",
    alignmentEngine,
    alignmentVersion,
    durationMs,
    words,
    pages: pageCaptions(words),
  };
  assertCaptionTiming(track);
  return track;
}
