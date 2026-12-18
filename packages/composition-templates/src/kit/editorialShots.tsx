import React from "react";
import { fitText } from "@remotion/layout-utils";
import { evolvePath } from "@remotion/paths";
import { interpolate, spring } from "remotion";
import { color, type KitTheme } from "./theme.js";

const FONT = 'Arial, "Liberation Sans", "Helvetica Neue", sans-serif';
const enter = (frame: number, at: number, fps: number) => spring({ frame: Math.max(0, frame - at), fps, config: { damping: 200 }, durationInFrames: Math.max(8, Math.round(fps * 0.4)) });
const fade = (frame: number, at: number, fps: number) => interpolate(frame, [at, at + Math.max(8, Math.round(fps * 0.35))], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

/** Fit fixed-width shot headlines in Chromium; SSR uses a conservative size for markup tests. */
function headlineSize(text: string, width: number, max: number, min: number): number {
  if (typeof document === "undefined") return Math.max(min, Math.min(max, Math.floor(width / Math.max(10, text.length * 0.65))));
  return Math.max(min, Math.min(max, fitText({ text, withinWidth: width, fontFamily: FONT, fontWeight: 800 }).fontSize));
}

export function EvidenceFocus(props: { theme: KitTheme; title: string; excerpt: string; highlight: string; source: string; frame: number; fps: number; durationFrames: number; highlightAt?: number }) {
  const { theme, title, excerpt, highlight, source, frame, fps, durationFrames } = props;
  const index = excerpt.toLocaleLowerCase().indexOf(highlight.toLocaleLowerCase());
  const at = props.highlightAt ?? Math.round(durationFrames * 0.5);
  const emphasis = fade(frame, at, fps);
  return <div style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: "22px 24px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 24, fontFamily: FONT, color: color(theme, "ink") }}>
    <div style={{ fontWeight: 800, fontSize: headlineSize(title, 850, 51, 36), lineHeight: 1.08 }}>{title}</div>
    <div style={{ background: color(theme, "card"), borderRadius: 18, border: `4px solid ${color(theme, "line")}`, boxShadow: "0 18px 36px rgba(28,25,20,0.14)", padding: "42px 38px", minHeight: 350, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
      <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: 2, color: color(theme, "accent") }}>SOURCE EXCERPT</div>
      <div style={{ fontSize: excerpt.length > 150 ? 34 : 42, lineHeight: 1.18, fontWeight: 650, overflowWrap: "anywhere" }}>
        {excerpt.slice(0, index)}<span style={{ background: `color-mix(in srgb, ${color(theme, "highlight")} ${Math.round(emphasis * 80)}%, transparent)`, borderBottom: `6px solid color-mix(in srgb, ${color(theme, "highlight")} ${Math.round(emphasis * 100)}%, transparent)`, padding: "0 3px" }}>{excerpt.slice(index, index + highlight.length)}</span>{excerpt.slice(index + highlight.length)}
      </div>
      <div style={{ width: `${Math.round(emphasis * 100)}%`, height: 7, background: color(theme, "accent"), borderRadius: 8 }} />
    </div>
    <div style={{ fontSize: 24, color: color(theme, "muted"), fontWeight: 700 }}>SOURCE: {source}</div>
  </div>;
}

export interface TimelineItem { label: string; detail: string }

export function TimelineReveal(props: { theme: KitTheme; title: string; items: TimelineItem[]; frame: number; fps: number; durationFrames: number; stepFrames?: number[] }) {
  const { theme, title, items, frame, fps, durationFrames } = props;
  const starts = items.map((_, index) => props.stepFrames?.[index] ?? Math.round((index / Math.max(1, items.length)) * durationFrames));
  const lineProgress = interpolate(frame, [starts[0] ?? 0, (starts[starts.length - 1] ?? 0) + Math.max(8, Math.round(fps * 0.4))], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const line = "M 34 20 L 34 555";
  const draw = evolvePath(lineProgress, line);
  return <div style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: "18px 28px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 28, fontFamily: FONT, color: color(theme, "ink") }}>
    <div style={{ fontSize: headlineSize(title, 835, 51, 36), fontWeight: 800, lineHeight: 1.08 }}>{title}</div>
    <div style={{ position: "relative", minHeight: 590 }}>
      <svg width="70" height="590" viewBox="0 0 70 590" style={{ position: "absolute", left: 0, top: 0 }}><path d={line} stroke={color(theme, "line")} strokeWidth={9} fill="none" /><path d={line} stroke={color(theme, "accent")} strokeWidth={9} fill="none" strokeDasharray={draw.strokeDasharray} strokeDashoffset={draw.strokeDashoffset} /></svg>
      {items.map((item, index) => {
        const progress = enter(frame, starts[index], fps);
        return <div key={`${item.label}:${index}`} style={{ position: "absolute", left: 0, right: 0, top: index * (590 / items.length), display: "flex", alignItems: "flex-start", gap: 22, opacity: progress, transform: `translateY(${Math.round((1 - progress) * 25)}px)` }}>
          <div style={{ flex: "0 0 68px", width: 68, height: 68, borderRadius: "50%", background: color(theme, "accent"), color: color(theme, "card"), display: "grid", placeItems: "center", fontSize: 35, fontWeight: 800 }}>{index + 1}</div>
          <div style={{ flex: 1, minWidth: 0, background: color(theme, "card"), borderRadius: 14, padding: "15px 22px", boxShadow: "0 10px 26px rgba(28,25,20,0.1)" }}><div style={{ fontSize: 35, fontWeight: 800, lineHeight: 1.07 }}>{item.label}</div><div style={{ fontSize: 27, marginTop: 8, color: color(theme, "muted"), lineHeight: 1.12 }}>{item.detail}</div></div>
        </div>;
      })}
    </div>
  </div>;
}

export function BeforeAfter(props: { theme: KitTheme; title: string; label: string; before: string; after: string; source?: string; frame: number; fps: number; durationFrames: number; afterAt?: number }) {
  const { theme, title, label, before, after, source, frame, fps, durationFrames } = props;
  const at = props.afterAt ?? Math.round(durationFrames * 0.5);
  const progress = fade(frame, at, fps);
  return <div style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: "22px 26px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 24, fontFamily: FONT, color: color(theme, "ink") }}>
    <div style={{ fontSize: headlineSize(title, 850, 51, 36), fontWeight: 800, lineHeight: 1.08 }}>{title}</div>
    <div style={{ background: color(theme, "card"), border: `4px solid ${color(theme, "line")}`, borderRadius: 22, padding: "35px 38px", minHeight: 370, boxSizing: "border-box", display: "flex", flexDirection: "column", justifyContent: "space-between", boxShadow: "0 18px 36px rgba(28,25,20,0.14)" }}>
      <div style={{ fontSize: 25, letterSpacing: 2, fontWeight: 800, color: color(theme, "accent") }}>{label}</div>
      <div style={{ position: "relative", minHeight: 160, display: "flex", alignItems: "center" }}>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", fontSize: before.length > 55 ? 40 : 51, lineHeight: 1.08, fontWeight: 800, color: color(theme, "muted"), opacity: frame < at ? 1 : 0, overflowWrap: "anywhere" }}>{before}</div>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", fontSize: after.length > 55 ? 40 : 51, lineHeight: 1.08, fontWeight: 800, opacity: progress, transform: `translateY(${Math.round((1 - progress) * 25)}px)`, overflowWrap: "anywhere" }}>{after}</div>
      </div>
      <div style={{ height: 10, borderRadius: 10, background: `linear-gradient(90deg, ${color(theme, "line")} ${Math.round((1 - progress) * 100)}%, ${color(theme, "highlight")} ${Math.round((1 - progress) * 100)}%)` }} />
    </div>
    {source ? <div style={{ fontSize: 24, color: color(theme, "muted"), fontWeight: 700 }}>SOURCE: {source}</div> : null}
  </div>;
}
