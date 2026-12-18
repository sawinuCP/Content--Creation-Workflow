import React from "react";
import { darkenHex } from "./rig.js";
import { idleWeight, walkIn } from "./actingMath.js";
import { Freeze, Img, OffthreadVideo, interpolate, spring, staticFile } from "remotion";
import { mediaFramingStyle } from "./mediaFraming.js";
import { mediaLayerStyle } from "./mediaLayerMotion.js";
export { EvidenceFocus, TimelineReveal, BeforeAfter } from "./editorialShots.js";
import { EvidenceFocus, TimelineReveal, BeforeAfter, type TimelineItem } from "./editorialShots.js";
export { ComparisonStage } from "./comparisonStage.js";
import { ComparisonStage } from "./comparisonStage.js";
import {
  CONFETTI_FRAMES,
  SHAKE_FRAMES,
  actionProgress,
  arrowGeometry,
  confettiPieces,
  confettiPose,
  countUpNumber,
  countUpText,
  popPulse,
  punchScale,
  popSpring,
  shakeOffset,
} from "./effects.js";
import { measureText } from "@remotion/layout-utils";
import {
  blinkAt,
  characterParts,
  makeEnvelope,
  mouthAt,
  BROW_STATES,
  type BrowState,
  type MouthShape,
  type Pose,
} from "./rig.js";
import { CinematicLayer, cameraPush } from "./cinematic.js";
import { UnderFloor } from "./settings.js";
import { barGrow, enterMotion, seedFrom, type EnterMotion } from "./motion.js";
import { characterPalette, color, contrastRatio, TEXT_CONTRAST_MIN, type KitTheme } from "./theme.js";
import { CAPTION_BAND, FULL_FLOOR_SHIFT, isFullLayout, type EpisodeBox } from "./episodeLayout.js";
import {
  buildCaptionPages,
  captionStateAtFrame,
  DEFAULT_LEAD_FRAMES,
  pageTransitions,
  type Measure,
} from "./captionPages.js";
import type { EpisodeSpec, ResolvedComponent, ResolvedScene, TimingWord } from "./episode.js";
import { sceneAtFrame } from "./episodeTimeline.js";
import { SettingBackdrop } from "./settings.js";
import { SceneFraming } from "./frames.js";
import { organicAmp } from "./noise.js";

const FONT = 'Arial, "Liberation Sans", "Helvetica Neue", sans-serif';

function str(props: Record<string, unknown>, key: string, fallback = ""): string {
  const value = props[key];
  return typeof value === "string" ? value : fallback;
}

function numProp(props: Record<string, unknown>, key: string, fallback = 0): number {
  const value = props[key];
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function boolProp(props: Record<string, unknown>, key: string): boolean {
  return props[key] === true;
}

function motionFor(props: { theme: KitTheme; frame: number; fps: number; index: number; seed: string }): EnterMotion {
  const start = Math.min(0.3, props.index * 0.1) * props.fps;
  return enterMotion(Math.max(0, props.frame - start), props.fps, seedFrom(props.seed));
}

/** Full-screen layouts hand big boxes to components, so they are drawn at 1/k size and scaled up. The lone hero gets the most. */
function fullContentScale(layout: string, slot: string, type: string): number {
  if (!isFullLayout(layout as never) || type === "Character") return 1;
  if (slot === "footer") return 1.3;
  // Wide, text-heavy templates are designed for the full box width: a smaller boost keeps their words from breaking.
  if (["ComparisonStage", "EvidenceFocus", "TimelineReveal", "BeforeAfter"].includes(type)) return 1.12;
  if (type === "TranslatorSplit") return 1.25;
  return layout === "hero" ? 1.6 : 1.4;
}

function Slot(props: { box: EpisodeBox; motion: EnterMotion; children: React.ReactNode; slot?: string; contentScale?: number }) {
  const { box, motion } = props;
  const k = props.contentScale ?? 1;
  return (
    <div
      data-slot={props.slot}
      style={{
        position: "absolute",
        left: box.left,
        top: box.top,
        width: box.right - box.left,
        height: box.bottom - box.top,
        opacity: motion.opacity,
        transform: `translateY(${motion.translateY}px) scale(${motion.scale})`,
        transformOrigin: "center center",
      }}
    >
      {k === 1 ? (
        props.children
      ) : (
        // Full-screen layouts give big boxes: render the component at 1/k of the box and scale it up so type and padding grow with it.
        <div style={{ width: (box.right - box.left) / k, height: (box.bottom - box.top) / k, transform: `scale(${k})`, transformOrigin: "top left", display: "flex", flexDirection: "column", justifyContent: "center" }}>
          {props.children}
        </div>
      )}
    </div>
  );
}

function Kicker(props: { theme: KitTheme; text: string }) {
  return (
    <div style={{ fontFamily: FONT, fontSize: 24, fontWeight: 800, letterSpacing: 3, color: color(props.theme, "accent") }}>
      {props.text}
    </div>
  );
}

function Panel(props: { theme: KitTheme; children: React.ReactNode; dashed?: boolean }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        backgroundColor: color(props.theme, "card"),
        border: `${props.dashed ? 3 : 4}px ${props.dashed ? "dashed" : "solid"} ${color(props.theme, "line")}`,
        borderRadius: 20,
        padding: 24,
        boxShadow: "0 18px 44px rgba(0,0,0,0.16)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {props.children}
    </div>
  );
}

export function BigNumber(props: { theme: KitTheme; value: string; label: string; sub?: string; frame: number; fps: number }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 10, fontFamily: FONT }}>
      <div style={{ fontSize: 178, fontWeight: 800, lineHeight: 0.96, color: color(props.theme, "accent"), letterSpacing: -4 }}>
        {countUpText(props.value, props.frame, props.fps)}
      </div>
      <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.08, color: color(props.theme, "ink") }}>{props.label}</div>
      {props.sub ? <div style={{ fontSize: 32, fontWeight: 600, color: color(props.theme, "muted") }}>{props.sub}</div> : null}
    </div>
  );
}

export function ChartBar(props: {
  theme: KitTheme;
  title: string;
  points: Array<{ label: string; value: number }>;
  delta?: string;
  unit?: string;
  frame: number;
  fps: number;
}) {
  const max = Math.max(...props.points.map((point) => point.value), 1);
  return (
    <Panel theme={props.theme}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <div style={{ fontSize: 34, fontWeight: 800, color: color(props.theme, "ink") }}>{props.title}</div>
        {props.delta ? (
          <div style={{ fontSize: 28, fontWeight: 800, color: color(props.theme, "white"), backgroundColor: color(props.theme, "accent"), borderRadius: 8, padding: "4px 12px" }}>
            {props.delta}
          </div>
        ) : null}
      </div>
      <div style={{ flex: 1, display: "flex", alignItems: "flex-end", gap: 30, paddingTop: 8 }}>
        {props.points.map((point, index) => {
          const grow = barGrow(props.frame, props.fps, index);
          return (
            <div key={point.label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
              <div style={{ fontSize: 26, fontWeight: 800, color: color(props.theme, "ink") }}>{point.value}</div>
              <div
                style={{
                  width: "100%",
                  height: Math.max(8, (point.value / max) * 190) * grow,
                  borderRadius: 10,
                  backgroundColor: index === 0 ? color(props.theme, "accent") : color(props.theme, "muted"),
                }}
              />
              <div style={{ fontSize: 24, fontWeight: 600, color: color(props.theme, "muted") }}>{point.label}</div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export function SourceCard(props: { theme: KitTheme; label?: string; publisher: string; title: string }) {
  return (
    <Panel theme={props.theme} dashed>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 6 }}>
        <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 2, color: color(props.theme, "accent") }}>{props.label ?? "SOURCE"}</div>
        <div style={{ fontSize: 34, fontWeight: 800, color: color(props.theme, "ink") }}>{props.publisher}</div>
        <div style={{ fontSize: 26, fontWeight: 600, color: color(props.theme, "muted") }}>{props.title}</div>
      </div>
    </Panel>
  );
}

export function PercentFill(props: { theme: KitTheme; percent: number; label: string; source?: string; frame: number; fps: number }) {
  const grow = spring({ frame: props.frame, fps: props.fps, config: { damping: 18, mass: 0.7, stiffness: 110 }, durationInFrames: Math.round(props.fps * 0.5) });
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 8, fontFamily: FONT }}>
      <div style={{ fontSize: 184, fontWeight: 800, lineHeight: 0.95, color: color(props.theme, "accent") }}>{Math.round(countUpNumber(props.percent, props.frame, props.fps))}%</div>
      <div style={{ height: 26, borderRadius: 13, backgroundColor: color(props.theme, "line"), overflow: "hidden" }}>
        <div style={{ width: `${props.percent * grow}%`, height: "100%", backgroundColor: color(props.theme, "accent") }} />
      </div>
      <div style={{ fontSize: 36, fontWeight: 700, lineHeight: 1.12, color: color(props.theme, "ink") }}>{props.label}</div>
      {props.source ? <div style={{ fontSize: 24, color: color(props.theme, "muted") }}>{props.source}</div> : null}
    </div>
  );
}

