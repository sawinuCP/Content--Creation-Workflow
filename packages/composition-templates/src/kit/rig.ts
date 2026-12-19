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

/** Original illustrated people inspired by the requested human character-sheet format. */
export const CHARACTER_PROFILES = ["teacher-man", "office-man", "clerk-woman", "phone-woman"] as const;
export type CharacterProfile = typeof CHARACTER_PROFILES[number];

export interface CharacterParams {
  profile?: CharacterProfile;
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
      return { id: "mouth", kind: "ellipse", cx: 100, cy: 80, rx: 4, ry: 2, fill: ink };
    case "wide":
      return { id: "mouth", kind: "path", d: "M92 78 Q100 88 108 78 Q100 82 92 78 Z", fill: ink };
    case "o":
      return { id: "mouth", kind: "ellipse", cx: 100, cy: 80, rx: 4, ry: 5, fill: ink };
    default:
      return { id: "mouth", kind: "path", d: "M93 79 Q100 84 107 79", fill: "none", stroke: ink, strokeWidth: 1.8 };
  }
}

function wardrobe(params: CharacterParams) {
  switch (params.profile) {
    case "teacher-man": return { skin: "#bc8664", hair: "#3b322f", outer: "#34454d", inner: "#6e9bb2", trousers: "#a8987d", shoes: "#30312f", detail: "#d4e5e8", longHair: false, glasses: true, tie: false };
    case "office-man": return { skin: "#bd8063", hair: "#3c2c27", outer: "#e3e9db", inner: "#f7f5ed", trousers: "#353337", shoes: "#332e2e", detail: "#627447", longHair: false, glasses: true, tie: true };
    case "clerk-woman": return { skin: "#e7b48f", hair: "#ae794f", outer: "#b8c1c4", inner: "#3979a6", trousers: "#c5cac6", shoes: "#343b3d", detail: "#3979a6", longHair: true, glasses: false, tie: false };
    case "phone-woman": return { skin: "#b9795f", hair: "#342a2d", outer: "#759b78", inner: "#f1eee1", trousers: "#ae8766", shoes: "#d5b78f", detail: "#5b7e5e", longHair: true, glasses: true, tie: false };
    default: return { skin: params.skin, hair: params.hair, outer: params.jacket, inner: params.shirt, trousers: params.trousers, shoes: params.hair, detail: params.accent, longHair: (params.hairStyle ?? 0) >= 6, glasses: params.glasses ?? false, tie: true };
  }
}

function sleeve(id: string, start: readonly [number, number], end: readonly [number, number], startWidth: number, endWidth: number, fill: string): RigPart {
  const dx = end[0] - start[0]; const dy = end[1] - start[1]; const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len; const ny = dx / len;
  const p = (at: readonly [number, number], width: number, sign: number) => `${(at[0] + nx * width * sign).toFixed(2)} ${(at[1] + ny * width * sign).toFixed(2)}`;
  return { id, kind: "path", d: `M${p(start, startWidth, 1)} L${p(end, endWidth, 1)} Q${end[0]} ${end[1] + 3} ${p(end, endWidth, -1)} L${p(start, startWidth, -1)} Z`, fill };
}

