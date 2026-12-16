/**
 * Parametric SVG character rig. Every limb is derived from pose angles, so the
 * same component renders any character in the episode without image assets.
 * Faces are part of the rig: eyes blink, brows and mouth are explicit states.
 */

import { seededRandom } from "./motion.js";

export type Pose =
  | "standing"
  | "explain"
  | "point"
  | "shrug"
  | "thinking"
  | "surprised"
  | "smug"
  | "seated";

export type BrowState = 
  | "neutral"
  | "raised"
  | "worried"
  | "smug"
  | "happy"
  | "sad"
  | "angry"
  | "focus";
export const BROW_STATES: BrowState[] = [
  "neutral",
  "raised",
  "worried",
  "smug",
  "happy",
  "sad",
  "angry",
  "focus",
];
export type MouthShape = "closed" | "small" | "wide" | "o";

export const POSES: Pose[] = ["standing", "explain", "point", "shrug", "thinking", "surprised", "smug", "seated"];
export const MOUTH_SHAPES: MouthShape[] = ["closed", "small", "wide", "o"];

export interface CharacterParams {
  pose: Pose;
  /** Previous pose for a spring blend. */
  fromPose?: Pose;
  /** 0..1 (may overshoot above 1 for spring). */
  poseProgress?: number;
  /** Rendered height in px; the rig is authored in a 200x400 viewBox. */
  height: number;
  skin: string;
  hair: string;
  shirt: string;
  jacket: string;
  accent: string;
  trousers: string;
  hairStyle?: number;
  brow?: BrowState;
  mouth?: MouthShape;
  /** 0 = open, 1 = closed. */
  blink?: number;
  breathing?: number;
  headBob?: number;
  glasses?: boolean;
  seated?: boolean;
  /** Hand targets in rig coordinates (200x400 viewBox); an arm with a target is solved by IK. */
  handTargets?: { left?: [number, number]; right?: [number, number] };
  /** Where the eyes look; pupils shift up to 3 units. */
  lookTarget?: "camera" | "prop" | "other";
  /** Leg swing in degrees (walk-in); left leg gets +deg, right leg -deg. Ignored when seated. */
  legSwingDeg?: number;
}

export type RigPart =
  | {
      id: string;
      kind: "circle";
      cx: number;
      cy: number;
      r: number;
      fill: string;
      transform?: string;
    }
  | {
      id: string;
      kind: "ellipse";
      cx: number;
      cy: number;
      rx: number;
      ry: number;
      fill: string;
      stroke?: string;
      strokeWidth?: number;
      transform?: string;
    }
  | {
      id: string;
      kind: "rect";
      x: number;
      y: number;
      width: number;
      height: number;
      rx: number;
      fill: string;
      stroke?: string;
      strokeWidth?: number;
      transform?: string;
    }
  | {
      id: string;
      kind: "path";
      d: string;
      fill: string;
      stroke?: string;
      strokeWidth?: number;
      transform?: string;
    };

interface PoseAngles {
  left: [number, number];
  right: [number, number];
  headTilt?: number;
}