export function Phone(props: { theme: KitTheme; notification: string; buzz?: boolean; frame: number; fps: number }) {
  const phase = Math.min(1, props.frame / Math.max(1, props.fps * 0.45));
  const wobble = props.buzz ? Math.sin(phase * Math.PI * 8) * (1 - phase) * 7 : 0;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div
        data-prop="phone"
        style={{
          width: "86%",
          height: "100%",
          boxSizing: "border-box",
          backgroundColor: color(props.theme, "ink"),
          borderRadius: 22,
          padding: 8,
          transform: `translateX(${wobble}px) rotate(${wobble * 0.4}deg)`,
          boxShadow: "0 14px 30px rgba(0,0,0,0.22)",
        }}
      >
        <div style={{ width: "100%", height: "100%", boxSizing: "border-box", backgroundColor: color(props.theme, "card"), borderRadius: 16, padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: color(props.theme, "accent") }}>NOTIFICATION</div>
          <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.1, color: color(props.theme, "ink") }}>{props.notification}</div>
          <div style={{ flex: 1, borderRadius: 8, backgroundColor: color(props.theme, "highlight") }} />
        </div>
      </div>
    </div>
  );
}

export function PunchlineCard(props: { theme: KitTheme; label: string; left: string; right: string; frame: number; fps: number }) {
  const tilt = -2.5;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        backgroundColor: color(props.theme, "highlight"),
        border: `5px solid ${color(props.theme, "ink")}`,
        borderRadius: 18,
        padding: 20,
        transform: `rotate(${tilt}deg)`,
        boxShadow: "0 20px 36px rgba(0,0,0,0.2)",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        fontFamily: FONT,
      }}
    >
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 2, color: color(props.theme, "ink") }}>{props.label}</div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 8 }}>
        <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.05, color: color(props.theme, "ink") }}>“{props.left}”</div>
        <div style={{ fontSize: 26, fontWeight: 800, color: color(props.theme, "accent") }}>vs</div>
        <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.05, color: color(props.theme, "ink") }}>“{props.right}”</div>
      </div>
    </div>
  );
}

export function Laptop(props: {
  theme: KitTheme;
  title: string;
  bars: Array<{ label: string; value: number }>;
  frame: number;
  fps: number;
}) {
  const max = Math.max(...props.bars.map((bar) => bar.value), 1);
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
      <div
        data-prop="laptop"
        style={{
          width: "100%",
          height: "82%",
          boxSizing: "border-box",
          backgroundColor: color(props.theme, "ink"),
          borderRadius: 12,
          padding: 8,
          boxShadow: "0 12px 26px rgba(0,0,0,0.22)",
        }}
      >
        <div style={{ width: "100%", height: "100%", boxSizing: "border-box", backgroundColor: color(props.theme, "card"), borderRadius: 6, padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: color(props.theme, "accent") }}>{props.title}</div>
          <div style={{ flex: 1, display: "flex", alignItems: "flex-end", gap: 8 }}>
            {props.bars.map((bar, index) => (
              <div key={bar.label} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3 }}>
                <div
                  style={{
                    width: "100%",
                    height: Math.max(4, (bar.value / max) * 70) * barGrow(props.frame, props.fps, index),
                    backgroundColor: index === 0 ? color(props.theme, "accent") : color(props.theme, "muted"),
                    borderRadius: 3,
                  }}
                />
                <div style={{ fontSize: 11, fontWeight: 700, color: color(props.theme, "muted") }}>{bar.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div style={{ width: "118%", marginLeft: "-9%", height: 12, borderRadius: 4, backgroundColor: color(props.theme, "line") }} />
    </div>
  );
}

export function CoffeeMug(props: { theme: KitTheme; label?: string; frame: number; fps: number }) {
  const t = props.frame / props.fps;
  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      {[0, 1, 2].map((index) => {
        const rise = ((t * 26 + index * 15) % 44);
        return (
          <div
            key={index}
            style={{
              position: "absolute",
              bottom: 66 + rise,
              left: 20 + index * 12,
              width: 8,
              height: 22,
              borderRadius: 4,
              backgroundColor: color(props.theme, "line"),
              opacity: Math.max(0.1, 0.55 - rise / 80),
            }}
          />
        );
      })}
      <div
        data-prop="mug"
        style={{
          width: 62,
          height: 64,
          border: `5px solid ${color(props.theme, "ink")}`,
          borderTop: "none",
          borderRadius: "0 0 14px 14px",
          backgroundColor: color(props.theme, "white"),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 12,
          fontWeight: 800,
          color: color(props.theme, "accent"),
        }}
      >
        {props.label ?? ""}
      </div>
    </div>
  );
}

export function StatCompare(props: {
  theme: KitTheme;
  a: { label: string; value: string };
  b: { label: string; value: string };
  delta?: string;
  caption?: string;
  frame: number;
  fps: number;
}) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: 8, fontFamily: FONT }}>
      <div style={{ display: "flex", gap: 14, alignItems: "stretch", flex: 1 }}>
        {[props.a, props.b].map((item, index) => (
          <div
            key={item.label}
            style={{
              flex: 1,
              backgroundColor: index === 0 ? color(props.theme, "accent") : color(props.theme, "card"),
              border: `3px solid ${color(props.theme, index === 0 ? "accent" : "line")}`,
              borderRadius: 16,
              padding: 14,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              gap: 4,
            }}
          >
            <div style={{ fontSize: 20, fontWeight: 800, color: color(props.theme, index === 0 ? "white" : "muted") }}>{item.label}</div>
            <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1, color: color(props.theme, index === 0 ? "white" : "ink") }}>{item.value}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontSize: 26, fontWeight: 600, color: color(props.theme, "muted") }}>{props.caption ?? ""}</div>
        {props.delta ? <div style={{ fontSize: 26, fontWeight: 800, color: color(props.theme, "accent") }}>{props.delta}</div> : null}
      </div>
    </div>
  );
}

export function Callout(props: { theme: KitTheme; text: string; sub?: string; frame: number; fps: number }) {
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 10, fontFamily: FONT }}>
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: 2, color: color(props.theme, "accent") }}>THE POINT</div>
      <div
        style={{
          alignSelf: "flex-start",
          backgroundColor: color(props.theme, "highlight"),
          border: `4px solid ${color(props.theme, "ink")}`,
          borderRadius: 12,
          padding: "10px 18px",
          fontSize: 58,
          fontWeight: 800,
          lineHeight: 1.02,
          color: color(props.theme, "ink"),
          transform: "rotate(-2deg)",
          boxShadow: "0 12px 26px rgba(0,0,0,0.18)",
        }}
      >
        {props.text}
      </div>
      {props.sub ? <div style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.18, color: color(props.theme, "muted") }}>{props.sub}</div> : null}
    </div>
  );
}

