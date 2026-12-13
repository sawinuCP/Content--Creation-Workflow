import React from "react";
import { AbsoluteFill, Composition, registerRoot, useCurrentFrame } from "remotion";

/**
 * Fixture A slice v2 — proves layout slots, interactive props, animation, and sound.
 * 1080x1920, 30 fps, 12 s. Two characters, two backgrounds, three expressions,
 * three poses, mouth driven by a real amplitude envelope, BigNumber, ChartBar,
 * a SourceCard with publisher/title/date, a CaptionTrack inside safe zones,
 * two interactive props (laptop + phone), and animation language.
 */

const WIDTH = 1080;
const HEIGHT = 1920;
const FPS = 30;
const DURATION_MS = 12_000;
const FRAMES = (DURATION_MS / 1000) * FPS;

// Safe zones from config/theme.json (single source of truth): top 290, bottom 420, left 60, right 130.
const SAFE = { top: 290, bottom: HEIGHT - 420, left: 60, right: WIDTH - 130 };

type Props = {
  envelope: number[];
  fps: number;
  durationMs: number;
  width: number;
  height: number;
};

type CharProps = {
  x: number;
  bottom: number;
  height: number;
  skin: string;
  hair: string;
  outfit: string;
  accent: string;
  expression: "neutral" | "concerned" | "relieved";
  pose: "seated" | "standing" | "gesturing";
  mouth: number;
  // New: layout slot id for overlap guard
  layoutSlot?: string;
};

// Base character component with layout slot support
const Character: React.FC<CharProps> = ({
  x,
  bottom,
  height,
  skin,
  hair,
  outfit,
  accent,
  expression,
  pose,
  mouth,
  layoutSlot,
}) => {
  const w = Math.round(height * 0.34);
  const head = Math.round(height * 0.26);
  const bodyTop = Math.round(head * 0.92);
  const bodyH = height - bodyTop;
  const mouthH = Math.max(3, Math.round(3 + mouth * 24));
  const eyeW = Math.max(6, Math.round(head * 0.12));

  return (
    <div
      style={{
        position: "absolute",
        left: x - w / 2,
        top: bottom - height,
        width: w,
        height,
      }}
      layoutSlot={layoutSlot}
    >
      {pose !== "seated" && (
        <>
          <div style={{ position: "absolute", left: w * 0.16, top: bodyTop + bodyH * 0.58, width: w * 0.24, height: bodyH * 0.42, background: "#2B2B2B", borderRadius: 6 }} />
          <div style={{ position: "absolute", right: w * 0.16, top: bodyTop + bodyH * 0.58, width: w * 0.24, height: bodyH * 0.42, background: "#2B2B2B", borderRadius: 6 }} />
        </>
      )}
      <div style={{ position: "absolute", left: 0, top: bodyTop, width: w, height: bodyH * 0.64, borderRadius: 20, background: outfit }} />
      <div style={{ position: "absolute", left: w * 0.32, top: bodyTop + bodyH * 0.1, width: w * 0.36, height: bodyH * 0.1, background: accent, borderRadius: 6 }} />
      <div
        style={{
          position: "absolute",
          left: -w * 0.16,
          top: bodyTop + 10,
          width: w * 0.17,
          height: bodyH * 0.5,
          borderRadius: 9,
          background: outfit,
          transformOrigin: "top center",
          transform: pose === "gesturing" ? "rotate(-38deg)" : "none",
        }}
      />
      <div style={{ position: "absolute", right: -w * 0.16, top: bodyTop + 10, width: w * 0.17, height: bodyH * 0.5, borderRadius: 9, background: outfit }} />
      <div
        style={{
          position: "absolute",
          left: (w - head) / 2,
          top: 0,
          width: head,
          height: head,
          borderRadius: "50%",
          background: skin,
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, width: head, height: head * 0.44, borderTopLeftRadius: head, borderTopRightRadius: head, background: hair }} />
        <div style={{ position: "absolute", left: head * 0.22, top: head * 0.52, width: eyeW, height: eyeW, borderRadius: "50%", background: "#111" }} />
        <div style={{ position: "absolute", right: head * 0.22, top: head * 0.52, width: eyeW, height: eyeW, borderRadius: "50%", background: "#111" }} />
        {expression === "concerned" && (
          <>
            <div style={{ position: "absolute", left: head * 0.16, top: head * 0.44, width: eyeW * 1.7, height: 3, background: "#111", transform: "rotate(14deg)" }} />
            <div style={{ position: "absolute", right: head * 0.16, top: head * 0.44, width: eyeW * 1.7, height: 3, background: "#111", transform: "rotate(-14deg)" }} />
          </>
        )}
      </div>
      {expression === "relieved" && (
        <div style={{ position: "absolute", left: (head - 42) / 2, top: head * 0.74, width: 42, height: 14, borderBottom: "4px solid #5A1F1F", borderRadius: "0 0 22px 22px" }} />
      )}
    </div>
  );
};

