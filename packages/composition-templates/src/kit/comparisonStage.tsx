import React from "react";
import { interpolate, spring } from "remotion";
import type { KitTheme } from "./theme.js";
import { color } from "./theme.js";

/** Card text must not break inside a word: the longest word has to fit one card (about 300 px of text width). */
export function cardFontSize(value: string): number {
  const byLength = value.length > 28 ? 41 : value.length > 18 ? 47 : 53;
  const longest = Math.max(...value.split(/\s+/).map((word) => word.length), 1);
  return Math.max(30, Math.min(byLength, Math.floor(300 / (longest * 0.62))));
}

export interface ComparisonStageProps {
  theme: KitTheme;
  title: string;
  left: string;
  right: string;
  takeaway: string;
  source?: string;
  frame: number;
  fps: number;
  durationFrames: number;
  revealFrames?: Partial<Record<"left" | "right" | "takeaway", number>>;
}

/** A beat-length comparison: introduce the options, then reveal the conclusion. */
export function ComparisonStage({ theme, title, left, right, takeaway, source, frame, fps, durationFrames, revealFrames }: ComparisonStageProps) {
  const secondAt = revealFrames?.right ?? Math.round(durationFrames * 0.36);
  const takeawayAt = revealFrames?.takeaway ?? Math.round(durationFrames * 0.64);
  const first = spring({ frame: Math.max(0, frame - (revealFrames?.left ?? 0)), fps, config: { damping: 200 }, durationInFrames: Math.max(8, Math.round(fps * 0.45)) });
  const second = spring({ frame: Math.max(0, frame - secondAt), fps, config: { damping: 200 }, durationInFrames: Math.max(8, Math.round(fps * 0.45)) });
  const conclusion = interpolate(frame, [takeawayAt, takeawayAt + Math.max(8, Math.round(fps * 0.4))], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const card = (label: string, value: string, progress: number, accent: boolean): React.ReactNode => (
    <div style={{ flex: 1, minWidth: 0, height: 270, boxSizing: "border-box", padding: "26px 24px", borderRadius: 24, background: color(theme, "card"), border: `5px solid ${accent ? color(theme, "accent") : color(theme, "line")}`, boxShadow: "0 16px 36px rgba(28,25,20,0.12)", opacity: progress, transform: `translateY(${Math.round((1 - progress) * 38)}px)`, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
      <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 2, color: color(theme, "accent") }}>{label}</div>
      <div style={{ fontSize: cardFontSize(value), fontWeight: 800, lineHeight: 1.05, color: color(theme, "ink"), overflowWrap: "anywhere" }}>{value}</div>
    </div>
  );
  return (
    <div style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: "20px 14px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 22, fontFamily: 'Arial, "Liberation Sans", "Helvetica Neue", sans-serif', color: color(theme, "ink") }}>
      <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.08 }}>{title}</div>
      <div style={{ display: "flex", gap: 18, width: "100%" }}>
        {card("ONE SIDE", left, first, true)}
        {card("THE OTHER", right, second, false)}
      </div>
      <div style={{ minHeight: 112, padding: "16px 22px", boxSizing: "border-box", borderLeft: `10px solid ${color(theme, "highlight")}`, background: color(theme, "card"), borderRadius: 12, opacity: conclusion, transform: `translateY(${Math.round((1 - conclusion) * 24)}px)`, fontSize: 39, fontWeight: 700, lineHeight: 1.12 }}>{takeaway}</div>
      {source ? <div style={{ fontSize: 23, color: color(theme, "muted"), lineHeight: 1.15, opacity: conclusion }}>SOURCE: {source}</div> : null}
    </div>
  );
}