export function CtaQuestion(props: { theme: KitTheme; question: string; cta: string; frame: number; fps: number }) {
  const pulse = 1 + Math.sin((props.frame / props.fps) * Math.PI * 2) * 0.02;
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", gap: 18, fontFamily: FONT }}>
      <div style={{ fontSize: 26, fontWeight: 800, letterSpacing: 3, color: color(props.theme, "accent") }}>YOUR TURN</div>
      <div style={{ fontSize: 66, fontWeight: 800, lineHeight: 1.04, color: color(props.theme, "ink") }}>{props.question}</div>
      <div
        style={{
          alignSelf: "flex-start",
          backgroundColor: color(props.theme, "accent"),
          color: color(props.theme, "white"),
          borderRadius: 999,
          padding: "12px 24px",
          fontSize: 30,
          fontWeight: 800,
          transform: `scale(${pulse})`,
          transformOrigin: "left center",
        }}
      >
        {props.cta}
      </div>
    </div>
  );
}

function RigPartView(props: { part: ReturnType<typeof characterParts>[number] }) {
  const { part } = props;
  if (part.kind === "circle") {
    return <circle cx={part.cx} cy={part.cy} r={part.r} fill={part.fill} transform={part.transform} />;
  }
  if (part.kind === "ellipse") {
    return <ellipse cx={part.cx} cy={part.cy} rx={part.rx} ry={part.ry} fill={part.fill} stroke={part.stroke} strokeWidth={part.strokeWidth} transform={part.transform} />;
  }
  if (part.kind === "rect") {
    return (
      <rect
        x={part.x}
        y={part.y}
        width={part.width}
        height={part.height}
        rx={part.rx}
        fill={part.fill}
        stroke={part.stroke}
        strokeWidth={part.strokeWidth}
        transform={part.transform}
      />
    );
  }
  return <path d={part.d} fill={part.fill} stroke={part.stroke} strokeWidth={part.strokeWidth} strokeLinecap="round" transform={part.transform} />;
}

export function Character(props: {
  theme: KitTheme;
  pose: Pose;
  box: EpisodeBox;
  seed: number;
  localFrame: number;
  globalFrame: number;
  fps: number;
  skin?: number;
  hair?: number;
  hairStyle?: number;
  jacketIndex?: number;
  glasses?: boolean;
  mouthFrames?: number[];
  /** Force an eyebrow state (otherwise it follows the pose). */
  brow?: BrowState;
  /** Canvas point (px) the chosen hand reaches toward; clamped to the arm's reach. */
  reach?: { hand: "left" | "right"; x: number; y: number };
  lookTarget?: "camera" | "prop" | "other";
  enter?: "left" | "right";
}) {
  const palette = characterPalette(props.theme);
  const skin = palette.skins[(props.skin ?? 0) % palette.skins.length];
  const hair = palette.hairs[(props.hair ?? 0) % palette.hairs.length];
  const shirt = palette.shirts[(props.skin ?? 0) % palette.shirts.length];
  const jacket = palette.jackets[(props.jacketIndex ?? props.hair ?? 0) % palette.jackets.length];
  const boxWidth = props.box.right - props.box.left;
  const boxHeight = props.box.bottom - props.box.top;
  const height = Math.min(boxHeight, boxWidth * 2);
  const blend = spring({
    frame: props.localFrame,
    fps: props.fps,
    config: { damping: 12, mass: 0.7, stiffness: 120 },
    durationInFrames: Math.max(1, Math.round(props.fps * 0.4)),
  });
  const breathing = Math.sin((props.localFrame / props.fps) * (Math.PI * 2) / 4.5) * 2;
  const headBob = Math.sin((props.localFrame / props.fps) * (Math.PI * 2) / 3.2) * 1.6;
  const blink = blinkAt(props.globalFrame, props.fps, props.seed);
  const mouth: MouthShape = mouthAt(props.globalFrame, props.mouthFrames);
  const brow: BrowState = props.brow ?? (
    props.pose === "surprised" ? "raised" : props.pose === "thinking" ? "worried" : props.pose === "smug" ? "smug" : "neutral");
  const scale = height / 400;
  const svgLeft = (props.box.left + props.box.right) / 2 - height * 0.25;
  const svgTop = props.box.bottom - height;
  const handTargets = props.reach
    ? { [props.reach.hand]: [(props.reach.x - svgLeft) / scale, (props.reach.y - svgTop) / scale] as [number, number] }
    : undefined;
  const idle = idleWeight(props.localFrame, props.fps);
  // Noise-driven sway layered on the sine idle: smooth, seeded, never random.
  const organicTorso = organicAmp(`idle:${props.seed}`, props.localFrame, 0.9, 0.013, 0);
  const organicShift = organicAmp(`idle:${props.seed}`, props.localFrame, 1.8, 0.011, 1);
  const walk = walkIn(props.enter, props.localFrame, { centerX: (props.box.left + props.box.right) / 2, halfWidth: height * 0.25 });
  const parts = characterParts({
    handTargets,
    lookTarget: props.lookTarget,
    legSwingDeg: walk.leftLegDeg,
    pose: props.pose,
    fromPose: "standing",
    poseProgress: Math.max(0, Math.min(1.15, blend)),
    height,
    skin,
    hair,
    shirt,
    jacket,
    accent: color(props.theme, "accent"),
    trousers: color(props.theme, "ink"),
    hairStyle: props.hairStyle,
    brow,
    mouth,
    blink,
    breathing,
    headBob,
    glasses: props.glasses,
  });
  return (
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", overflow: "visible", transform: `translateX(${(walk.offsetX + idle.shiftPx + organicShift).toFixed(2)}px)` }}>
      <svg viewBox="0 0 200 400" width={height * 0.5} height={height} aria-hidden style={{ overflow: "visible", transform: `rotate(${(idle.torsoDeg + organicTorso).toFixed(3)}deg)`, transformOrigin: "50% 100%" }}>
        {parts.map((part) => (
          <RigPartView key={part.id} part={part} />
        ))}
      </svg>
    </div>
  );
}

export const CAPTION_FONT_SIZE = 44;
export const CAPTION_FONT_WEIGHT = 800;
const CAPTION_PAD_X = 22;
const CAPTION_PAD_Y = 12;

/** Real font metrics in the browser; a conservative estimate in Node tests. */
export function makeCaptionMeasure(fontSize: number = CAPTION_FONT_SIZE): Measure {
  return (text: string) => {
    try {
      if (typeof document !== "undefined") {
        return measureText({ text, fontFamily: FONT, fontSize, fontWeight: String(CAPTION_FONT_WEIGHT) }).width;
      }
    } catch {
      /* fall through to the estimate */
    }
    return text.length * fontSize * 0.6;
  };
}

/**
 * Pages are computed once per spec (useMemo); a page never reflows. Only the
 * active word changes colour and scale (transform), so the yellow box keeps the
 * same size and every word keeps the same x/y while the voice moves along it.
 */
