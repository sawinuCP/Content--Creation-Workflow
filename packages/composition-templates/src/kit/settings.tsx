/**
 * Scene settings (backgrounds). Every setting is pure SVG built only from the theme palette, so changing
 * the theme recolours it. All motion comes from the frame number, never from Math.random.
 * Anything solid stays out of the caption band's reading area: the lower region is a light tint.
 */

import React from "react";
import { FLOOR_BOTTOM, FLOOR_TOP, OfficeBackdrop } from "./components.js";
import type { SettingId } from "./episode.js";
import { seededRandom } from "./motion.js";
import { organicAmp } from "./noise.js";
import { darkenHex } from "./rig.js";
import { color, parseHex, type KitTheme } from "./theme.js";

const W = 1080;
const H = 1920;

/** Mix two #rrggbb colours; t=0 gives a, t=1 gives b. */
export function mixHex(a: string, b: string, t: number): string {
  const x = parseHex(a);
  const y = parseHex(b);
  const k = Math.max(0, Math.min(1, t));
  const to = (p: number, q: number) => Math.round(p + (q - p) * k).toString(16).padStart(2, "0");
  return `#${to(x.r, y.r)}${to(x.g, y.g)}${to(x.b, y.b)}`;
}

/** Position of something that drifts right at `speed` px/frame and wraps inside [-margin, span+margin]. */
export function drift(base: number, frame: number, speed: number, span: number, margin = 200): number {
  const range = span + margin * 2;
  const v = (((base + frame * speed + margin) % range) + range) % range;
  return v - margin;
}

function Cloud(props: { x: number; y: number; scale: number; fill: string }) {
  const { x, y, scale, fill } = props;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} fill={fill}>
      <ellipse cx={0} cy={0} rx={70} ry={26} />
      <ellipse cx={-34} cy={-16} rx={34} ry={26} />
      <ellipse cx={20} cy={-24} rx={40} ry={30} />
    </g>
  );
}

function skylineRects(seed: number, count: number, minH: number, maxH: number, widthMin: number, widthMax: number) {
  const rnd = seededRandom(seed);
  const out: Array<{ x: number; w: number; h: number }> = [];
  let x = 0;
  for (let i = 0; i < count; i += 1) {
    const w = Math.round(widthMin + rnd() * (widthMax - widthMin));
    const h = Math.round(minH + rnd() * (maxH - minH));
    out.push({ x, w, h });
    x += w + Math.round(rnd() * 8);
  }
  return { rects: out, period: x };
}

/** A skyline strip that scrolls left and wraps, built from two copies. */
function SkylineLayer(props: { seed: number; baseY: number; fill: string; frame: number; speed: number; minH: number; maxH: number }) {
  const { rects, period } = skylineRects(props.seed, 16, props.minH, props.maxH, 60, 130);
  const shift = -((props.frame * props.speed) % period);
  return (
    <g fill={props.fill} transform={`translate(${shift} 0)`}>
      {[0, 1, 2].map((copy) =>
        rects.map((r, i) => <rect key={`${copy}-${i}`} x={r.x + copy * period} y={props.baseY - r.h} width={r.w} height={r.h} />),
      )}
    </g>
  );
}

