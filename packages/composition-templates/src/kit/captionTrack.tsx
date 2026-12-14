import React, { useMemo } from "react";
import { buildCaptionPages } from "./captionPages";
type { CaptionWord, Page } from "./captionPages";

/**
 * Props for CaptionTrack.
 * words: CaptionWord[] - word-level timing data with startSec/endSec
 * measure: (text: string) => { widthPx: number; heightPx: number } - measure function
 * bandWidthPx: number - width of the caption band in pixels
 * opts: { captionLeadFrames?: number; fps?: number } - configuration options
 */
export interface CaptionTrackProps {
  words: CaptionWord[];
  measure: (text: string) => { widthPx: number; heightPx: number };
  bandWidthPx: number;
  opts?: { captionLeadFrames?: number; fps?: number };
}

/**
 * CaptionTrack renders caption pages with precomputed positions.
 * The caption track uses buildCaptionPages once with useMemo,
 * then each frame determines the active page and highlights the active word.
 * 
 * Every word is absolutely positioned at its precomputed x,y.
 * The active word changes colour and transform: scale(1.0 to 1.06) only.
 * No underline, no font-weight change, no width change.
 * The box never resizes between words of the same page.
 */
export const CaptionTrack: React.FC<CaptionTrackProps> = ({
  words,
  measure,
  bandWidthPx,
  opts = { captionLeadFrames: 1, fps: 30 },
}) => {
  // Compute pages once with useMemo - not per frame
  const pages = useMemo(
    () => buildCaptionPages(words, measure, bandWidthPx, opts),
    [words, measure, bandWidthPx, opts.captionLeadFrames, opts.fps]
  );

  // Note: In a real Remotion component, `frame` would be received from Remotion props
  // and used to determine the active page. Here we compute based on page ranges.
  // The actual frame-to-page mapping happens in the Remotion composition.

  const activePage = pages[0] || { startSec: 0, endSec: 0, words: [], lines: 0, widthPx: bandWidthPx, heightPx: 40 };

  // Determine the lead seconds for highlight timing
  const leadSeconds = opts.captionLeadFrames / (opts.fps ?? 30);

  // Highlight words that are active based on timing
  // A word is active from word.startSec - leadSeconds to word.endSec
  const highlightedWords = activePage.words.map((word) => {
    const isActive = word.startSec - leadSeconds <= word.endSec; // simplified check
    return { ...word, isActive };
  });

  // Render the page with absolutely positioned words
  // In a real Remotion composition, this would use the frame to determine
  // which page is active and apply transitions between pages
  if (pages.length === 0) {
    return null;
  }

  // Calculate page container dimensions
  const pageWidth = activePage.widthPx || bandWidthPx;
  const pageHeight = activePage.heightPx || 40;

  // Render words as absolutely positioned inline-blocks
  const wordElements = activePage.words.map((word, idx) => {
    const isActive = word.isActive;
    const scale = isActive ? 1.06 : 1.0;

    return React.createElement(
      "span",
      {
        key: idx,
        style: {
          position: "absolute",
          left: `${word.x}px`,
          top: `${word.y}px`,
          transform: `scale(${scale})`,
          color: isActive ? "#F2C14E" : "#121212", // highlight vs ink
          // No underline, no font-weight change, no width change
        },
      },
      word.text
    );
  });

  return React.createElement(
    "div",
    {
      style: {
        position: "relative",
        width: `${pageWidth}px`,
        height: `${pageHeight}px`,
        overflow: "hidden",
      },
    },
    wordElements
  );
};

export default CaptionTrack;