export function CaptionTrack(props: {
  theme: KitTheme;
  words: TimingWord[];
  globalFrame: number;
  fps: number;
  fallback: string;
  leadFrames?: number;
  band?: { top: number; bottom: number; left: number; right: number };
}) {
  const band = props.band ?? { top: CAPTION_BAND.top, bottom: CAPTION_BAND.bottom, left: 60, right: 950 };
  const innerWidth = band.right - band.left - 2 * CAPTION_PAD_X - 24;
  const pages = React.useMemo(
    () => buildCaptionPages(props.words, makeCaptionMeasure(), { maxWidthPx: innerWidth }),
    [props.words, innerWidth],
  );
  const transitions = React.useMemo(() => pageTransitions(pages, props.fps), [pages, props.fps]);
  const states = captionStateAtFrame(pages, transitions, props.globalFrame, props.fps, props.leadFrames ?? DEFAULT_LEAD_FRAMES);
  const centerX = (band.left + band.right) / 2;
  const centerY = (band.top + band.bottom) / 2;
  const lineHeightPx = CAPTION_FONT_SIZE * 1.12;
  const highlightText = contrastRatio(color(props.theme, "accent"), color(props.theme, "highlight")) >= TEXT_CONTRAST_MIN
    ? color(props.theme, "accent")
    : color(props.theme, "ink");
  return (
    <div data-slot="caption-layer" style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
      {states.map((state) => {
        const page = state.page;
        const boxWidth = Math.ceil(page.widthPx) + 2 * CAPTION_PAD_X;
        const boxHeight = Math.ceil(page.heightPx) + 2 * CAPTION_PAD_Y;
        return (
          <div
            key={`${page.sentenceIndex}-${page.words[0].index}`}
            data-caption-page={page.words[0].index}
            data-caption-box={`${Math.round(centerX - boxWidth / 2)},${Math.round(centerY - boxHeight / 2)},${boxWidth},${boxHeight}`}
            style={{
              position: "absolute",
              left: Math.round(centerX - boxWidth / 2),
              top: Math.round(centerY - boxHeight / 2),
              width: boxWidth,
              height: boxHeight,
              backgroundColor: color(props.theme, "highlight"),
              borderRadius: 12,
              opacity: state.opacity,
              transform: `translateY(${state.translateY}px)`,
            }}
          >
            {page.words.map((word, index) => {
              const active = index === state.activeWord;
              return (
                <span
                  key={word.index}
                  data-word={word.index}
                  style={{
                    position: "absolute",
                    left: CAPTION_PAD_X + word.x,
                    top: CAPTION_PAD_Y + word.y,
                    width: Math.ceil(word.width) + 2,
                    height: lineHeightPx,
                    lineHeight: `${lineHeightPx}px`,
                    whiteSpace: "nowrap",
                    textAlign: "left",
                    fontFamily: FONT,
                    fontSize: CAPTION_FONT_SIZE,
                    fontWeight: CAPTION_FONT_WEIGHT,
                    color: active ? highlightText : color(props.theme, "ink"),
                    transform: `scale(${active ? 1.06 : 1})`,
                    transformOrigin: "50% 60%",
                    textDecoration: active ? "underline" : "none",
                    display: "inline-block",
                  }}
                >
                  {word.text}
                </span>
              );
            })}
          </div>
        );
      })}
      {states.length === 0 ? <span data-caption-empty="true" style={{ display: "none" }}>{props.fallback}</span> : null}
    </div>
  );
}

export function DebugLabel(props: { debug: boolean; theme: KitTheme; label: string }) {
  if (!props.debug) return null;
  return (
    <div
      data-debug="true"
      style={{
        position: "absolute",
        left: 12,
        top: 12,
        padding: "6px 12px",
        backgroundColor: color(props.theme, "accent"),
        color: color(props.theme, "white"),
        fontFamily: "monospace",
        fontSize: 22,
        fontWeight: 700,
      }}
    >
      {props.label}
    </div>
  );
}

export function CharacterSheet(props: { theme: KitTheme }) {
  const poses: Pose[] = ["standing", "explain", "point", "shrug", "thinking", "surprised", "smug", "seated"];
  const cellWidth = 270;
  const cellHeight = 360;
  return (
    <div style={{ position: "absolute", inset: 0, backgroundColor: color(props.theme, "paper"), fontFamily: FONT }}>
      <div style={{ position: "absolute", left: 60, top: 60, fontSize: 36, fontWeight: 800, color: color(props.theme, "ink") }}>
        CHARACTER SHEET — 8 poses, 8 brows, 4 mouths, blink
      </div>
      {poses.map((pose, index) => (
        <div
          key={pose}
          data-pose={pose}
          style={{
            position: "absolute",
            left: 30 + (index % 4) * cellWidth,
            top: 150 + Math.floor(index / 4) * cellHeight,
            width: cellWidth,
            height: cellHeight,
          }}
        >
          <Character
            theme={props.theme}
            pose={pose}
            box={{ left: 0, right: cellWidth, top: 0, bottom: cellHeight - 34 }}
            seed={index + 1}
            localFrame={30}
            globalFrame={30}
            fps={30}
            skin={index % 6}
            hair={index % 6}
            hairStyle={index % 6}
            glasses={index % 3 === 0}
          />
          <div style={{ textAlign: "center", fontSize: 22, fontWeight: 700, color: color(props.theme, "muted") }}>{pose}</div>
        </div>
      ))}
    </div>
  );
}

export function FixtureWatermark(props: { theme: KitTheme; text: string }) {
  return (
    <div
      data-fixture-watermark="true"
      style={{
        position: "absolute",
        left: 60,
        top: 60,
        fontFamily: FONT,
        fontSize: 20,
        fontWeight: 800,
        letterSpacing: 1,
        color: color(props.theme, "muted"),
        opacity: 0.8,
      }}
    >
      {props.text}
    </div>
  );
}

export function QuestionCard(props: { theme: KitTheme; question: string; frame: number; fps: number; durationFrames?: number }) {
  const progress = Math.min(1, props.frame / Math.max(1, props.fps * 0.5));
  const scale = 0.9 + 0.1 * progress;
  // The question becomes a framed decision point halfway through the beat.
  // This is a substantive visual beat, timed to narration instead of idle drift.
  const focusStart = Math.round((props.durationFrames ?? props.fps * 6) * 0.48);
  const focus = Math.min(1, Math.max(0, (props.frame - focusStart) / Math.max(1, props.fps * 0.35)));
  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT,
        overflow: "hidden",
      }}
    >
      <div style={{ position: "absolute", width: "82%", height: "58%", borderRadius: 28, backgroundColor: color(props.theme, "card"), border: `5px solid ${color(props.theme, "line")}`, boxShadow: "0 18px 44px rgba(31, 29, 24, 0.16)", opacity: focus, transform: `scale(${0.96 + 0.04 * focus})` }} />
      <div
        style={{
          position: "relative",
          width: 80,
          height: 80,
          borderRadius: 50,
          backgroundColor: color(props.theme, "accent"),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: color(props.theme, "white"),
          fontSize: 48,
          fontWeight: 900,
          transform: `scale(${scale})`,
        }}
      >
        ❓
      </div>
      <div
        style={{
          position: "relative",
          marginLeft: 24,
          maxWidth: 300,
          color: color(props.theme, "ink"),
          fontSize: 56,
          fontWeight: 700,
          lineHeight: 1.2,
          overflow: "hidden",
        }}
      >
        {props.question}
      </div>
    </div>
  );
}

export function ArtifactPop(props: {
  theme: KitTheme;
  kind: "document" | "payslip" | "email" | "resume" | "headline" | "receipt";
  title: string;
  lines: string[];
  frame: number;
  fps: number;
}) {
  const progress = Math.min(1, props.frame / Math.max(1, props.fps * 0.4));
  const scale = 0.7 + 0.3 * popSpring(props.frame, props.fps);
  const kindLabel = props.kind.toUpperCase();
  const displayedLines = props.lines.slice(0, 4);
  const lineStep = Math.max(1, Math.round(props.fps * 0.18));
  return (
    <div
      style={{
        width: "100%",
        height: "auto",
        maxHeight: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        boxSizing: "border-box",
        padding: "28px 32px",
        fontFamily: FONT,
        backgroundColor: color(props.theme, "card"),
        border: `5px solid ${color(props.theme, "line")}`,
        borderRadius: 24,
        transform: `scale(${scale})`,
        opacity: Math.min(1, progress * 2),
        overflow: "hidden",
      }}
    >
      <div
        style={{
          alignSelf: "flex-start",
          marginBottom: 16,
          padding: "4px 16px",
          borderRadius: 999,
          backgroundColor: color(props.theme, "accent"),
          color: color(props.theme, "white"),
          fontSize: 26,
          fontWeight: 800,
          letterSpacing: 2,
        }}
      >
        {kindLabel}
      </div>
      <div style={{ color: color(props.theme, "ink"), fontSize: 50, fontWeight: 800, lineHeight: 1.1, marginBottom: 20 }}>
        {props.title}
      </div>
      {displayedLines.map((line, index) => {
        const shown = Math.min(1, Math.max(0, (props.frame - props.fps * 0.3 - index * lineStep) / lineStep));
        return (
          <div
            key={index}
            style={{
              padding: "10px 0",
              borderTop: `3px solid ${color(props.theme, "line")}`,
              color: color(props.theme, "ink"),
              fontSize: 36,
              fontWeight: 600,
              opacity: shown,
              transform: `translateX(${(1 - shown) * 30}px)`,
            }}
          >
            {line}
          </div>
        );
      })}
    </div>
  );
}