/** Floor colour continuing from the floor band to the bottom edge, darker toward the camera. */
export function UnderFloor(props: { fill: string; id: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`under-${props.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={props.fill} />
          <stop offset="1" stopColor={darkenHex(props.fill, 0.28)} />
        </linearGradient>
      </defs>
      <rect x={0} y={FLOOR_BOTTOM} width={W} height={H - FLOOR_BOTTOM + 1000} fill={`url(#under-${props.id})`} />
      <rect x={0} y={FLOOR_BOTTOM} width={W} height={4} fill={darkenHex(props.fill, 0.12)} />
    </>
  );
}

function Ground(props: { theme: KitTheme; fill: string; line: string }) {
  const paper = color(props.theme, "paper");
  return (
    <>
      <rect x={0} y={FLOOR_TOP} width={W} height={FLOOR_BOTTOM - FLOOR_TOP} fill={props.fill} />
      <rect x={0} y={FLOOR_TOP - 6} width={W} height={6} fill={props.line} />
      {/* the floor keeps going under the captions and gets darker toward the camera */}
      <UnderFloor fill={props.fill} id="ground" />
    </>
  );
}

function Park(props: { theme: KitTheme; frame: number; variant: number }) {
  const { theme, frame } = props;
  const paper = color(theme, "paper");
  const sky = mixHex(paper, color(theme, "accent"), 0.16);
  const grass = mixHex(paper, color(theme, "positive"), 0.4);
  const hill = mixHex(paper, color(theme, "positive"), 0.25);
  const far = mixHex(sky, color(theme, "muted"), 0.22);
  const white = color(theme, "white");
  const bob = Math.sin(frame / 40) * 6;
  return (
    <svg data-layer="bg" data-setting="park" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <rect x={0} y={-1000} width={W} height={FLOOR_TOP + 1000} fill={sky} />
      <circle cx={850} cy={380 + bob + organicAmp("park-sun", frame, 8, 0.009, 2)} r={64} fill={color(theme, "highlight")} />
      <Cloud x={drift(200, frame, 0.5, W) + organicAmp("park-cloud-a", frame, 18, 0.007, 0)} y={420 + organicAmp("park-cloud-a", frame, 10, 0.006, 1)} scale={1.2} fill={white} />
      <Cloud x={drift(620, frame, 0.3, W) + organicAmp("park-cloud-b", frame, 14, 0.008, 0)} y={560 + organicAmp("park-cloud-b", frame, 8, 0.005, 1)} scale={0.9} fill={white} />
      <Cloud x={drift(940, frame, 0.7, W) + organicAmp("park-cloud-c", frame, 20, 0.006, 0)} y={340 + organicAmp("park-cloud-c", frame, 9, 0.007, 1)} scale={0.7} fill={white} />
      <SkylineLayer seed={11} baseY={FLOOR_TOP - 30} fill={far} frame={frame} speed={0.25} minH={120} maxH={330} />
      <path d={`M0 ${FLOOR_TOP - 20} Q270 ${FLOOR_TOP - 150} 560 ${FLOOR_TOP - 50} T${W} ${FLOOR_TOP - 70} L${W} ${FLOOR_TOP} L0 ${FLOOR_TOP} Z`} fill={hill} />
      {[130, 470, 960].map((x, i) => (
        <g key={x}>
          <rect x={x - 8} y={FLOOR_TOP - 110 - i * 8} width={16} height={110 + i * 8} fill={darkenHex(mixHex(paper, color(theme, "highlight"), 0.5), 0.45)} />
          <circle cx={x} cy={FLOOR_TOP - 140 - i * 8} r={54 - i * 4} fill={darkenHex(grass, 0.12)} />
        </g>
      ))}
      <Ground theme={theme} fill={grass} line={darkenHex(grass, 0.2)} />
    </svg>
  );
}

function City(props: { theme: KitTheme; frame: number; variant: number }) {
  const { theme, frame } = props;
  const paper = color(theme, "paper");
  const sky = mixHex(paper, color(theme, "accent"), 0.12);
  const far = mixHex(sky, color(theme, "accent"), 0.22);
  const near = mixHex(sky, color(theme, "muted"), 0.4);
  const hedge = mixHex(paper, color(theme, "positive"), 0.45);
  const street = mixHex(paper, color(theme, "muted"), 0.3);
  return (
    <svg data-layer="bg" data-setting="city" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <rect x={0} y={-1000} width={W} height={FLOOR_TOP + 1000} fill={sky} />
      <Cloud x={drift(300, frame, 0.35, W) + organicAmp("city-cloud-a", frame, 16, 0.007, 0)} y={380 + organicAmp("city-cloud-a", frame, 9, 0.006, 1)} scale={1} fill={color(theme, "white")} />
      <SkylineLayer seed={21} baseY={FLOOR_TOP - 40} fill={far} frame={frame} speed={0.3} minH={220} maxH={560} />
      <SkylineLayer seed={22} baseY={FLOOR_TOP - 10} fill={near} frame={frame} speed={0.7} minH={120} maxH={360} />
      {Array.from({ length: 12 }, (_, i) => (
        <circle key={i} cx={40 + i * 92} cy={FLOOR_TOP - 8} r={46} fill={hedge} />
      ))}
      <Ground theme={theme} fill={street} line={darkenHex(street, 0.25)} />
    </svg>
  );
}

function Graph(props: { theme: KitTheme; frame: number; variant: number }) {
  const { theme, frame } = props;
  const paper = color(theme, "paper");
  const grid = mixHex(paper, color(theme, "muted"), 0.14);
  const axis = mixHex(paper, color(theme, "muted"), 0.38);
  const slide = (frame * 0.4) % 60;
  const xs = Array.from({ length: 19 }, (_, i) => i * 60 - slide);
  const ys = Array.from({ length: 32 }, (_, i) => i * 60);
  return (
    <svg data-layer="bg" data-setting="graph" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <rect x={-10} y={-1000} width={W + 20} height={H + 2000} fill={paper} />
      {xs.map((x, i) => <line key={`x${i}`} x1={x} y1={0} x2={x} y2={H} stroke={grid} strokeWidth={2} />)}
      {ys.map((y, i) => <line key={`y${i}`} x1={0} y1={y} x2={W} y2={y} stroke={grid} strokeWidth={2} />)}
      <line x1={0} y1={FLOOR_TOP} x2={W} y2={FLOOR_TOP} stroke={axis} strokeWidth={6} />
      <rect x={0} y={FLOOR_TOP + 3} width={W} height={FLOOR_BOTTOM - FLOOR_TOP} fill={mixHex(paper, color(theme, "muted"), 0.08)} />
      <UnderFloor fill={mixHex(paper, color(theme, "muted"), 0.08)} id="graph" />
    </svg>
  );
}

function Pastel(props: { theme: KitTheme; frame: number; variant: number }) {
  const { theme, frame, variant } = props;
  const paper = color(theme, "paper");
  const base = mixHex(paper, color(theme, "highlight"), 0.28);
  const blobA = mixHex(base, color(theme, "accent"), 0.14);
  const blobB = mixHex(base, color(theme, "white"), 0.5);
  const phase = (variant % 7) * 0.9;
  return (
    <svg data-layer="bg" data-setting="pastel" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <rect x={-10} y={-1000} width={W + 20} height={H + 2000} fill={base} />
      <circle cx={220 + Math.sin(frame / 60 + phase) * 30 + organicAmp("pastel-a", frame, 16, 0.006, 0)} cy={520 + organicAmp("pastel-a", frame, 12, 0.005, 1)} r={260} fill={blobB} />
      <circle cx={860 + Math.cos(frame / 70 + phase) * 30 + organicAmp("pastel-b", frame, 16, 0.007, 0)} cy={760 + organicAmp("pastel-b", frame, 12, 0.004, 1)} r={200} fill={blobA} />
      <circle cx={540} cy={1700} r={380} fill={blobB} />
      <ellipse cx={540} cy={FLOOR_BOTTOM - 10} rx={460} ry={34} fill={darkenHex(base, 0.1)} />
    </svg>
  );
}

function Home(props: { theme: KitTheme; frame: number; variant: number }) {
  const { theme } = props;
  const paper = color(theme, "paper");
  const line = color(theme, "line");
  const wall = mixHex(paper, color(theme, "highlight"), 0.12);
  const wood = darkenHex(mixHex(paper, color(theme, "highlight"), 0.5), 0.12);
  const sky = mixHex(paper, color(theme, "accent"), 0.2);
  return (
    <svg data-layer="bg" data-setting="home" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <rect x={0} y={-1000} width={W} height={FLOOR_TOP + 1000} fill={wall} />
      <rect x={120} y={330} width={240} height={300} fill={sky} stroke={line} strokeWidth={8} />
      <line x1={240} y1={330} x2={240} y2={630} stroke={line} strokeWidth={6} />
      <line x1={120} y1={480} x2={360} y2={480} stroke={line} strokeWidth={6} />
      <rect x={96} y={318} width={36} height={330} fill={mixHex(wall, color(theme, "accent"), 0.35)} />
      <rect x={348} y={318} width={36} height={330} fill={mixHex(wall, color(theme, "accent"), 0.35)} />
      <g stroke={line} strokeWidth={4} fill="none">
        <rect x={760} y={340} width={150} height={110} rx={4} />
        <rect x={800} y={480} width={90} height={90} rx={4} />
        <path d="M740 760 L930 760" />
      </g>
      <rect x={0} y={FLOOR_TOP - 160} width={W} height={160} fill={darkenHex(wall, 0.05)} />
      <rect x={0} y={FLOOR_TOP} width={W} height={FLOOR_BOTTOM - FLOOR_TOP} fill={wood} />
      {[0, 1, 2].map((i) => <line key={i} x1={0} y1={FLOOR_TOP + 42 + i * 42} x2={W} y2={FLOOR_TOP + 42 + i * 42} stroke={darkenHex(wood, 0.15)} strokeWidth={3} />)}
      <rect x={0} y={FLOOR_TOP - 6} width={W} height={6} fill={line} />
      <UnderFloor fill={wood} id="home" />
    </svg>
  );
}

function Void(props: { theme: KitTheme; frame: number; variant: number }) {
  const { theme, frame } = props;
  const paper = color(theme, "paper");
  const dot = mixHex(paper, color(theme, "muted"), 0.22);
  const off = (frame * 0.3) % 80;
  return (
    <svg data-layer="bg" data-setting="void" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
      <rect x={-10} y={-1000} width={W + 20} height={H + 2000} fill={paper} />
      {Array.from({ length: 14 }, (_, r) =>
        Array.from({ length: 14 }, (_, c) => <circle key={`${r}-${c}`} cx={c * 80 + 40 - off} cy={r * 80 + 300} r={3} fill={dot} />),
      )}
      <ellipse cx={540} cy={FLOOR_BOTTOM - 20} rx={420} ry={26} fill={darkenHex(paper, 0.07)} />
    </svg>
  );
}

export function SettingBackdrop(props: { theme: KitTheme; setting: SettingId; variant: number; frame: number }) {
  const { theme, setting, variant, frame } = props;
  switch (setting) {
    case "park":
      return <Park theme={theme} frame={frame} variant={variant} />;
    case "city":
      return <City theme={theme} frame={frame} variant={variant} />;
    case "graph":
      return <Graph theme={theme} frame={frame} variant={variant} />;
    case "pastel":
      return <Pastel theme={theme} frame={frame} variant={variant} />;
    case "home":
      return <Home theme={theme} frame={frame} variant={variant} />;
    case "void":
      return <Void theme={theme} frame={frame} variant={variant} />;
    default:
      return <OfficeBackdrop theme={theme} variant={variant} />;
  }
}
