import { seededRandom } from "./motion";

/** Idle weight shift: torso rotates ±1.5° with a 4.5 s sine; whole figure translates ±3 px.
 *  Both must be 0 when pose is a one-shot pose in its first 6 frames. */
export function idleWeight(pose: string, fromPose: string | undefined, poseProgress: number | undefined, frame: number, fps: number): { torsoRotation: number; figureTranslateX: number } {
  // If pose is "one-shot" and we're in the first 6 frames, no idle motion
  if (pose !== undefined && fromPose === undefined && poseProgress === undefined) {
    const frameLimit = Math.min(frame, 6);
    if (frame <= frameLimit) {
      return { torsoRotation: 0, figureTranslateX: 0 };
    }
  }

  // 4.5 s sine cycle for torso rotation (±1.5° in radians)
  const cycleSeconds = 4.5;
  const sineVal = Math.sin((frame / fps) * (2 * Math.PI) / cycleSeconds);
  const torsoRotation = sineVal * 1.5; // ±1.5° in degrees

  // Figure translates ±3 px horizontally with the same sine wave
  const figureTranslateX = sineVal * 3; // ±3 px

  return { torsoRotation, figureTranslateX };
}

/** Walk-in: slide figure from outside the box edge to its place.
 *  enter?: "left"|"right" — during first 18 frames slide with ease-out,
 *  legs alternate ±12° each 6 frames; after that legs are still.
 *  Never cross safe rect: clamp x to 60–950 at all times. */
export function walkIn(
  enter: "left" | "right" | undefined,
  frame: number,
  fps: number,
  canvasWidth: number = 1080,
  canvasHeight: number = 1920
): { xTranslation: number; leftLegRotate: number; rightLegRotate: number } {
  // Safe rect x range
  const safeLeft = 60;
  const safeRight = 950;

  let xTranslation = 0;
  let leftLegRotate = 0;
  let rightLegRotate = 0;

  if (enter !== undefined && frame < 18) {
    // Ease-out progress: t goes 0->1 over first 18 frames
    const t = Math.pow(1 - (frame - 1) / 17, 3); // ease-out cubic
    // Determine start position based on enter direction
    const startX = enter === "left" ? -200 : canvasWidth + 200;
    const endX = canvasWidth / 2; // end at centre
    xTranslation = startX + (endX - startX) * t;

    // Legs alternate ±12° every 6 frames
    const legCycle = Math.floor(frame / 6); // 0, 1, 2 for frames 0-5, 6-11, 12-17
    const legSign = legCycle % 2 === 0 ? 1 : -1;
    const baseRotate = 12;
    leftLegRotate = baseRotate * legSign;
    rightLegRotate = -baseRotate * legSign; // opposite direction
  } else {
    // After frame 18, legs are still
    leftLegRotate = 0;
    rightLegRotate = 0;
  }

  // Clamp x translation to never cross safe rect
  const minX = safeLeft - canvasWidth / 2; // buffer from centre
  const maxX = safeRight - canvasWidth / 2;
  xTranslation = Math.max(minX, Math.min(maxX, xTranslation));

  return { xTranslation, leftLegRotate, rightLegRotate };
}