export function ChartLine(props: {
  theme: KitTheme;
  title: string;
  points: Array<{ label: string; value: number }>;
  unit?: string;
  frame: number;
  fps: number;
}) {
  const pts = props.points.length > 0 ? props.points : [{ label: "", value: 0 }];
  const values = pts.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min === 0 ? 1 : max - min;
  const W = 400;
  const H = 260;
  const padX = 28;
  const padTop = 30;
  const padBottom = 34;
  const step = pts.length > 1 ? (W - padX * 2) / (pts.length - 1) : 0;
  const xy = pts.map((p, i) => ({
    x: pts.length > 1 ? padX + i * step : W / 2,
    y: padTop + (1 - (p.value - min) / range) * (H - padTop - padBottom),
  }));
  const draw = Math.min(1, props.frame / Math.max(1, props.fps * 0.9));
  const last = xy[xy.length - 1];
  const lastLabel = pts[pts.length - 1];
  const ink = color(props.theme, "ink");
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
        padding: "20px 24px",
        fontFamily: FONT,
        backgroundColor: color(props.theme, "card"),
        border: `4px solid ${color(props.theme, "line")}`,
        borderRadius: 24,
      }}
    >
      <div style={{ color: ink, fontSize: 44, fontWeight: 800, lineHeight: 1.1 }}>{props.title}</div>
      {props.unit ? (
        <div style={{ color: color(props.theme, "muted"), fontSize: 28, fontWeight: 600, marginTop: 4 }}>{props.unit}</div>
      ) : null}
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", flex: 1, minHeight: 0 }}>
        <line x1={padX} y1={H - padBottom} x2={W - padX} y2={H - padBottom} stroke={color(props.theme, "line")} strokeWidth={2} />
        {xy.length > 1 ? (
          <polyline
            points={xy.map((p) => `${p.x},${p.y}`).join(" ")}
            stroke={color(props.theme, "accent")}
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={(1 - draw) * 100}
          />
        ) : null}
        {xy.map((p, i) => {
          const reveal = xy.length > 1 ? i / (xy.length - 1) <= draw : true;
          return reveal ? <circle key={i} cx={p.x} cy={p.y} r={7} fill={color(props.theme, "accent")} /> : null;
        })}
        {pts.map((p, i) =>
          pts.length <= 6 || i === 0 || i === pts.length - 1 ? (
            <text key={i} x={xy[i].x} y={H - 8} fontFamily={FONT} fontSize={20} fontWeight={600} fill={color(props.theme, "muted")} textAnchor="middle">
              {p.label}
            </text>
          ) : null,
        )}
        {draw >= 1 ? (
          <text x={last.x} y={Math.max(24, last.y - 14)} fontFamily={FONT} fontSize={30} fontWeight={800} fill={ink} textAnchor="middle">
            {lastLabel.value}
          </text>
        ) : null}
      </svg>
    </div>
  );
}

export function CommentCard(props: {
  theme: KitTheme;
  author: string;
  text: string;
  likes?: number;
  frame: number;
  fps: number;
}) {
  const progress = Math.min(1, props.frame / Math.max(1, props.fps * 0.3));
  const scale = 0.7 + 0.3 * popSpring(props.frame, props.fps);
  return (
    <div
      style={{
        width: "100%",
        height: "auto",
        maxHeight: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        boxSizing: "border-box",
        padding: "24px 30px",
        fontFamily: FONT,
        backgroundColor: color(props.theme, "card"),
        border: `5px solid ${color(props.theme, "line")}`,
        borderRadius: 28,
        transform: `scale(${scale})`,
        opacity: Math.min(1, progress * 2),
        overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", marginBottom: 16 }}>
        <div
          style={{
            width: 76,
            height: 76,
            borderRadius: 38,
            backgroundColor: color(props.theme, "accent"),
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginRight: 18,
            color: color(props.theme, "white"),
            fontSize: 40,
            fontWeight: 800,
            flexShrink: 0,
          }}
        >
          {props.author.replace(/^@/, "").slice(0, 1).toUpperCase()}
        </div>
        <div style={{ color: color(props.theme, "ink"), fontSize: 38, fontWeight: 800 }}>{props.author}</div>
      </div>
      <div style={{ color: color(props.theme, "ink"), fontSize: 42, fontWeight: 600, lineHeight: 1.25 }}>{props.text}</div>
      {props.likes !== undefined && (
        <div style={{ marginTop: 16, color: color(props.theme, "accent"), fontSize: 34, fontWeight: 700 }}>
          <span>&hearts;</span> {props.likes}
        </div>
      )}
    </div>
  );
}

export function TranslatorSplit(props: {
  theme: KitTheme;
  jargon: string;
  plain: string;
  frame: number;
  fps: number;
}) {
  const enterProgress = Math.min(1, props.frame / Math.max(1, props.fps * 0.4));
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        fontFamily: FONT,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          backgroundColor: color(props.theme, "card"),
          border: `4px solid ${color(props.theme, "line")}`,
          borderRadius: 16,
          padding: 24,
          color: color(props.theme, "ink"),
          fontSize: 36,
          fontWeight: 700,
        }}
      >
        THEY SAY
      </div>
      <div
        style={{
          marginTop: 24,
          backgroundColor: color(props.theme, "highlight"),
          borderRadius: 16,
          padding: 24,
          color: color(props.theme, "ink"),
          fontSize: 36,
        }}
      >
        {props.jargon}
      </div>
      <div
        style={{
          marginTop: 24,
          backgroundColor: color(props.theme, "card"),
          border: `4px solid ${color(props.theme, "line")}`,
          borderRadius: 16,
          padding: 24,
          color: color(props.theme, "ink"),
          fontSize: 36,
          transform: `translateY(${(-1 + 2 * enterProgress) * 100}%)`,
          transition: "transform 0.4s ease",
        }}
      >
        THEY MEAN
      </div>
      <div
        style={{
          marginTop: 24,
          backgroundColor: color(props.theme, "highlight"),
          borderRadius: 16,
          padding: 24,
          color: color(props.theme, "ink"),
          fontSize: 36,
        }}
      >
        {props.plain}
      </div>
    </div>
  );
}

export function Sting(props: { theme: KitTheme; text: string; frame: number; fps: number }) {
  const progress = Math.min(1, props.frame / Math.max(1, props.fps * 0.5));
  const underlineLength = progress * 180;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: color(props.theme, "accent"),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        boxSizing: "border-box",
        padding: "24px",
        fontFamily: FONT,
        color: color(props.theme, "white"),
        overflow: "hidden",
      }}
    >
      <div
        style={{
          textAlign: "center",
          width: "100%",
          fontSize: 48,
          fontWeight: 900,
          lineHeight: 1.08,
          overflowWrap: "anywhere",
        }}
      >
        {props.text}
      </div>
      <div
        style={{
          width: `${underlineLength}px`,
          height: 4,
          backgroundColor: color(props.theme, "white"),
          marginTop: 12,
        }}
      />
    </div>
  );
}

export function StickyNote(props: { theme: KitTheme; text: string; tilt?: number; frame: number; fps: number }) {
  const tiltDeg = props.tilt ?? -3;
  const progress = Math.min(1, props.frame / Math.max(1, props.fps * 0.3));
  const scale = 0.9 + 0.1 * progress;
  const lines = props.text.split("\n").slice(0, 4);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        maxHeight: 120,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT,
        backgroundColor: color(props.theme, "highlight"),
        border: `2px solid ${color(props.theme, "line")}`,
        borderRadius: 12,
        padding: 12,
        boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
        transform: `rotate(${tiltDeg}deg) scale(${scale})`,
        transformOrigin: "center center",
        overflow: "hidden",
      }}
    >
      {lines.map((line, i) => (
        <div
          key={i}
          style={{
            margin: "4px 0",
            color: color(props.theme, "ink"),
            fontSize: 20,
            fontWeight: 600,
            lineHeight: 1.2,
            whiteSpace: "pre-wrap",
          }}
        >
          {line}
        </div>
      ))}
    </div>
  );
}

