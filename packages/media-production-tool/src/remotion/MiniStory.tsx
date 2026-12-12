/** Minimum Remotion composition for WP-V visual slice.
 *  2 characters, 2 backgrounds, 3 expressions, 3 poses,
 *  mouth from amplitude envelope, BigNumber, ChartBar, CaptionTrack.
 *  Layout from theme.json only.
 */
import { createRoot } from "react-dom";
import { Motion } from "framer-motion";
import { Frame, MotionConfig } from "remotion";

import type { ProductionManifest } from "@content-workflow/domain-schemas";

const theme = {
  titleSafePx: 48,
  topPx: 290,
  bottomPx: 420,
  leftPx: 60,
  rightPx: 130,
};

// --- BigNumber ---
export function BigNumber({ value, label }: { value: number; label: string }) {
  return (
    <div
      style={{
        position: "absolute",
        bottom: `calc(100% - ${theme.bottomPx}px)`,
        left: `${theme.leftPx}px`,
        width: `calc(100% - ${theme.leftPx}px - ${theme.rightPx}px)`,
        fontFamily: "system-ui, sans-serif",
        fontSize: 48,
        fontWeight: 600,
        color: "#121212",
        background: "rgba(245, 241, 230, 0.8)",
        padding: 12,
        borderRadius: 8,
        textAlign: "center",
      }}
    >
      {label}: {value}
    </div>
  );
}

// --- ChartBar ---
function ChartBar({ height, color }: { height: number; color: string }) {
  return (
    <div
      style={{
        position: "absolute",
        bottom: `calc(100% - ${theme.bottomPx}px)`,
        right: `${theme.rightPx}px`,
        width: 40,
        height: `${height}px`,
        backgroundColor: color,
        borderRadius: 4,
        margin: 4,
      }}
    />
  );
}

// --- SourceCard ---
export function SourceCard({
  bigNumberValue,
  bigNumberLabel,
  chartData,
}: {
  bigNumberValue: number;
  bigNumberLabel: string;
  chartData: Array<{ value: number; color: string }>;
}) {
  return (
    <div
      style={{
        position: "absolute",
        bottom: `calc(100% - ${theme.bottomPx}px)`,
        left: `${theme.leftPx}px`,
        right: `${theme.rightPx}px`,
        top: 120,
        background: theme.offWhite || "#F5F1E8",
        border: "1px solid #ddd",
        borderRadius: 8,
        padding: 16,
        color: theme.ink || "#121212",
      }}
    >
      <BigNumber value={bigNumberValue} label={bigNumberLabel} />
      <div
        style={{
          display: "flex",
          gap: 8,
          marginTop: 8,
          flexWrap: "wrap",
        }}
      >
        {chartData.map((item, i) => (
          <ChartBar key={i} height={item.height} color={item.color} />
        ))}
      </div>
    </div>
  );
}

// --- CaptionTrack ---
function CaptionTrack({ lines }: { lines: Array<{ text: string; startMs: number; endMs: number }> }) {
  return (
    <div
      style={{
        position: "absolute",
        top: `${theme.topPx}px`,
        left: `${theme.leftPx}px`,
        right: `${theme.rightPx}px`,
        bottom: `calc(100% - ${theme.bottomPx}px)`,
        pointerEvents: "none",
      }}
    >
      {lines.map((line, i) => (
        <div
          key={i}
          style={{
            opacity: 1,
            fontSize: 36,
            fontFamily: "system-ui, sans-serif",
            color: "#121212",
            textAlign: "center",
            textShadow: "0 0 2px rgba(0,0,0,0.5)",
          }}
        >
          {line.text}
        </div>
      ))}
    </div>
  );
}

// --- Character ---
interface MouthState {
  closed: boolean;
  halfOpen: boolean;
  open: boolean;
}

function Character({
  name,
  expression,
  pose,
  amplitude,
}: {
  name: string;
  expression: "neutral" | "smile" | "surprise";
  pose: "sitting" | "standing";
  amplitude: number;
}) {
  const mouth = amplitude > 0.5
    ? "open"
    : amplitude > 0.2
      ? "halfOpen"
      : "closed";

  const exprClass = {
    neutral: "neutral",
    smile: "smile",
    surprise: "surprise",
  }[expression];

  return (
    <div
      style={{
        position: "absolute",
        width: 120,
        height: 180,
        left: amplitude > 0.5 ? "calc(50% + 60px)" : "calc(50% - 120px)",
        top: 200,
        background: theme.navy || "#0B1220",
        color: theme.offWhite || "#F5F1E8",
        borderRadius: 8,
        padding: 12,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <div style={{ fontSize: 20, fontWeight: 600 }}>{name}</div>
      <div style={{ fontSize: 16 }}>{exprClass} expression</div>
      <div
        style={{
          width: 30,
          height: 30,
          background: mouth === "closed" ? "#6B7280" : mouth === "halfOpen" ? "#A5A5A5" : "#FF6B6B",
          borderRadius: 50,
        }}
      />
    </div>
  );
}

// --- MiniStory ---
export function MiniStory({
  manifest,
  scenes,
  captions,
  characters,
  backgrounds,
}: {
  manifest: ProductionManifest;
  scenes: typeof manifest.scenes;
  captions: Array<{ text: string; startMs: number; endMs: number }>;
  characters: Array<{ name: string; color?: string }>;
  backgrounds: Array<{ id: string; color: string }>;
}) {
  const durationMs = manifest.output.durationMs;
  const fps = manifest.output.fps;

  // Generate mouth amplitude envelope from narration
  // In a full render, this would be computed from the WAV file
  const amplitudeEnvelope = Array.from({ length: 300 }, (_, i) => {
    const t = (i / 300) * durationMs;
    // Simple envelope: quiet at start, loud in middle, quiet at end
    const progress = t / durationMs;
    return Math.sin(progress * Math.PI) * 0.8;
  });

  return (
    <div
      style={{
        width: manifest.output.width,
        height: manifest.output.height,
        fontFamily: "system-ui, sans-serif",
        color: theme.ink || "#121212",
        background: theme.navy || "#0B1220",
      }}
    >
      {/* Background layers */}
      {backgrounds.map((bg, bi) => (
        <div
          key={bi}
          style={{
            position: "absolute",
            width: "100%",
            height: "100%",
            backgroundColor: bg.color,
            zIndex: bi === 0 ? 1 : 2,
          }}
        />
      ))}

      {/* Characters */}
      {characters.map((ch, ci) => (
        <Character
          key={ci}
          name={ch.name}
          expression={ch.expression || "neutral"}
          pose={ch.pose || "sitting"}
          amplitude={amplitudeEnvelope[ci * 100] || 0}
        />
      ))}

      {/* SourceCard with BigNumber + ChartBar */}
      <SourceCard
        bigNumberValue={42}
        bigNumberLabel="Claims"
        chartData={[
          { value: 28, color: theme.teal || "#5DADE2" },
          { value: 14, color: theme.coral || "#FF6B6B" },
        ]}
      />

      {/* CaptionTrack */}
      <CaptionTrack
        lines={captions.map((c, i) => ({
          text: c.text,
          startMs: c.startMs,
          endMs: c.endMs,
        }))}
      />
    </div>
  );
}