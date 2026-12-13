import React from "react";
import { spring } from "remotion";
import { measureText } from "@remotion/layout-utils";
import {
  blinkAt,
  characterParts,
  makeEnvelope,
  mouthAt,
  type BrowState,
  type MouthShape,
  type Pose,
} from "./rig.js";
import { barGrow, enterMotion, seedFrom, type EnterMotion } from "./motion.js";
import { characterPalette, color, type KitTheme } from "./theme.js";
import { CAPTION_BAND, type EpisodeBox } from "./episodeLayout.js";
import {
  buildCaptionPages,
  captionStateAtFrame,
  DEFAULT_LEAD_FRAMES,
  pageTransitions,
  type Measure,
} from "./captionPages.js";
import type { EpisodeSpec, ResolvedComponent, ResolvedScene, TimingWord } from "./episode.js";
import { sceneAtFrame } from "./episodeTimeline.js";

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

function Slot(props: { box: EpisodeBox; motion: EnterMotion; children: React.ReactNode; slot?: string }) {
  const { box, motion } = props;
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
      {props.children}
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
        {props.value}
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
      <div style={{ fontSize: 184, fontWeight: 800, lineHeight: 0.95, color: color(props.theme, "accent") }}>{props.percent}%</div>
      <div style={{ height: 26, borderRadius: 13, backgroundColor: color(props.theme, "line"), overflow: "hidden" }}>
        <div style={{ width: `${props.percent * grow}%`, height: "100%", backgroundColor: color(props.theme, "accent") }} />
      </div>
      <div style={{ fontSize: 36, fontWeight: 700, lineHeight: 1.12, color: color(props.theme, "ink") }}>{props.label}</div>
      {props.source ? <div style={{ fontSize: 24, color: color(props.theme, "muted") }}>{props.source}</div> : null}
    </div>
  );
}