export function Checklist(props: { theme: KitTheme; title: string; items: Array<{ text: string; done: boolean }>; frame: number; fps: number }) {
  const displayed = props.items.slice(0, Math.min(5, props.items.length));
  const enter = Math.min(1, props.frame / Math.max(1, props.fps * 0.25));
  const rowStep = Math.max(1, Math.round(props.fps * 0.25));
  return (
    <div
      style={{
        width: "100%",
        height: "auto",
        maxHeight: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        boxSizing: "border-box",
        padding: "24px 30px",
        fontFamily: FONT,
        backgroundColor: color(props.theme, "card"),
        border: `5px solid ${color(props.theme, "line")}`,
        borderRadius: 24,
        opacity: enter,
        overflow: "hidden",
      }}
    >
      <div style={{ fontSize: 46, fontWeight: 800, color: color(props.theme, "ink"), marginBottom: 20, lineHeight: 1.1 }}>
        {props.title}
      </div>
      {displayed.map((item, i) => {
        const shown = Math.min(1, Math.max(0, (props.frame - props.fps * 0.2 - i * rowStep) / rowStep));
        return (
          <div
            key={i}
            style={{
              display: "flex",
              alignItems: "center",
              margin: "8px 0",
              opacity: shown,
              transform: `translateX(${(1 - shown) * 40}px)`,
              color: color(props.theme, "ink"),
              fontSize: 38,
              fontWeight: 600,
              lineHeight: 1.15,
            }}
          >
            <div
              style={{
                width: 48,
                height: 48,
                flexShrink: 0,
                marginRight: 18,
                boxSizing: "border-box",
                border: `5px solid ${color(props.theme, "accent")}`,
                borderRadius: 10,
                backgroundColor: item.done ? color(props.theme, "accent") : "transparent",
                color: color(props.theme, "white"),
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 34,
                fontWeight: 800,
              }}
            >
              {item.done ? "✓" : ""}
            </div>
            <div>{item.text}</div>
          </div>
        );
      })}
    </div>
  );
}

export function Meter(props: { theme: KitTheme; label: string; value: number; unit?: string; frame: number; fps: number }) {
  const clampedValue = Math.max(0, Math.min(100, props.value));
  const progress = Math.min(1, props.frame / Math.max(1, props.fps * 0.8));
  const fillWidth = `${clampedValue}%`;
  return (
    <div
      style={{
        width: "100%",
        height: 40,
        display: "flex",
        alignItems: "center",
        fontFamily: FONT,
        backgroundColor: color(props.theme, "card"),
        border: `1px solid ${color(props.theme, "line")}`,
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          width: fillWidth,
          height: "100%",
          backgroundColor: color(props.theme, "accent"),
        }}
      />
      <div
        style={{
          marginLeft: 8,
          color: color(props.theme, "ink"),
          fontSize: 20,
          fontWeight: 600,
        }}
      >
        {props.label}: {clampedValue}
        {props.unit ? ` ${props.unit}` : ""}
      </div>
    </div>
  );
}

export function Stamp(props: { theme: KitTheme; text: string; tone?: "good" | "bad" | "neutral"; frame: number; fps: number }) {
  const toneColor =
    props.tone === "good"
      ? color(props.theme, "positive")
      : props.tone === "bad"
      ? color(props.theme, "accent")
      : color(props.theme, "muted");
  const progress = Math.min(1, props.frame / Math.max(1, props.fps * 0.2));
  const scale = 1.6 - 0.6 * popSpring(props.frame, props.fps);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: FONT,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          border: `12px solid ${toneColor}`,
          borderRadius: 18,
          padding: "10px 36px",
          color: toneColor,
          backgroundColor: color(props.theme, "card"),
          fontSize: 120,
          fontWeight: 900,
          letterSpacing: 6,
          textAlign: "center",
          lineHeight: 1.05,
          transform: `rotate(-8deg) scale(${scale})`,
          opacity: Math.min(1, progress * 2.5),
        }}
      >
        {props.text}
      </div>
    </div>
  );
}

export function Arrow(props: {
  theme: KitTheme;
  from: [number, number];
  to: [number, number];
  label?: string;
  frame: number;
  fps: number;
}) {
  const size = 400;
  const geometry = arrowGeometry([props.from[0] * size, props.from[1] * size], [props.to[0] * size, props.to[1] * size], 0.2, 34);
  const draw = actionProgress(props.frame, props.fps, 0.1, 0.7);
  const stroke = color(props.theme, "accent");
  return (
    <div style={{ width: "100%", height: "100%", position: "relative", fontFamily: FONT }}>
      <svg viewBox={`0 0 ${size} ${size}`} style={{ width: "100%", height: "100%" }}>
        <path d={geometry.curve} fill="none" stroke={stroke} strokeWidth={12} strokeLinecap="round" pathLength={100} strokeDasharray="100" strokeDashoffset={(1 - draw) * 100} />
        <path d={geometry.head} fill="none" stroke={stroke} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" opacity={draw >= 0.98 ? 1 : 0} />
      </svg>
      {props.label ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, textAlign: "center", color: color(props.theme, "ink"), fontSize: 40, fontWeight: 800, opacity: Math.min(1, draw * 2) }}>
          {props.label}
        </div>
      ) : null}
    </div>
  );
}

function ConfettiLayer(props: { theme: KitTheme; atFrame: number; frame: number; seed: number }) {
  const t = props.frame - props.atFrame;
  if (t < 0 || t > CONFETTI_FRAMES) return null;
  const palette = [color(props.theme, "accent"), color(props.theme, "highlight"), color(props.theme, "positive"), color(props.theme, "ink")];
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "hidden" }}>
      {confettiPieces(props.seed).map((piece, i) => {
        const pose = confettiPose(piece, t);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: pose.x,
              top: pose.y,
              width: piece.size,
              height: piece.round ? piece.size : piece.size * 0.5,
              borderRadius: piece.round ? piece.size : 3,
              backgroundColor: palette[piece.colorIndex],
              opacity: pose.opacity,
              transform: `rotate(${pose.rot}deg)`,
            }}
          />
        );
      })}
    </div>
  );
}

function pointProp(p: Record<string, unknown>, key: string, fallback: [number, number]): [number, number] {
  const v = p[key];
  if (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number" && Number.isFinite(n))) {
    return [Math.min(1, Math.max(0, v[0] as number)), Math.min(1, Math.max(0, v[1] as number))];
  }
  return fallback;
}

