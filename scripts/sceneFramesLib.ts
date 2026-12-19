import type { EpisodeSpec, ResolvedScene } from "../packages/composition-templates/src/kit/episode.js";

/** First (after the entrance), middle and last settled frames of a scene: what a reviewer must actually look at. */
export const FRAME_POSITIONS = [
  { name: "start", fraction: 0.12 },
  { name: "mid", fraction: 0.5 },
  { name: "end", fraction: 0.88 },
] as const;

export function sceneFrameNumbers(scene: Pick<ResolvedScene, "startFrame" | "endFrame">, lastFrame: number): number[] {
  const length = Math.max(1, scene.endFrame - scene.startFrame);
  return FRAME_POSITIONS.map((p) => Math.min(lastFrame, Math.max(0, Math.round(scene.startFrame + length * p.fraction))));
}

export function frameFileName(sceneIndex: number, sceneId: string, position: string): string {
  return `${String(sceneIndex + 1).padStart(2, "0")}-${sceneId.replace(/[^A-Za-z0-9_-]/g, "_")}-${position}.png`;
}

const CHECKS = [
  "The focal subject is obvious within one second and matches the spoken words.",
  "All text is readable at phone size and nothing is cut off at an edge.",
  "Nothing important sits behind the caption band or under a face/character.",
  "No large empty area; no leftover header or footer text that adds nothing.",
  "The settled frame holds long enough to read; the first frame is not a blank entrance.",
];

/** A report the agent fills in after looking at each image. It lists facts from the spec so the agent compares picture and plan. */
export function sceneFramesReport(spec: EpisodeSpec, video: string): string {
  const lines: string[] = [
    `# Scene frame review — ${spec.episodeId}`,
    "",
    `Video: \`${video}\` (${spec.durationSec.toFixed(1)} s, ${spec.width}x${spec.height}, ${spec.fps} fps). Theme: ${spec.theme.id ?? "unknown"}.`,
    "",
    "Open every image listed below (the agent must look at the pixels, not only the JSON), then fill in **Observed** and **Verdict** for each scene. Check the five points under each heading. A scene is only PASS when its three frames satisfy all five.",
    "",
    "Checklist per scene:",
    ...CHECKS.map((c) => `- ${c}`),
    "",
  ];
  spec.scenes.forEach((scene, index) => {
    const frames = sceneFrameNumbers(scene, spec.durationFrames - 1);
    lines.push(
      `## ${index + 1}. ${scene.id} (${scene.startSec.toFixed(1)}–${scene.endSec.toFixed(1)} s, ${scene.layout})`,
      "",
      `Spoken: "${scene.words.map((w) => w.word).join(" ")}"`,
      `Planned: ${scene.components.map((c) => `${c.type}@${c.slot}`).join(", ") || "none"}${scene.media ? `; media ${scene.media.kind}` : ""}; setting ${scene.setting}; transition ${scene.transition}.`,
      ...(scene.shotPurpose ? [`Purpose: ${scene.shotPurpose}`] : []),
      "",
      ...FRAME_POSITIONS.map((p, i) => `- ${p.name} (frame ${frames[i]}, ${(frames[i]! / spec.fps).toFixed(2)} s): \`${frameFileName(index, scene.id, p.name)}\``),
      "",
      "Observed: _todo_",
      "Verdict: _PASS / FIX (what to change)_",
      "",
    );
  });
  return lines.join("\n");
}