const POSE_ANGLES: Record<Pose, PoseAngles> = {
  standing: { left: [8, 4], right: [-8, -4] },
  explain: { left: [38, 18], right: [-34, -8] },
  point: { left: [22, 8], right: [-78, -6] },
  shrug: { left: [118, 34], right: [-118, -34] },
  thinking: { left: [14, 6], right: [-150, -74], headTilt: -4 },
  surprised: { left: [142, 26], right: [-142, -26], headTilt: 2 },
  smug: { left: [64, 42], right: [-54, -38], headTilt: 3 },
  seated: { left: [26, 74], right: [-24, -70] },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function blendAngles(from: PoseAngles, to: PoseAngles, t: number): PoseAngles {
  return {
    left: [lerp(from.left[0], to.left[0], t), lerp(from.left[1], to.left[1], t)],
    right: [lerp(from.right[0], to.right[0], t), lerp(from.right[1], to.right[1], t)],
    headTilt: lerp(from.headTilt ?? 0, to.headTilt ?? 0, t),
  };
}

function poseFor(params: CharacterParams): PoseAngles {
  const to = POSE_ANGLES[params.pose];
  if (!params.fromPose || params.poseProgress === undefined) return to;
  return blendAngles(POSE_ANGLES[params.fromPose], to, params.poseProgress);
}

/** Arm geometry: shoulder -> elbow -> hand, rotated around the shoulder. */
function arm(prefix: string, _side: "left" | "right", shoulder: [number, number], angles: [number, number]) {
  // A segment at angle t points along (-sin t, cos t), exactly what SVG rotate(t) does to a
  // downward rect. Left-arm angles are positive (outward = -x), right-arm angles negative.
  const dir = -1;
  const [upper, lower] = angles;
  const upperLength = 46;
  const lowerLength = 44;
  const elbowAngle = ((upper + lower) * Math.PI) / 180;
  const upperAngle = (upper * Math.PI) / 180;
  const elbowX = shoulder[0] + dir * Math.sin(upperAngle) * upperLength;
  const elbowY = shoulder[1] + Math.cos(upperAngle) * upperLength;
  const handX = elbowX + dir * Math.sin(elbowAngle) * lowerLength;
  const handY = elbowY + Math.cos(elbowAngle) * lowerLength;
  return {
    elbow: [elbowX, elbowY] as const,
    hand: [handX, handY] as const,
    midUpper: [shoulder[0] + (elbowX - shoulder[0]) / 2, shoulder[1] + (elbowY - shoulder[1]) / 2] as const,
    midLower: [elbowX + (handX - elbowX) / 2, elbowY + (handY - elbowY) / 2] as const,
    prefix,
  };
}

export function hairPath(style: number): string {
  switch (((style % 8) + 8) % 8) {
    case 0:
      return "M72 56 Q74 26 100 26 Q126 26 128 56 Q120 42 100 44 Q80 46 72 56 Z";
    case 1:
      return "M70 58 Q70 22 100 22 Q130 22 130 58 L126 48 Q118 34 100 36 Q82 34 74 48 Z";
    case 2:
      return "M70 60 Q68 24 100 24 Q132 24 132 60 Q128 44 116 40 Q104 52 84 44 Q74 48 70 60 Z";
    case 3:
      return "M72 54 Q76 24 100 24 Q124 24 128 54 Q134 70 126 78 Q120 52 100 46 Q80 52 74 78 Q66 70 72 54 Z";
    case 4:
      return "M74 58 Q72 26 100 26 Q128 26 126 58 Q124 38 100 40 Q76 38 74 58 Z M76 46 Q86 30 100 30 Q114 30 124 46 Q112 38 100 38 Q88 38 76 46 Z";
    case 5:
      return "M72 56 Q74 26 100 26 Q126 26 128 56 L120 50 Q112 36 100 38 Q88 36 80 50 Z";
    case 6:
      // cap plus a bun on top
      return "M72 56 Q74 26 100 26 Q126 26 128 56 Q120 42 100 44 Q80 46 72 56 Z M88 20 a12 12 0 1 1 24 0 a12 12 0 1 1 -24 0 Z";
    default:
      // case 7: cap plus long side curtains that stay left and right of the eyes (eyes at x 82-118)
      return "M70 56 Q72 26 100 26 Q128 26 130 56 Q120 42 100 44 Q80 46 70 56 Z M70 52 Q60 84 66 112 L80 112 Q76 84 76 58 Z M130 52 Q140 84 134 112 L120 112 Q124 84 124 58 Z";
  }
}

export function browPath(side: "left" | "right", state: BrowState): string {
  const x = side === "left" ? 80 : 106;
  const dir = side === "left" ? 1 : -1;
  switch (state) {
    case "raised":
      return `M${x} 46 Q${x + 7 * dir} 40 ${x + 14 * dir} 44`;
    case "worried":
      return `M${x} 48 Q${x + 7 * dir} 42 ${x + 14 * dir} 48`;
    case "smug":
      return `M${x} 46 Q${x + 7 * dir} 44 ${x + 14 * dir} 49`;
    case "happy":
      return `M${x} 47 Q${x + 7 * dir} 40 ${x + 14 * dir} 47`;
    case "sad":
      // inner end (toward the nose) lifted
      return `M${x} 48 L${x + 14 * dir} 43`;
    case "angry":
      // inner end pulled down
      return `M${x} 42 L${x + 14 * dir} 48`;
    case "focus":
      return `M${x} 47 L${x + 14 * dir} 47`;
    default:
      return `M${x} 45 L${x + 14 * dir} 45`;
  }
}

function mouthPart(shape: MouthShape, ink: string): RigPart {
  switch (shape) {
    case "small":
      return { id: "mouth", kind: "ellipse", cx: 100, cy: 79, rx: 6, ry: 3, fill: ink };
    case "wide":
      return { id: "mouth", kind: "ellipse", cx: 100, cy: 79, rx: 11, ry: 5, fill: ink };
    case "o":
      return { id: "mouth", kind: "ellipse", cx: 100, cy: 79, rx: 5, ry: 7, fill: ink };
    default:
      return { id: "mouth", kind: "path", d: "M92 78 Q100 82 108 78", fill: "none", stroke: ink, strokeWidth: 2 };
  }
}

/** Darken a #rrggbb colour by `amount` (0..1). Used so facial features never take the theme accent. */
export function darkenHex(hex: string, amount: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return "#3a1f14";
  const n = Number.parseInt(m[1], 16);
  const f = 1 - Math.max(0, Math.min(1, amount));
  const to = (v: number) => Math.round(v * f).toString(16).padStart(2, "0");
  return `#${to((n >> 16) & 255)}${to((n >> 8) & 255)}${to(n & 255)}`;
}

export function characterParts(params: CharacterParams): RigPart[] {
  const pose = poseFor(params);
  const skin = params.skin;
  const sleeves = params.jacket;
  const ink = params.accent; // tie only
  // Facial features come from the skin tone, never from the theme accent (no blue lips).
  const faceInk = darkenHex(skin, 0.6);
  const leftAngles: [number, number] = params.handTargets?.left
    ? (() => { const r = solveArm([72, 112], params.handTargets.left, UPPER_ARM_LEN, LOWER_ARM_LEN, true); return [r.upperDeg, r.lowerDeg] as [number, number]; })()
    : pose.left;
  const rightAngles: [number, number] = params.handTargets?.right
    ? (() => { const r = solveArm([128, 112], params.handTargets.right, UPPER_ARM_LEN, LOWER_ARM_LEN, true); return [r.upperDeg, r.lowerDeg] as [number, number]; })()
    : pose.right;
  const left = arm("left", "left", [72, 112], leftAngles);
  const right = arm("right", "right", [128, 112], rightAngles);
  const lookX = params.lookTarget === "prop" ? 2.5 : params.lookTarget === "other" ? -3 : 0;
  const lookY = params.lookTarget === "camera" ? -1.5 : params.lookTarget ? 1 : 0;
  const seated = params.seated === true || params.pose === "seated";
  const breath = params.breathing ?? 0;
  const bob = params.headBob ?? 0;
  const blink = Math.max(0, Math.min(1, params.blink ?? 0));
  const eyeRy = Math.max(0.8, 5 * (1 - blink));
  const hairStyle = params.hairStyle ?? 0;
  const parts: RigPart[] = [
    // legs and shoes first so the torso overlaps them
    { id: "leg-left", kind: "rect", x: 74, y: 236, width: 22, height: seated ? 92 : 128, rx: 9, fill: params.trousers, transform: seated ? "rotate(72 85 236)" : params.legSwingDeg ? `rotate(${params.legSwingDeg} 85 236)` : undefined },
    { id: "leg-right", kind: "rect", x: 104, y: 236, width: 22, height: seated ? 92 : 128, rx: 9, fill: params.trousers, transform: seated ? "rotate(-72 115 236)" : params.legSwingDeg ? `rotate(${-params.legSwingDeg} 115 236)` : undefined },
    { id: "shoe-left", kind: "rect", x: 62, y: seated ? 318 : 356, width: 40, height: 16, rx: 8, fill: params.hair },
    { id: "shoe-right", kind: "rect", x: 98, y: seated ? 318 : 356, width: 40, height: 16, rx: 8, fill: params.hair },
    // torso (breathing expands it by 2 px)
    {
      id: "torso",
      kind: "path",
      d: `M64 108 Q100 ${92 - breath * 2} 136 108 L146 246 Q100 258 54 246 Z`,
      fill: sleeves,
    },
    {
      id: "shirt",
      kind: "path",
      d: "M92 104 L108 104 L116 246 L84 246 Z",
      fill: params.shirt,
    },
    { id: "tie", kind: "path", d: "M97 108 L103 108 L108 168 L100 190 L92 168 Z", fill: ink },
    // head group: neck, face, hair, features
    { id: "neck", kind: "rect", x: 92, y: 84, width: 16, height: 24, rx: 5, fill: skin },
    { id: "head", kind: "circle", cx: 100, cy: 62 + bob, r: 30, fill: skin },
    { id: "hair", kind: "path", d: hairPath(hairStyle), fill: params.hair, transform: `translate(0 ${bob})` },
    { id: "eye-left", kind: "ellipse", cx: 88, cy: 58 + bob, rx: 5.5, ry: eyeRy, fill: "white" },
    { id: "eye-right", kind: "ellipse", cx: 112, cy: 58 + bob, rx: 5.5, ry: eyeRy, fill: "white" },
    { id: "pupil-left", kind: "circle", cx: 88 + lookX, cy: 58 + bob + lookY, r: Math.max(0.6, 2.6 * (1 - blink)), fill: params.hair },
    { id: "pupil-right", kind: "circle", cx: 112 + lookX, cy: 58 + bob + lookY, r: Math.max(0.6, 2.6 * (1 - blink)), fill: params.hair },
    { id: "brow-left", kind: "path", d: browPath("left", params.brow ?? "neutral"), fill: "none", stroke: params.hair, strokeWidth: 2.5, transform: `translate(0 ${bob})` },
    { id: "brow-right", kind: "path", d: browPath("right", params.brow ?? "neutral"), fill: "none", stroke: params.hair, strokeWidth: 2.5, transform: `translate(0 ${bob})` },
    { id: "nose", kind: "path", d: "M100 62 L96 70 L103 70", fill: "none", stroke: faceInk, strokeWidth: 1.5 },
    mouthPart(params.mouth ?? "closed", faceInk),
    // arms as two segments plus a hand
    { id: `${left.prefix}-upper`, kind: "rect", x: left.midUpper[0] - 8, y: left.midUpper[1] - 22, width: 16, height: 44, rx: 8, fill: sleeves, transform: `rotate(${leftAngles[0]} ${left.midUpper[0]} ${left.midUpper[1]})` },
    { id: `${left.prefix}-lower`, kind: "rect", x: left.midLower[0] - 7, y: left.midLower[1] - 20, width: 14, height: 40, rx: 7, fill: sleeves, transform: `rotate(${leftAngles[0] + leftAngles[1]} ${left.midLower[0]} ${left.midLower[1]})` },
    { id: `${left.prefix}-hand`, kind: "circle", cx: left.hand[0], cy: left.hand[1], r: 8, fill: skin },
    { id: `${right.prefix}-upper`, kind: "rect", x: right.midUpper[0] - 8, y: right.midUpper[1] - 22, width: 16, height: 44, rx: 8, fill: sleeves, transform: `rotate(${rightAngles[0]} ${right.midUpper[0]} ${right.midUpper[1]})` },
    { id: `${right.prefix}-lower`, kind: "rect", x: right.midLower[0] - 7, y: right.midLower[1] - 20, width: 14, height: 40, rx: 7, fill: sleeves, transform: `rotate(${rightAngles[0] + rightAngles[1]} ${right.midLower[0]} ${right.midLower[1]})` },
    { id: `${right.prefix}-hand`, kind: "circle", cx: right.hand[0], cy: right.hand[1], r: 8, fill: skin },
  ];
  if (params.glasses) {
    parts.push(
      { id: "glasses-left", kind: "rect", x: 79, y: 52 + bob, width: 18, height: 12, rx: 4, fill: "none", stroke: params.hair, strokeWidth: 2 },
      { id: "glasses-right", kind: "rect", x: 103, y: 52 + bob, width: 18, height: 12, rx: 4, fill: "none", stroke: params.hair, strokeWidth: 2 },
      { id: "glasses-bridge", kind: "rect", x: 96, y: 56 + bob, width: 8, height: 2, rx: 1, fill: params.hair },
    );
  }
  if (pose.headTilt) {
    for (const part of parts) {
      if (["head", "hair", "eye-left", "eye-right", "pupil-left", "pupil-right", "brow-left", "brow-right", "nose", "mouth", "glasses-left", "glasses-right", "glasses-bridge"].includes(part.id)) {
        part.transform = `${part.transform ?? ""} rotate(${pose.headTilt} 100 ${62 + bob})`.trim();
      }
    }
  }
  return parts;
}

export const UPPER_ARM_LEN = 46;
export const LOWER_ARM_LEN = 44;

/** Hand position for the angle convention used by arm(): segment at angle t points along (-sin t, cos t). */
export function armForward(
  shoulder: [number, number],
  upperDeg: number,
  lowerDeg: number,
  upperLen = UPPER_ARM_LEN,
  lowerLen = LOWER_ARM_LEN,
): { elbow: [number, number]; hand: [number, number] } {
  const u = (upperDeg * Math.PI) / 180;
  const v = ((upperDeg + lowerDeg) * Math.PI) / 180;
  const elbow: [number, number] = [shoulder[0] - Math.sin(u) * upperLen, shoulder[1] + Math.cos(u) * upperLen];
  const hand: [number, number] = [elbow[0] - Math.sin(v) * lowerLen, elbow[1] + Math.cos(v) * lowerLen];
  return { elbow, hand };
}

/**
 * Two-bone IK in the same convention as arm(). Returns the two angles (degrees)
 * that put the hand on `target`; a target beyond reach is clamped to the arm's
 * maximum reach along the same direction (reachable=false). `elbowDown` picks the
 * solution whose elbow hangs lower on screen (the natural one).
 */
export function solveArm(
  shoulder: [number, number],
  target: [number, number],
  upperLen = UPPER_ARM_LEN,
  lowerLen = LOWER_ARM_LEN,
  elbowDown = true,
): { upperDeg: number; lowerDeg: number; reachable: boolean; hand: [number, number] } {
  const dx = target[0] - shoulder[0];
  const dy = target[1] - shoulder[1];
  const rawDist = Math.hypot(dx, dy);
  const minReach = Math.abs(upperLen - lowerLen) + 0.01;
  const maxReach = upperLen + lowerLen;
  const reachable = rawDist <= maxReach && rawDist >= minReach;
  const c = Math.min(maxReach, Math.max(minReach, rawDist));
  const phi = rawDist === 0 ? 0 : Math.atan2(-dx, dy);
  const clampCos = (v: number) => Math.max(-1, Math.min(1, v));
  const alpha = Math.acos(clampCos((upperLen * upperLen + c * c - lowerLen * lowerLen) / (2 * upperLen * c)));
  const beta = Math.acos(clampCos((upperLen * upperLen + lowerLen * lowerLen - c * c) / (2 * upperLen * lowerLen)));
  let best: { upperDeg: number; lowerDeg: number; elbowY: number; hand: [number, number] } | undefined;
  for (const bend of [1, -1]) {
    const upperDeg = ((phi + bend * alpha) * 180) / Math.PI;
    const lowerDeg = (-bend * (Math.PI - beta) * 180) / Math.PI;
    const fk = armForward(shoulder, upperDeg, lowerDeg, upperLen, lowerLen);
    const better = !best || (elbowDown ? fk.elbow[1] > best.elbowY : fk.elbow[1] < best.elbowY);
    if (better) best = { upperDeg, lowerDeg, elbowY: fk.elbow[1], hand: fk.hand };
  }
  const found = best as NonNullable<typeof best>;
  return { upperDeg: found.upperDeg, lowerDeg: found.lowerDeg, reachable, hand: found.hand };
}

/** Deterministic hand positions, used to anchor props to the rig. */
export function characterHands(params: CharacterParams): { left: [number, number]; right: [number, number] } {
  const pose = poseFor(params);
  const left = arm("left", "left", [72, 112], pose.left);
  const right = arm("right", "right", [128, 112], pose.right);
  return { left: [left.hand[0], left.hand[1]], right: [right.hand[0], right.hand[1]] };
}

/**
 * Seeded blink: the interval is 3-5 s and the lid closes for ~0.12 s.
 * Returns 1 when fully closed and 0 when open.
 */
export function blinkAt(frame: number, fps: number, seed: number): number {
  const random = seededRandom(seed);
  const interval = 3 + random() * 2;
  const offset = random() * interval;
  const phase = ((frame / fps + offset) % interval) / interval;
  const close = 0.045;
  const reopen = 0.075;
  if (phase < close) return phase / close;
  if (phase < close + reopen) return 1 - (phase - close) / reopen;
  return 0;
}

/** Quantise the envelope to a mouth shape, holding each shape for `holdFrames`. */
export function mouthAt(frame: number, mouthFrames: readonly number[] | undefined, holdFrames = 3): MouthShape {
  if (!mouthFrames || mouthFrames.length === 0) return "closed";
  const index = Math.min(mouthFrames.length - 1, Math.max(0, Math.floor(frame / holdFrames) * holdFrames));
  return MOUTH_SHAPES[Math.max(0, Math.min(3, mouthFrames[index] ?? 0))];
}

/** Per-video-frame RMS envelope from PCM samples, normalised to the loudest frame. */
export function makeEnvelope(samples: Float32Array | readonly number[], sampleRate: number, fps: number): number[] {
  const frameCount = Math.max(1, Math.ceil(samples.length / sampleRate * fps));
  const window = Math.max(1, Math.round(sampleRate / fps));
  const values: number[] = [];
  for (let frame = 0; frame < frameCount; frame += 1) {
    const start = frame * window;
    const end = Math.min(samples.length, start + window);
    let sum = 0;
    for (let i = start; i < end; i += 1) sum += samples[i] * samples[i];
    values.push(Math.sqrt(sum / Math.max(1, end - start)));
  }
  const peak = Math.max(...values, 1e-9);
  return values.map((value) => value / peak);
}

/** Map a normalised envelope value to the 0..3 mouth index. */
export function envelopeToMouth(value: number): number {
  if (value < 0.12) return 0;
  if (value < 0.32) return 1;
  if (value < 0.62) return 2;
  return 3;
}

export function mouthFramesFromEnvelope(envelope: readonly number[], _fps: number): number[] {
  return envelope.map(envelopeToMouth);
}