function renderComponent(props: {
  component: ResolvedComponent;
  theme: KitTheme;
  scene: ResolvedScene;
  spec: EpisodeSpec;
  localFrame: number;
  globalFrame: number;
  fps: number;
}): React.ReactNode {
  const { component, theme, localFrame, globalFrame, fps, spec } = props;
  const p = component.props;
  const partFrame = (part: string): number | undefined => {
    const action = props.scene.actions?.find((item) => item.kind === "reveal" && item.target === `${component.slot}.${part}`);
    return action ? action.atFrame - props.scene.startFrame : undefined;
  };
  switch (component.type) {
    case "BigNumber":
      return <BigNumber theme={theme} value={str(p, "value")} label={str(p, "label")} sub={str(p, "sub") || undefined} frame={localFrame} fps={fps} />;
    case "ChartBar":
      return (
        <ChartBar
          theme={theme}
          title={str(p, "title")}
          points={(Array.isArray(p.points) ? p.points : []) as Array<{ label: string; value: number }>}
          delta={str(p, "delta") || undefined}
          unit={str(p, "unit") || undefined}
          frame={localFrame}
          fps={fps}
        />
      );
    case "SourceCard":
      return <SourceCard theme={theme} label={str(p, "label") || undefined} publisher={str(p, "publisher")} title={str(p, "title")} />;
    case "PercentFill":
      return <PercentFill theme={theme} percent={numProp(p, "percent")} label={str(p, "label")} source={str(p, "source") || undefined} frame={localFrame} fps={fps} />;
    case "Phone":
      return <Phone theme={theme} notification={str(p, "notification")} buzz={boolProp(p, "buzz")} frame={localFrame} fps={fps} />;
    case "PunchlineCard":
      return <PunchlineCard theme={theme} label={str(p, "label")} left={str(p, "left")} right={str(p, "right")} frame={localFrame} fps={fps} />;
    case "Laptop":
      return (
        <Laptop
          theme={theme}
          title={str(p, "title")}
          bars={(Array.isArray(p.bars) ? p.bars : []) as Array<{ label: string; value: number }>}
          frame={localFrame}
          fps={fps}
        />
      );
    case "CoffeeMug":
      return <CoffeeMug theme={theme} label={str(p, "label") || undefined} frame={localFrame} fps={fps} />;
    case "StatCompare":
      return (
        <StatCompare
          theme={theme}
          a={(p.a ?? { label: "", value: "" }) as { label: string; value: string }}
          b={(p.b ?? { label: "", value: "" }) as { label: string; value: string }}
          delta={str(p, "delta") || undefined}
          caption={str(p, "caption") || undefined}
          frame={localFrame}
          fps={fps}
        />
      );
    case "Callout":
      return <Callout theme={theme} text={str(p, "text")} sub={str(p, "sub") || undefined} frame={localFrame} fps={fps} />;
    case "ComparisonStage":
      return <ComparisonStage theme={theme} title={str(p, "title")} left={str(p, "left")} right={str(p, "right")} takeaway={str(p, "takeaway")} source={str(p, "source") || undefined} frame={localFrame} fps={fps} durationFrames={props.scene.endFrame - props.scene.startFrame} revealFrames={Object.fromEntries(props.scene.actions.filter((action) => action.kind === "reveal" && action.target.startsWith(`${component.slot}.`)).map((action) => [action.target.slice(component.slot.length + 1), action.atFrame - props.scene.startFrame]))} />;
    case "EvidenceFocus":
      return <EvidenceFocus theme={theme} title={str(p, "title")} excerpt={str(p, "excerpt")} highlight={str(p, "highlight")} source={str(p, "source")} frame={localFrame} fps={fps} durationFrames={props.scene.endFrame - props.scene.startFrame} highlightAt={partFrame("highlight")} />;
    case "TimelineReveal":
      return <TimelineReveal theme={theme} title={str(p, "title")} items={p.items as TimelineItem[]} frame={localFrame} fps={fps} durationFrames={props.scene.endFrame - props.scene.startFrame} stepFrames={(p.items as TimelineItem[]).map((_, index) => partFrame(`step${index + 1}`) ?? Math.round((index / (p.items as TimelineItem[]).length) * (props.scene.endFrame - props.scene.startFrame)))} />;
    case "BeforeAfter":
      return <BeforeAfter theme={theme} title={str(p, "title")} label={str(p, "label")} before={str(p, "before")} after={str(p, "after")} source={str(p, "source") || undefined} frame={localFrame} fps={fps} durationFrames={props.scene.endFrame - props.scene.startFrame} afterAt={partFrame("after")} />;
    case "CtaQuestion":
      return <CtaQuestion theme={theme} question={str(p, "question")} cta={str(p, "cta")} frame={localFrame} fps={fps} />;
    case "QuestionCard":
      return <QuestionCard theme={theme} question={str(p, "question")} frame={localFrame} fps={fps} durationFrames={props.scene.endFrame - props.scene.startFrame} />;
    case "ArtifactPop":
      return (
        <ArtifactPop
          theme={theme}
          kind={((str(p, "kind") || "document") as "document" | "payslip" | "email" | "resume" | "headline" | "receipt")}
          title={str(p, "title") || ""}
          lines={(Array.isArray(p.lines) ? p.lines : []) as string[]}
          frame={localFrame}
          fps={fps}
        />
      );
    case "ChartLine":
      return (
        <ChartLine
          theme={theme}
          title={str(p, "title")}
          points={(Array.isArray(p.points) ? p.points : []) as Array<{ label: string; value: number }>}
          unit={str(p, "unit") || undefined}
          frame={localFrame}
          fps={fps}
        />
      );
    case "CommentCard":
      return <CommentCard theme={theme} author={str(p, "author") || ""} text={str(p, "text") || ""} likes={numProp(p, "likes")} frame={localFrame} fps={fps} />;
    case "TranslatorSplit":
      return <TranslatorSplit theme={theme} jargon={str(p, "jargon") || ""} plain={str(p, "plain") || ""} frame={localFrame} fps={fps} />;
    case "Sting":
      return <Sting theme={theme} text={str(p, "text") || ""} frame={localFrame} fps={fps} />;
    case "StickyNote":
      return <StickyNote theme={theme} text={str(p, "text") || ""} tilt={numProp(p, "tilt")} frame={localFrame} fps={fps} />;
    case "Checklist":
      return (
        <Checklist
          theme={theme}
          title={str(p, "title") || ""}
          items={(Array.isArray(p.items) ? p.items : []) as Array<{ text: string; done: boolean }>}
          frame={localFrame}
          fps={fps}
        />
      );
    case "Meter":
      return <Meter
        theme={theme}
        label={str(p, "label") || ""}
        value={numProp(p, "value")}
        unit={str(p, "unit")}
        frame={localFrame}
        fps={fps}
      />;
    case "Arrow":
      return <Arrow
        theme={theme}
        from={pointProp(p, "from", [0.1, 0.8])}
        to={pointProp(p, "to", [0.85, 0.2])}
        label={str(p, "label")}
        frame={localFrame}
        fps={fps}
      />;
    case "Stamp":
      return <Stamp
        theme={theme}
        text={str(p, "text") || ""}
        tone={str(p, "tone") as "good" | "bad" | "neutral" || undefined}
        frame={localFrame}
        fps={fps}
      />;
    case "Character": {
      const member = Object.values(spec.cast).find((m) => m.appearanceId === str(p, "appearanceId"));
      if (!member) throw new Error(`Character in ${props.scene.id} has no cast member "${str(p, "appearanceId")}"`);
      return (
        <Character
          theme={theme}
          pose={(str(p, "pose", "standing") as Pose)}
          box={component.box}
          seed={member.seed}
          localFrame={localFrame}
          globalFrame={globalFrame}
          fps={fps}
          skin={member.skin}
          hair={member.hair}
          hairStyle={member.hairStyle}
          jacketIndex={member.jacket}
          reach={reachFor(p, props.scene, spec)}
          lookTarget={reachFor(p, props.scene, spec) ? "prop" : "camera"}
          enter={(str(p, "enter") || undefined) as "left" | "right" | undefined}
          glasses={member.glasses}
          mouthFrames={spec.mouthFrames}
          brow={(BROW_STATES as string[]).includes(str(p, "brow")) ? (str(p, "brow") as BrowState) : undefined}
        />
      );
    }
    default:
      return null;
  }
}

export const FLOOR_TOP = 1000;
export const FLOOR_BOTTOM = 1166;

/** Quiet office backdrop (wall line, floor band, one small wall object). Pure SVG, behind everything. */
export function OfficeBackdrop(props: { theme: KitTheme; variant: number }) {
  const paper = color(props.theme, "paper");
  const line = color(props.theme, "line");
  const floor = darkenHex(paper, 0.07);
  const v = ((props.variant % 7) + 7) % 7;
  return (
    <svg data-layer="bg" viewBox="0 0 1080 1920" width={1080} height={1920} aria-hidden style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <rect x={0} y={FLOOR_TOP} width={1080} height={FLOOR_BOTTOM - FLOOR_TOP} fill={floor} />
      <rect x={0} y={FLOOR_TOP - 6} width={1080} height={6} fill={line} />
      <UnderFloor fill={floor} id="office" />
      {v === 0 ? (
        <g stroke={line} strokeWidth={4} fill="none">
          <rect x={800} y={310} width={150} height={190} rx={6} />
          <line x1={875} y1={310} x2={875} y2={500} />
          <line x1={800} y1={405} x2={950} y2={405} />
        </g>
      ) : null}
      {v === 1 ? (
        <g stroke={line} strokeWidth={4} fill="none">
          <circle cx={875} cy={380} r={62} />
          <line x1={875} y1={380} x2={875} y2={336} />
          <line x1={875} y1={380} x2={905} y2={392} />
        </g>
      ) : null}
      {v === 2 ? (
        <g stroke={line} strokeWidth={4} fill="none">
          <rect x={790} y={310} width={160} height={200} rx={4} />
          <line x1={790} y1={380} x2={950} y2={380} />
          <line x1={790} y1={450} x2={950} y2={450} />
        </g>
      ) : null}
      {v === 3 ? (
        <g stroke={line} strokeWidth={4} fill="none">
          <rect x={120} y={320} width={300} height={190} rx={6} />
          <path d="M150 370 L330 370 M150 420 L390 420 M150 465 L260 465" />
          <rect x={200} y={514} width={140} height={14} rx={3} />
        </g>
      ) : null}
      {v === 4 ? (
        <g stroke={line} strokeWidth={4} fill="none">
          <rect x={120} y={320} width={90} height={120} rx={4} />
          <rect x={235} y={340} width={140} height={90} rx={4} />
          <rect x={400} y={320} width={70} height={100} rx={4} />
        </g>
      ) : null}
      {v === 5 ? (
        <g stroke={line} strokeWidth={4} fill="none">
          <rect x={120} y={310} width={200} height={250} rx={4} />
          <path d="M120 345 L320 345 M120 380 L320 380 M120 415 L320 415 M120 450 L320 450 M120 485 L320 485 M120 520 L320 520" />
        </g>
      ) : null}
      {v === 6 ? (
        <g stroke={line} strokeWidth={4} fill="none">
          <path d="M852 960 L908 960 L900 1000 L860 1000 Z" />
          <path d="M880 960 Q850 905 862 860 M880 960 Q880 890 880 836 M880 960 Q910 905 898 860" />
        </g>
      ) : null}
    </svg>
  );
}

