/**
 * Parametric SVG character rig. Every limb is derived from pose angles, so the
 * same component renders any character in the fixture without image assets.
 */

export type Pose = "explain" | "point" | "shrug" | "hold";

export interface CharacterParams {
  pose: Pose;
  /** Rendered height in px; the rig is authored in a 200x400 viewBox. */
  height: number;
  skin: string;
  hair: string;
  shirt: string;
  jacket: string;
  accent: string;
  trousers: string;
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
      kind: "rect";
      x: number;
      y: number;
      width: number;
      height: number;
      rx: number;
      fill: string;
      transform?: string;
    }
  | {
      id: string;
      kind: "path";
      d: string;
      fill: string;
      transform?: string;
    };

const POSES: Record<Pose, { left: [number, number]; right: [number, number] }> = {
  explain: { left: [38, 18], right: [-34, -8] },
  point: { left: [22, 8], right: [-78, -6] },
  shrug: { left: [118, 34], right: [-118, -34] },
  hold: { left: [58, 62], right: [40, 58] },
};

/** Arm geometry: shoulder -> elbow -> hand, rotated around the shoulder. */
function arm(prefix: string, side: "left" | "right", shoulder: [number, number], angles: [number, number]) {
  const dir = side === "left" ? -1 : 1;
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

export function characterParts(params: CharacterParams): RigPart[] {
  const pose = POSES[params.pose];
  const skin = params.skin;
  const sleeves = params.jacket;
  const left = arm("left", "left", [72, 112], pose.left);
  const right = arm("right", "right", [128, 112], pose.right);
  const parts: RigPart[] = [
    // legs and shoes first so the torso overlaps them
    { id: "leg-left", kind: "rect", x: 74, y: 236, width: 22, height: 128, rx: 9, fill: params.trousers },
    { id: "leg-right", kind: "rect", x: 104, y: 236, width: 22, height: 128, rx: 9, fill: params.trousers },
    { id: "shoe-left", kind: "rect", x: 62, y: 356, width: 40, height: 16, rx: 8, fill: params.hair },
    { id: "shoe-right", kind: "rect", x: 98, y: 356, width: 40, height: 16, rx: 8, fill: params.hair },
    // torso
    {
      id: "torso",
      kind: "path",
      d: "M64 108 Q100 92 136 108 L146 246 Q100 258 54 246 Z",
      fill: sleeves,
    },
    {
      id: "shirt",
      kind: "path",
      d: "M92 104 L108 104 L116 246 L84 246 Z",
      fill: params.shirt,
    },
    { id: "tie", kind: "path", d: "M97 108 L103 108 L108 168 L100 190 L92 168 Z", fill: params.accent },
    // head
    { id: "neck", kind: "rect", x: 92, y: 84, width: 16, height: 24, rx: 5, fill: skin },
    { id: "head", kind: "circle", cx: 100, cy: 62, r: 30, fill: skin },
    {
      id: "hair",
      kind: "path",
      d: "M72 56 Q74 26 100 26 Q126 26 128 56 Q120 42 100 44 Q80 46 72 56 Z",
      fill: params.hair,
    },
    // arms as two segments plus a hand
    { id: `${left.prefix}-upper`, kind: "rect", x: left.midUpper[0] - 8, y: left.midUpper[1] - 22, width: 16, height: 44, rx: 8, fill: sleeves, transform: `rotate(${pose.left[0]} ${left.midUpper[0]} ${left.midUpper[1]})` },
    { id: `${left.prefix}-lower`, kind: "rect", x: left.midLower[0] - 7, y: left.midLower[1] - 20, width: 14, height: 40, rx: 7, fill: sleeves, transform: `rotate(${pose.left[0] + pose.left[1]} ${left.midLower[0]} ${left.midLower[1]})` },
    { id: `${left.prefix}-hand`, kind: "circle", cx: left.hand[0], cy: left.hand[1], r: 8, fill: skin },
    { id: `${right.prefix}-upper`, kind: "rect", x: right.midUpper[0] - 8, y: right.midUpper[1] - 22, width: 16, height: 44, rx: 8, fill: sleeves, transform: `rotate(${pose.right[0]} ${right.midUpper[0]} ${right.midUpper[1]})` },
    { id: `${right.prefix}-lower`, kind: "rect", x: right.midLower[0] - 7, y: right.midLower[1] - 20, width: 14, height: 40, rx: 7, fill: sleeves, transform: `rotate(${pose.right[0] + pose.right[1]} ${right.midLower[0]} ${right.midLower[1]})` },
    { id: `${right.prefix}-hand`, kind: "circle", cx: right.hand[0], cy: right.hand[1], r: 8, fill: skin },
  ];
  return parts;
}

/** Deterministic hand positions, used to anchor props to the rig. */
export function characterHands(params: CharacterParams): { left: [number, number]; right: [number, number] } {
  const pose = POSES[params.pose];
  const left = arm("left", "left", [72, 112], pose.left);
  const right = arm("right", "right", [128, 112], pose.right);
  return { left: [left.hand[0], left.hand[1]], right: [right.hand[0], right.hand[1]] };
}