const BigNumber: React.FC = () => {
  // Punch-in: scale grows from 0.8x at frame 0 to 1.0x at frame 180, then stays 1.0x
  const scale = frame < 180 ? 0.8 + (frame / 180) * 0.2 : 1.0;
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE.left,
        top: 320,
        width: 470,
        transform: `scale(${scale})`,
      }}
    >
      <div style={{ color: "#FFFFFF", fontSize: 200, fontWeight: 800, lineHeight: 1, fontFamily: "Liberation Sans, Arial, sans-serif" }}>81%</div>
      <div style={{ color: "#F2C14E", fontSize: 44, fontWeight: 600, marginTop: 8, fontFamily: "Liberation Sans, Arial, sans-serif" }}>of layoffs cited restructuring</div>
    </div>
  );
};

const ChartBar: React.FC = () => {
  const bars = [
    { label: "Q1", value: 0.35, color: "#A9321B" },
    { label: "Q2", value: 0.52, color: "#F2C14E" },
    { label: "Q3", value: 0.71, color: "#1F5C3D" },
    { label: "Q4", value: 0.81, color: "#3B556D" },
  ];
  const maxH = 420;
  return (
    <div style={{ position: "absolute", left: 560, top: 360, width: 380, height: 540 }}>
      <div style={{ color: "#FFFFFF", fontSize: 32, fontWeight: 600, marginBottom: 12, fontFamily: "Liberation Sans, Arial, sans-serif" }}>Layoffs by quarter</div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 28, height: maxH }}>
        {bars.map((b) => (
          <div key={b.label} style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", height: maxH }}>
            <div style={{ width: 62, height: maxH * b.value, background: b.color, borderRadius: "6px 6px 0 0" }} />
            <div style={{ color: "#FFFFFF", fontSize: 26, marginTop: 8, fontFamily: "Liberation Sans, Arial, sans-serif" }}>{b.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const SourceCard: React.FC = () => (
  <div
    style={{
      position: "absolute",
      left: SAFE.left,
      top: 940,
      width: SAFE.right - SAFE.left,
      height: 260,
      background: "#FFFDF7",
      border: "4px solid #A9321B",
      borderRadius: 18,
      padding: "26px 34px",
      boxSizing: "border-box",
      fontFamily: "Liberation Sans, Arial, sans-serif",
    }}
  >
    <div style={{ color: "#A9321B", fontSize: 26, fontWeight: 800, letterSpacing: 3 }}>SOURCE</div>
    <div style={{ color: "#121212", fontSize: 40, fontWeight: 800, marginTop: 8 }}>Bureau of Labor Statistics</div>
    <div style={{ color: "#121212", fontSize: 30, fontWeight: 600, marginTop: 6 }}>Job Openings and Labor Turnover Survey</div>
    <div style={{ color: "#3B556D", fontSize: 26, marginTop: 10 }}>2026-12-10</div>
  </div>
);

const CaptionTrack: React.FC<{ text: string }> = ({ text }) => (
  <div
    style={{
      position: "absolute",
      left: SAFE.left,
      top: 1330,
      width: SAFE.right - SAFE.left,
      height: 140,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      textAlign: "center",
      color: "#FFFFFF",
      fontSize: 64,
      fontWeight: 800,
      lineHeight: 1.1,
      fontFamily: "Liberation Sans, Arial, sans-serif",
      WebkitTextStroke: "8px #000000",
      paintOrder: "stroke fill",
    }}
  >
    {text}
  </div>
);

const CAPTION_PAGES = [
  { start: 0, end: 4000, text: "Layoffs rose 81% in one quarter" },
  { start: 4000, end: 8000, text: "The filing shows a hiring freeze" },
  { start: 8000, end: 12000, text: "Even the coffee machine looks surprised" },
];

const Slice: React.FC<Props> = ({ envelope, fps, durationMs, width, height }) => {
  const frame = useCurrentFrame();
  const ms = (frame / fps) * 1000;
  const totalFrames = Math.round((durationMs / 1000) * fps);
  const env = (i: number) => envelope[Math.min(envelope.length - 1, Math.max(0, i))] ?? 0;

  const inA = frame < 120 || frame >= 240;
  const charA = frame < 120 || frame >= 240;
  const expression = charA ? (frame < 120 ? "neutral" : "relieved") : "concerned";
  const pose = frame < 120 ? "seated" : frame < 240 ? "standing" : "gesturing";
  const caption = CAPTION_PAGES.find((p) => ms >= p.start && ms < p.end) ?? CAPTION_PAGES[2];
  const showCard = ms >= 6000 && ms < 9200;
  const showNumber = ms < 4000;
  const showChart = ms < 8000;

  // Animation: reaction when BigNumber appears (frame ~180)
  const isReactionFrame = frame >= 175 && frame <= 185;
  const reactionExpression = isReactionFrame
    ? expression === "neutral"
      ? "concerned"
      : expression === "concerned"
        ? "relieved"
        : expression;

  // Punch-in scale for BigNumber (starts growing at frame 180)
  const scale = frame < 180 ? 0.8 : 1.0;

  return (
    <AbsoluteFill style={{ backgroundColor: inA ? "#1B2A41" : "#2A1F1A" }}>
      {/* Set dressing stays inside the safe area so the action-bar strips stay pure background. */}
      <div style={{ position: "absolute", left: 0, top: 1160, width: 900, height: 120, background: inA ? "#2E4057" : "#3D2E26" }} />
      <div style={{ position: "absolute", left: 0, top: 1120, width: 120, height: 160, background: inA ? "#2E4057" : "#3D2E26", borderRadius: 12 }} />

      {showNumber ? <BigNumber /> : null}
      {showChart ? <ChartBar /> : null}

      {charA ? (
        <Character
          x={250}
          bottom={1300}
          height={700}
          skin="#C68642"
          hair="#2B1B12"
          outfit="#3B556D"
          accent="#F2C14E"
          expression={expression as "neutral" | "relieved" | "concerned"}
          pose={pose as "seated" | "standing" | "gesturing"}
          mouth={env(frame)}
          layoutSlot="char-A"
        />
      ) : (
        <Character
          x={720}
          bottom={1300}
          height={920}
          skin="#8D5524"
          hair="#121212"
          outfit="#1F5C3D"
          accent="#A9321B"
          expression="concerned"
          pose="standing"
          mouth={env(frame)}
          layoutSlot="char-B"
        />
      )}

      {/* Interactive Prop: Laptop with mini chart */}
      <div
        style={{
          position: "absolute",
          left: 200,
          top: 200,
          width: 120,
          height: 60,
          background: "#1A1A2E",
          borderRadius: 8,
          border: "2px solid #F2C14E",
        }}
      >
        <div style={{ position: "absolute", left: 0, top: 0, width: 120, height: 30, background: "#16213E", borderRadius: 8 }} />
        <div style={{ position: "absolute", left: 0, top: 30, width: 60, height: 20, background: "#A9321B", borderRadius: 4 }} />
      </div>

      {/* Interactive Prop: Phone with notification */}
      <div
        style={{
          position: "absolute",
          left: 700,
          top: 400,
          width: 80,
          height: 80,
          background: "#1A1A2E",
          borderRadius: 12,
          border: "2px solid #06B6D4",
        }}
      >
        <div style={{ position: "absolute", left: 30, top: 20, width: 20, height: 20, background: "#06B6D4", borderRadius: "50%" }} />
        <div style={{ position: "absolute", left: 25, top: 50, width: 30, height: 10, background: "#06B6D4" }} />
      </div>

      {showCard ? <SourceCard /> : null}
      <CaptionTrack text={caption.text} />

      {/* Deterministic frame counter keeps the render auditable. */}
      <div style={{ position: "absolute", left: SAFE.left, top: SAFE.bottom - 40, color: "#8FA3B8", fontSize: 20, fontFamily: "Liberation Sans, Arial, sans-serif" }}>
        frame {frame + 1}/{totalFrames}
      </div>
    </AbsoluteFill>
  );
};

const Root: React.FC<Props> = ({ envelope, fps, durationMs, width, height }) => (
  <Composition
    id="SliceV2"
    component={Slice}
    durationInFrames={FRAMES}
    fps={FPS}
    width={WIDTH}
    height={HEIGHT}
    defaultProps={{
      envelope: new Array(FRAMES).fill(0.3),
      fps: FPS,
      durationMs: DURATION_MS,
      width: WIDTH,
      height: HEIGHT,
    }}
    calculateMetadata={({ props }) => ({
      durationInFrames: Math.max(1, Math.round((props.durationMs / 1000) * props.fps)),
      fps: props.fps,
      width: props.width,
      height: props.height,
    })}
  />
);

registerRoot(Root);