/** Canvas point a Character reaches for, derived from the named prop component in the same scene. */
function reachFor(p: Record<string, unknown>, scene: ResolvedScene, _spec: EpisodeSpec) {
  const interact = p.interact as { prop?: string; hand?: "left" | "right" } | undefined;
  if (!interact?.prop) return undefined;
  const target = scene.components.find((c) => c.type === interact.prop);
  if (!target) return undefined;
  const { box } = target;
  const w = box.right - box.left;
  const h = box.bottom - box.top;
  // Laptop: keyboard edge; Phone/Mug: centre of the object.
  const y = target.type === "Laptop" ? box.top + h * 0.8 : box.top + h * 0.5;
  return { hand: interact.hand ?? "left", x: box.left + w * 0.5, y };
}

/** Captions plus the fixture watermark. Drawn once, on top, even while two scenes overlap in a transition. */
export function EpisodeOverlay(props: { spec: EpisodeSpec; scene: ResolvedScene; globalFrame: number; fps: number }) {
  const { spec, scene, globalFrame, fps } = props;
  const theme = spec.theme;
  return (
    <>
      <CaptionTrack theme={theme} words={spec.words} globalFrame={globalFrame} fps={fps} fallback={scene.caption} />
      {spec.fixture ? <FixtureWatermark theme={theme} text={spec.watermark} /> : null}
    </>
  );
}

function shotActionMotion(scene: ResolvedScene, slot: string, globalFrame: number): { opacity: number; scale: number } {
  const reveal = scene.actions?.find((action) => action.kind === "reveal" && action.target === slot);
  const focus = scene.actions?.find((action) => action.kind === "focus" && action.target === slot);
  return {
    opacity: reveal ? interpolate(globalFrame, [reveal.atFrame, reveal.atFrame + 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1,
    scale: focus ? interpolate(globalFrame, [focus.atFrame, focus.atFrame + 6, focus.atFrame + 18], [1, 1.08, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 1,
  };
}


export function EpisodeSceneView(props: {
  spec: EpisodeSpec;
  scene: ResolvedScene;
  localFrame: number;
  globalFrame: number;
  fps: number;
  debug?: boolean;
  /** true while this scene is drawn inside a transition; captions come from EpisodeOverlay instead. */
  withoutOverlay?: boolean;
}) {
  const { spec, scene, localFrame, globalFrame, fps, theme } = { ...props, theme: props.spec.theme };
  const shake = scene.effects
    .filter((effect) => effect.type === "shake")
    .map((effect) => shakeOffset(globalFrame, effect.atFrame, SHAKE_FRAMES, 22, seedFrom(`${scene.id}:shake`)))
    .reduce((acc, o) => ({ x: acc.x + o.x, y: acc.y + o.y, rotate: acc.rotate + o.rotate }), { x: 0, y: 0, rotate: 0 });
  const cinematic = spec.look === "cinematic";
  const push = cinematic ? cameraPush(localFrame, scene.endFrame - scene.startFrame, seedFrom(scene.id)) : { scale: 1, x: 0, y: 0 };
  const punch = scene.effects.filter((effect) => effect.type === "punch").reduce((acc, effect) => Math.max(acc, punchScale(globalFrame, effect.atFrame)), 1);
  // Unless the storyboard directs the crop, photos get a slow push-in so a still never sits frozen.
  const mediaStyle = scene.media ? mediaFramingStyle(scene.media.kind === "image" && !scene.media.startCrop && !scene.media.endCrop ? { ...scene.media, endCrop: { x: 0, y: 0, scale: 1.08 } } : scene.media, localFrame, scene.endFrame - scene.startFrame) : undefined;
  const pop = scene.effects.filter((effect) => effect.type === "pop").reduce((acc, effect) => acc * popPulse(globalFrame, effect.atFrame), 1);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", backgroundColor: color(theme, "paper"), fontFamily: FONT }}>
      <div style={{ position: "absolute", inset: 0, transform: `translate(${shake.x + push.x}px, ${shake.y + push.y}px) rotate(${shake.rotate}deg) scale(${punch * push.scale})`, transformOrigin: "50% 42%" }}>
        {scene.media?.src ? (
          scene.media.kind === "image" ? (
            <Img src={staticFile(scene.media.src)} style={mediaStyle} />
          ) : (
            <Freeze frame={localFrame}>
              <OffthreadVideo src={staticFile(scene.media.src)} muted trimBefore={Math.round((scene.media.trimStartSec ?? 0) * fps)} style={mediaStyle} />
            </Freeze>
          )
        ) : (
          <div style={{ position: "absolute", inset: 0, transform: `translateY(${isFullLayout(scene.layout) ? FULL_FLOOR_SHIFT : 0}px)` }}>
            <SettingBackdrop theme={theme} setting={scene.setting} variant={seedFrom(scene.id)} frame={localFrame} />
          </div>
        )}
        {(scene.mediaLayers ?? []).map((layer, layerIndex) => layer.src ? <Img key={`${scene.id}:layer:${layerIndex}`} src={staticFile(layer.src)} style={mediaLayerStyle(layer, localFrame, scene.endFrame - scene.startFrame)} /> : null)}
        {scene.media?.src ? (
          <div style={{ position: "absolute", inset: 0, background: `linear-gradient(to bottom, ${color(theme, "paper")}b3 0%, ${color(theme, "paper")}59 40%, ${color(theme, "paper")}b3 100%)` }} />
        ) : null}
        <SceneFraming theme={theme} scene={scene} localFrame={localFrame} />
        {scene.components.map((component, index) => {
          const actionMotion = shotActionMotion(scene, component.slot, globalFrame);
          return <div key={`${scene.id}:${component.type}:${component.slot}`} style={{ position: "absolute", inset: 0, opacity: actionMotion.opacity, transform: `scale(${(index === 0 ? pop : 1) * actionMotion.scale})`, transformOrigin: "50% 45%" }}>
            <Slot contentScale={fullContentScale(scene.layout, component.slot, component.type)} box={component.box} slot={component.slot} motion={motionFor({ theme, frame: localFrame, fps, index, seed: `${scene.id}:${component.slot}` })}>
              {renderComponent({ component, theme, scene, spec, localFrame, globalFrame, fps })}
            </Slot>
          </div>;
        })}
      </div>
      {cinematic ? <CinematicLayer theme={theme} frame={globalFrame} seedPhase={seedFrom(scene.id)} /> : null}
      {scene.effects.filter((effect) => effect.type === "confetti").map((effect, i) => (
        <ConfettiLayer key={i} theme={theme} atFrame={effect.atFrame} frame={globalFrame} seed={seedFrom(`${scene.id}:confetti:${i}`)} />
      ))}
      {props.withoutOverlay ? null : <EpisodeOverlay spec={spec} scene={scene} globalFrame={globalFrame} fps={fps} />}
      <DebugLabel debug={props.debug === true} theme={theme} label={`${scene.id} f${localFrame}`} />
    </div>
  );
}

export { makeEnvelope };
