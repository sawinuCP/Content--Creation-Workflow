import React from "react";
import { interpolate, spring } from "remotion";
import { color, type KitTheme } from "./theme.js";

/** A type-led hero with separate narration-cued emphasis and a quiet source line. */
export function EditorialHeadline(props: {
  theme: KitTheme; eyebrow?: string; headline: string; emphasis: string; detail?: string;
  frame: number; fps: number; emphasisAt?: number;
}): React.ReactNode {
  const { theme, eyebrow, headline, emphasis, detail, frame, fps } = props;
  const enter = spring({ frame, fps, config: { damping: 200 }, durationInFrames: Math.round(fps * 0.55) });
  const accentAt = props.emphasisAt ?? Math.round(fps * 0.65);
  const accent = spring({ frame: Math.max(0, frame - accentAt), fps, config: { damping: 200 }, durationInFrames: Math.round(fps * 0.5) });
  const detailProgress = interpolate(frame, [accentAt + 10, accentAt + 25], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const size = headline.length > 62 ? 57 : headline.length > 42 ? 67 : 79;
  return <div style={{ width: "100%", height: "100%", boxSizing: "border-box", padding: "36px 26px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start", gap: 30, color: color(theme, "ink"), fontFamily: 'Arial, "Liberation Sans", sans-serif' }}>
    {eyebrow ? <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: 3, textTransform: "uppercase", color: color(theme, "muted"), opacity: enter }}>{eyebrow}</div> : null}
    <div style={{ fontSize: size, lineHeight: 1.04, letterSpacing: -2, fontWeight: 900, maxWidth: "100%", overflowWrap: "anywhere", opacity: enter, transform: `translateY(${Math.round((1 - enter) * 32)}px)` }}>{headline}</div>
    <div style={{ width: 100 * accent, height: 7, borderRadius: 4, background: color(theme, "accent") }} />
    <div style={{ fontSize: Math.min(86, Math.max(55, 84 - Math.max(0, emphasis.length - 24) * 1.1)), lineHeight: 1.04, fontWeight: 900, color: color(theme, "accent"), maxWidth: "100%", overflowWrap: "anywhere", opacity: accent, transform: `translateY(${Math.round((1 - accent) * 28)}px)` }}>{emphasis}</div>
    {detail ? <div style={{ fontSize: 29, lineHeight: 1.2, fontWeight: 600, color: color(theme, "muted"), opacity: detailProgress, maxWidth: "90%" }}>{detail}</div> : null}
  </div>;
}

/** Small, unboxed supporting text for the footer slot. */
export function EditorialFootnote(props: { theme: KitTheme; text: string; frame: number; fps: number }): React.ReactNode {
  const reveal = spring({ frame: Math.max(0, props.frame - 8), fps: props.fps, config: { damping: 200 }, durationInFrames: Math.round(props.fps * 0.45) });
  return <div style={{ width: "100%", height: "100%", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 24, padding: "20px 26px", fontFamily: 'Arial, "Liberation Sans", sans-serif', color: color(props.theme, "muted"), opacity: reveal, transform: `translateY(${Math.round((1 - reveal) * 18)}px)` }}>
    <div style={{ flex: "0 0 54px", height: 5, borderRadius: 3, background: color(props.theme, "accent") }} />
    <div style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.16, overflowWrap: "anywhere" }}>{props.text}</div>
  </div>;
}