function profileHair(profile: CharacterProfile | undefined, fallback: number): string {
  if (profile === "teacher-man") return "M70 56 Q69 26 96 25 Q123 22 131 49 Q116 34 104 39 Q85 34 74 57 Z";
  if (profile === "office-man") return "M70 58 Q70 24 100 24 Q130 24 130 57 Q118 35 105 39 Q87 35 72 58 Z";
  if (profile === "clerk-woman") return "M67 61 Q63 25 98 23 Q128 22 135 57 L127 62 Q120 42 107 39 Q90 49 73 57 Z";
  if (profile === "phone-woman") return "M69 61 Q62 31 90 24 Q119 18 131 42 L130 83 Q122 76 121 56 Q108 42 94 45 Q84 55 70 62 Z";
  return hairPath(fallback);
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
  const style = wardrobe(params);
  const skin = style.skin;
  const sleeves = style.outer;
  const ink = style.detail;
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
  const eyeRy = Math.max(0.35, 2.15 * (1 - blink));
  const hairStyle = params.hairStyle ?? 0;
  const parts: RigPart[] = [
    // legs and shoes first so the torso overlaps them
    { id: "leg-left", kind: "path", d: "M69 234 L98 234 L95 348 Q93 356 82 356 L75 350 Z", fill: style.trousers, transform: seated ? "rotate(68 84 238)" : params.legSwingDeg ? `rotate(${params.legSwingDeg} 84 238)` : undefined },
    { id: "leg-right", kind: "path", d: "M101 234 L131 234 L124 350 Q116 358 106 351 L104 298 Z", fill: style.trousers, transform: seated ? "rotate(-68 116 238)" : params.legSwingDeg ? `rotate(${-params.legSwingDeg} 116 238)` : undefined },
    { id: "shoe-left", kind: "path", d: `M75 ${seated ? 316 : 347} Q84 ${seated ? 313 : 350} 96 ${seated ? 316 : 351} L102 ${seated ? 330 : 364} Q88 ${seated ? 337 : 371} 61 ${seated ? 331 : 365} Q61 ${seated ? 324 : 357} 75 ${seated ? 316 : 347} Z`, fill: style.shoes },
    { id: "shoe-right", kind: "path", d: `M105 ${seated ? 316 : 349} Q118 ${seated ? 314 : 351} 126 ${seated ? 316 : 347} Q140 ${seated ? 324 : 357} 139 ${seated ? 331 : 365} Q112 ${seated ? 337 : 371} 99 ${seated ? 330 : 364} Z`, fill: style.shoes },
    ...(style.longHair ? [{ id: "hair-back", kind: "path" as const, d: params.profile === "clerk-woman" ? "M66 49 Q67 20 102 22 Q136 24 139 53 L141 122 Q134 131 125 119 L120 86 L75 88 L76 119 Q65 130 60 116 Z" : "M67 52 Q67 21 102 23 Q134 25 136 55 L139 139 Q131 148 120 139 L121 86 L77 89 L80 137 Q70 147 60 137 Z", fill: style.hair }] : []),
    // torso (breathing expands it by 2 px)
    {
      id: "torso",
      kind: "path",
      d: `M66 109 Q77 ${102 - breath} 92 103 L108 103 Q123 ${102 - breath} 134 109 Q144 129 141 159 L132 246 Q100 255 68 246 L59 159 Q56 129 66 109 Z`,
      fill: sleeves,
    },
    {
      id: "shirt",
      kind: "path",
      d: "M89 103 Q100 110 111 103 L117 240 Q100 244 83 240 Z",
      fill: style.inner,
    },
    { id: "collar-left", kind: "path", d: "M89 104 L99 115 L90 129 L80 108 Z", fill: style.inner },
    { id: "collar-right", kind: "path", d: "M111 104 L101 115 L110 129 L120 108 Z", fill: style.inner },
    ...(style.tie ? [{ id: "tie", kind: "path" as const, d: "M97 115 L103 115 L106 121 L102 126 L105 161 L100 170 L95 161 L98 126 L94 121 Z", fill: ink }] : []),
    ...(params.profile === "teacher-man" ? [{ id: "lapel-left", kind: "path" as const, d: "M79 106 L91 117 L82 146 L91 183 L67 145 Z", fill: "#293b43" }, { id: "lapel-right", kind: "path" as const, d: "M121 106 L109 117 L118 146 L109 183 L133 145 Z", fill: "#293b43" }] : []),
    // head group: neck, face, hair, features
    { id: "neck", kind: "path", d: "M92 85 L108 85 L109 107 Q100 112 91 107 Z", fill: skin },
    { id: "ear-left", kind: "ellipse", cx: 72, cy: 69 + bob, rx: 4.5, ry: 8, fill: skin },
    { id: "ear-right", kind: "ellipse", cx: 128, cy: 69 + bob, rx: 4.5, ry: 8, fill: skin },
    { id: "head", kind: "path", d: "M100 30 C82 30 72 42 73 62 C74 84 86 98 100 99 C114 98 126 84 127 62 C128 42 118 30 100 30 Z", fill: skin, transform: `translate(0 ${bob})` },
    { id: "hair", kind: "path", d: profileHair(params.profile, hairStyle), fill: style.hair, transform: `translate(0 ${bob})` },
    { id: "eye-left", kind: "ellipse", cx: 89, cy: 62 + bob, rx: 2.35, ry: eyeRy, fill: style.hair },
    { id: "eye-right", kind: "ellipse", cx: 111, cy: 62 + bob, rx: 2.35, ry: eyeRy, fill: style.hair },
    { id: "pupil-left", kind: "circle", cx: 89 + lookX, cy: 62 + bob + lookY, r: Math.max(0.3, 1.1 * (1 - blink)), fill: style.hair },
    { id: "pupil-right", kind: "circle", cx: 111 + lookX, cy: 62 + bob + lookY, r: Math.max(0.3, 1.1 * (1 - blink)), fill: style.hair },
    { id: "brow-left", kind: "path", d: browPath("left", params.brow ?? "neutral"), fill: "none", stroke: style.hair, strokeWidth: 2, transform: `translate(0 ${bob + 10})` },
    { id: "brow-right", kind: "path", d: browPath("right", params.brow ?? "neutral"), fill: "none", stroke: style.hair, strokeWidth: 2, transform: `translate(0 ${bob + 10})` },
    { id: "nose", kind: "path", d: "M100 63 Q97 70 99 74 L102 74", fill: "none", stroke: faceInk, strokeWidth: 1.3 },
    mouthPart(params.mouth ?? "closed", faceInk),
    // arms as two segments plus a hand
    sleeve(`${left.prefix}-upper`, [72, 112], left.elbow, 10, 8, sleeves),
    sleeve(`${left.prefix}-lower`, left.elbow, left.hand, 8, 5.5, sleeves),
    { id: `${left.prefix}-hand`, kind: "ellipse", cx: left.hand[0], cy: left.hand[1], rx: 6, ry: 9, fill: skin },
    sleeve(`${right.prefix}-upper`, [128, 112], right.elbow, 10, 8, sleeves),
    sleeve(`${right.prefix}-lower`, right.elbow, right.hand, 8, 5.5, sleeves),
    { id: `${right.prefix}-hand`, kind: "ellipse", cx: right.hand[0], cy: right.hand[1], rx: 6, ry: 9, fill: skin },
  ];
  if (style.glasses) {
    parts.push(
      { id: "glasses-left", kind: "rect", x: 80, y: 57 + bob, width: 17, height: 11, rx: 4, fill: "none", stroke: style.hair, strokeWidth: 1.5 },
      { id: "glasses-right", kind: "rect", x: 103, y: 57 + bob, width: 17, height: 11, rx: 4, fill: "none", stroke: style.hair, strokeWidth: 1.5 },
      { id: "glasses-bridge", kind: "rect", x: 96, y: 61 + bob, width: 8, height: 1.5, rx: 0.75, fill: style.hair },
    );
  }
  if (params.profile === "phone-woman") parts.push({ id: "phone", kind: "rect", x: right.hand[0] - 5, y: right.hand[1] - 12, width: 10, height: 18, rx: 2, fill: "#30393d", stroke: "#d8e1df", strokeWidth: 1 });
  if (pose.headTilt) {
    for (const part of parts) {
      if (["head", "hair", "ear-left", "ear-right", "eye-left", "eye-right", "pupil-left", "pupil-right", "brow-left", "brow-right", "nose", "mouth", "glasses-left", "glasses-right", "glasses-bridge"].includes(part.id)) {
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