export function Phone(props: { theme: KitTheme; notification: string; frame: number; fps: number }) {
  const phase = Math.min(1, props.frame / Math.max(1, props.fps * 0.3));
  const wobble = Math.sin(phase * Math.PI * 6) * 3;

  /** Named anchors in slot pixels for prop interaction. */
  function anchorsFor(box: { left: number; right: number; top: number; bottom: number }): {
    keyboard: [number, number];
    screenEdge: [number, number];
    handle: [number, number];
  } {
    const slotWidth = box.right - box.left;
    const slotHeight = box.bottom - box.top;
    // Phone takes most of the slot height; keyboard area at bottom
    const keyboardY = slotHeight - 24; // 24px above slot bottom
    const screenEdgeX = slotWidth / 2;
    const screenEdgeY = 16; // 16px below slot top
    const handleX = slotWidth / 2;
    const handleY = slotHeight - 24;
    return { keyboard: [screenEdgeX, keyboardY], screenEdge: [screenEdgeX, screenEdgeY], handle: [handleX, handleY] };
  }

  return (
    <div
      data-prop="phone"
      style={{
        width: "86%",
        height: "100%",
        boxSizing: "border-box",
        backgroundColor: color(props.theme, "ink"),
        borderRadius: 22,
        padding: 8,
        margin: "auto",
        transform: `translateX(${wobble}px) rotate(${wobble * 0.1}deg)`,
        boxShadow: "0 14px 30px rgba(0,0,0,0.22)",
      }}
    >
      <div style={{ width: "100%", height: "100%", boxSizing: "border-box", backgroundColor: color(props.theme, "card"), borderRadius: 16, padding: 10, display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: color(props.theme, "accent") }}>NOTIFICATION</div>
        {/* 3-row notification list: each row has a small circle + two text bars + title */}
        {[0, 1, 2].map((rowIdx) => (
          <div key={rowIdx} style={{ display: "flex", alignItems: "center", gap: 4, height: "18px" }}>
            {/* Small circle */}
            <div
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: color(props.theme, "accent"),
            }} />
            {/* First text bar (subtitle/brief) */}
            <div
              style={{
                flex: 1,
                height: 10,
                backgroundColor: color(props.theme, "muted"),
                borderRadius: 2,
              }} />
            {/* Second text bar (detail/value) */}
            <div
              style={{
                flex: 1,
                height: 10,
                backgroundColor: color(props.theme, "muted"),
                borderRadius: 2,
              }} />
          </div>
        )))}
        {/* Real notification title from props - displayed below the list */}
        <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.1, color: color(props.theme, "ink"), marginTop: 6 }}>{props.notification}</div>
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
  frame: number;
  fps: number;
}) {
  // Ensure minimum width of 320px for the laptop slot
  const minWidth = 320;
  const slotWidth = Math.max(minWidth, 400); // fallback to 400px if slot is narrower

  const phase = Math.min(1, props.frame / Math.max(1, props.fps * 0.3));
  const pulse = 1 + Math.sin(phase * Math.PI * 2) * 0.05;

  /** Named anchors in slot pixels for prop interaction.
   *  Slot box has {left, right, top, bottom}; anchors are [x, y] relative to slot top-left. */
  function anchorsFor(box: { left: number; right: number; top: number; bottom: number }): {
    keyboard: [number, number];
    screenEdge: [number, number];
    handle: [number, number];
  } {
    const slotWidth = box.right - box.left;
    const slotHeight = box.bottom - box.top;
    // Screen occupies top 60% of slot, keyboard bottom 40%
    const screenHeight = slotHeight * 0.6;
    const keyboardY = screenHeight + 8; // 8px below screen top
    // screenEdge is the top-inner edge of the screen area
    const screenEdgeX = slotWidth / 2; // centre x
    const screenEdgeY = 8; // 8px below slot top (top of screen area)
    // handle is at the bottom of the keyboard area
    const handleX = slotWidth / 2;
    const handleY = slotHeight - 8; // 8px above slot bottom
    return { keyboard: [screenEdgeX, keyboardY], screenEdge: [screenEdgeX, screenEdgeY], handle: [handleX, handleY] };
  }

  return (
    <div
      data-prop="laptop"
      style={{
        width: `${slotWidth}px`,
        height: "82%",
        boxSizing: "border-box",
        backgroundColor: color(props.theme, "ink"),
        borderRadius: 12,
        padding: 8,
        margin: "auto",
        fontFamily: FONT,
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          boxSizing: "border-box",
          backgroundColor: color(props.theme, "card"),
          borderRadius: 6,
          padding: 10,
          display: "flex",
          flexDirection: "column",
          gap: 6,
          margin: "auto",
        }}
      >
        <div style={{ fontSize: 16, fontWeight: 800, color: color(props.theme, "accent") }}>{props.title}</div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
          {/* 3 grey text lines on screen */}
          {[0, 1, 2].map((lineIdx, Li) => (
            <div
              key={Li}
              style={{
                width: "90%",
                height: 14,
                backgroundColor: color(props.theme, "muted"),
                borderRadius: 2,
                margin: "2px 0",
              }}
            />)}
          {/* One accent bar at bottom */}
          <div
            style={{
              width: "90%",
              height: 12,
              backgroundColor: color(props.theme, "accent"),
              borderRadius: 2,
              marginTop: 4,
            }}
          />
        </div>
      </div>
    </div>
  );
}

export function CoffeeMug(props: { theme: KitTheme; label?: string; frame: number; fps: number }) {
  const t = props.frame / props.fps;
  const steamPhase = Math.min(1, t % 2); // pulse period of 2 seconds

  /** Named anchors in slot pixels for prop interaction. */
  function anchorsFor(box: { left: number; right: number; top: number; bottom: number }): {
    handle: [number, number];
  } {
    const slotWidth = box.right - box.left;
    const slotHeight = box.bottom - box.top;
    // Mug occupies most of the slot; handle on the right side
    const handleX = slotWidth - 12; // 12px from slot right
    const handleY = slotHeight / 2; // vertically centred
    return { handle: [handleX, handleY] };
  }

  // 2 wavy steam paths whose opacity pulses with frame
  const steamPaths = [
    {
      x: 30,
      height: 28,
      baseOpacity: 0.6,
      frequency: 3,
    },
    {
      x: 50,
      height: 24,
      baseOpacity: 0.5,
      frequency: 4,
    },
  ];

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      {/* Steam: 2 wavy paths with pulsing opacity */}
      {[0, 1].map((si, si) => {
        const s = steamPaths[si];
        const wobble = Math.sin(steamPhase * Math.PI * s.frequency) * 0.3;
        const opacity = 0.3 + 0.4 * Math.sin(steamPhase * Math.PI * s.frequency);
        const rise = (t * 30 + si * 18) % 50;
        return (
          <path
            key={si}
            d={`M ${s.x} ${66 - rise} C ${s.x + 5} ${66 - rise - s.height / 3}, ${s.x + 10} ${66 - rise - s.height / 3}, ${s.x + 15} ${66 - rise} C ${s.x + 20} ${66 - rise + s.height / 3}, ${s.x + 25} ${66 - rise + s.height / 3}, ${s.x + 30} ${66 - rise}`}
            style={{
              position: "absolute",
              left: s.x,
              top: 66 - rise,
              width: 30,
              height: s.height,
              fill: "none",
              stroke: color(props.theme, "line"),
              strokeWidth: 1.5,
              opacity: Math.max(0.1, opacity),
            }}
          />
        );
      })}

      <div
        data-prop="mug"
        style={{
          width: 62,
          height: 90, // minimum 90px tall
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

export function Desk(props: { theme: KitTheme; frame: number; fps: number }) {
  const phase = Math.min(1, props.frame / Math.max(1, props.fps * 0.3));
  const pulse = 1 + Math.sin(phase * Math.PI * 2) * 0.02;
  return (
    <div
      data-prop="desk"
      style={{
        width: "100%",
        height: 16, // desk top thickness
        backgroundColor: color(props.theme, "muted"),
        border: `1px solid ${color(props.theme, "line")}`,
        borderRadius: 4,
        margin: "auto",
        transform: `scaleY(${pulse})`,
      }}
    />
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
  const brow: BrowState =
    props.pose === "surprised" ? "raised" : props.pose === "thinking" ? "worried" : props.pose === "smug" ? "smug" : "neutral";
  const parts = characterParts({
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
    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", overflow: "visible" }}>
      <svg viewBox="0 0 200 400" width={height * 0.5} height={height} aria-hidden style={{ overflow: "visible" }}>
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
                    color: active ? color(props.theme, "accent") : color(props.theme, "ink"),
                    transform: `scale(${active ? 1.06 : 1})`,
                    transformOrigin: "50% 60%",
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
        CHARACTER SHEET — 8 poses, 4 brows, 4 mouths, blink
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
    case "Desk":
      return <Desk theme={theme} frame={localFrame} fps={fps} />;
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
    case "CtaQuestion":
      return <CtaQuestion theme={theme} question={str(p, "question")} cta={str(p, "cta")} frame={localFrame} fps={fps} />;
    case "Character": {
      const member = Object.values(spec.cast).find((m) => m.appearanceId === str(p, "appearanceId"));
      if (!member) throw new Error(`Character in ${props.scene.id} has no cast member "${str(p, "appearanceId")}"`);
      // Parse interact prop: { prop: "laptop"|"phone"|"mug"|"point-at-number"; hand: "left"|"right" }
      const interactRaw = str(p, "interact");
      let interact: { prop: string; hand: string } | undefined;
      if (interactRaw) {
        try {
          interact = JSON.parse(interactRaw);
          if (interact.prop !== "laptop" && interact.prop !== "phone" && interact.prop !== "mug" && interact.prop !== "point-at-number") {
            interact = undefined;
          }
        } catch { interact = undefined; }
      }
      // Compute handTargets from interact prop if specified
      let handTargets: { left?: [number, number]; right?: [number, number] } = undefined;
      if (interact) {
        const scale = props.spec.theme.height / 400;
        const box = component.box; // EpisodeBox in canvas coords
        // Convert canvas box to slot-relative: left/top are offsets from safe area
        // Slot pixels: (0,0) is at canvas left+60, top (caption band start area)
        // We'll use the component box directly converted
        const anchor: [number, number] = [0, 0]; // default
        if (interact.prop === "laptop") {
          // Laptop anchor: use laptop anchorsFor
          const laptopBox = { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
          const anchors = Laptop.anchorsFor(laptopBox);
          // Map hand: "right" -> screenEdge, "left" -> keyboard
          if (interact.hand === "right") {
            handTargets = { right: [anchors.screenEdge[0] * scale, anchors.screenEdge[1] * scale] };
          } else {
            handTargets = { left: [anchors.keyboard[0] * scale, anchors.keyboard[1] * scale] };
          }
        } else if (interact.prop === "phone") {
          const phoneBox = { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
          const anchors = Phone.anchorsFor(phoneBox);
          if (interact.hand === "right") {
            handTargets = { right: [anchors.screenEdge[0] * scale, anchors.screenEdge[1] * scale] };
          } else {
            handTargets = { left: [anchors.keyboard[0] * scale, anchors.keyboard[1] * scale] };
          }
        } else if (interact.prop === "mug") {
          const mugBox = { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
          const anchors = CoffeeMug.anchorsFor(mugBox);
          // mug has only "handle" anchor; use it for either hand
          handTargets = { [interact.hand]: [anchors.handle[0] * scale, anchors.handle[1] * scale] };
        } else if (interact.prop === "point-at-number") {
          // point-at-number: hand target at centre of caption area
          const captionCentreX = 512; // canvas centre x
          const captionCentreY = 1100; // below caption band
          handTargets = { [interact.hand]: [captionCentreX * scale, captionCentreY * scale] };
        }
      }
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
          glasses={member.glasses}
          mouthFrames={spec.mouthFrames}
          handTargets={handTargets}
        />
      );
    }
    default:
      return null;
  }
}

export function OfficeBackdrop(props: {
  theme: KitTheme;
  scene: ResolvedScene;
  canvas: { width: number; height: number };
}) {
  const { theme, scene, canvas } = props;
  const { width, height } = canvas;
  const seed = scene.id;
  const variant = seedFrom(seed) % 3; // 0=window, 1=wall-clock, 2=bookshelf

  // Floor band at bottom of CONTENT area (y 1100-1166)
  // Content area runs from top to CAPTION_BAND.top - CAPTION_CLEARANCE ≈ 644px
  // Floor band is drawn just above the caption band (which starts at y ≈ 1190)
  const floorTop = 1100;
  const floorBottom = 1166;
  const paperColor = color(theme, "paper");
  const floorColor = darkenHex(paperColor, 0.08);

  // Window rectangle top-right inside safe rect
  // Safe rect: left=60, right=950 (from captionBox), but we use full width minus margins
  const safeLeft = 60;
  const safeRight = width - 130;
  const windowTop = 100;
  const windowBottom = floorTop - 20; // sits above floor band, with gap
  const windowLeft = safeRight - 120; // positioned top-right
  const windowRight = safeRight; // aligns with safe right

  // Determine variant-specific elements
  let windowMullions = "";
  let clock = "";
  let bookshelf = "";

  if (variant === 0) {
    // Window variant: mullions (2 vertical lines)
    const mullionGap = 30;
    const mullion1Left = windowLeft + mullionGap;
    const mullion2Left = windowLeft + 2 * mullionGap;
    windowMullions = `
      <line x1=${mullion1Left} y1=${windowTop} x2=${mullion1Left} y2=${windowBottom} stroke=${color(theme, "line")} stroke-width="1" />
      <line x1=${mullion2Left} y1=${windowTop} x2=${mullion2Left} y2=${windowBottom} stroke=${color(theme, "line")} stroke-width="1" />
    `;
  } else if (variant === 1) {
    // Wall-clock: circle with centre mark
    const clockCX = windowLeft + 60;
    const clockCY = (windowTop + windowBottom) / 2;
    const clockR = 30;
    clock = `
      <circle cx=${clockCX} cy=${clockCY} r=${clockR} fill="none" stroke=${color(theme, "line")} stroke-width="1" />
      <line x1=${clockCX} y1=${windowTop} x2=${clockCX} y2=${clockCY} stroke=${color(theme, "line")} stroke-width="1" />
      <line x1=${clockCX} y1=${clockCY} x2=${windowLeft + 120} y2=${clockCY} stroke=${color(theme, "line")} stroke-width="1" />
    `;
  } else {
    // Bookshelf: 3 rectangular outlines
    const shelfWidth = 50;
    const shelfGap = 10;
    for (let i = 0; i < 3; i++) {
      const shelfY = windowTop + i * (shelfWidth + shelfGap);
      bookshelf += `
        <rect x=${windowLeft} y=${shelfY} width=${shelfWidth} height=${shelfGap} fill="none" stroke=${color(theme, "line")} stroke-width="1" />
      `;
    }
  }

  // All backdrop elements keep clear of the caption band (y 1190-1498)
  // Floor band ends at y=1166, leaving gap before caption band at y=1190

  return (
    <svg
      data-layer="bg"
      width={width}
      height={height}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
    >
      {/* Wall colour - full canvas background */}
      <rect width={width} height={height} fill={paperColor} />

      {/* Floor band - darker tone, ends at y=1166, stays above caption band (y=1190+) */}
      <rect x={0} y={floorTop} width={width} height={floorBottom - floorTop} fill={floorColor} />

      {/* Window rectangle top-right - outline with 2 mullions, variant-dependent */}
      <rect
        x={windowLeft}
        y={windowTop}
        width={windowRight - windowLeft}
        height={windowBottom - windowTop}
        fill="none"
        stroke={color(theme, "line")}
        stroke-width="1"
      />
      {windowMullions}

      {/* Variant-specific: wall-clock or bookshelf */}
      {variant === 1 && clock}
      {variant === 2 && bookshelf}

      {/* Notification placeholder area bottom-left - stays well clear of caption band */}
      {/* This ensures no backdrop element encroaches into the caption band region */}
    </svg>
  );
}

export function EpisodeSceneView(props: {
  spec: EpisodeSpec;
  scene: ResolvedScene;
  localFrame: number;
  globalFrame: number;
  fps: number;
  debug?: boolean;
}) {
  const { spec, scene, localFrame, globalFrame, fps, theme } = { ...props, theme: props.spec.theme };
  const canvas = { width: CANVAS_WIDTH, height: CANVAS_HEIGHT };
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", backgroundColor: color(theme, "paper"), fontFamily: FONT }}>
      <OfficeBackdrop theme={theme} scene={scene} canvas={canvas} />
      {scene.components.map((component, index) => (
        <Slot key={`${scene.id}:${component.type}:${component.slot}`} box={component.box} slot={component.slot} motion={motionFor({ theme, frame: localFrame, fps, index, seed: `${scene.id}:${component.slot}` })}>
          {renderComponent({ component, theme, scene, spec, localFrame, globalFrame, fps })}
        </Slot>
      ))}
      <CaptionTrack theme={theme} words={spec.words} globalFrame={globalFrame} fps={fps} fallback={scene.caption} />
      <FixtureWatermark theme={theme} text={spec.watermark} />
      <DebugLabel debug={props.debug === true} theme={theme} label={`${scene.id} f${localFrame}`} />
    </div>
  );
}

export { makeEnvelope };
