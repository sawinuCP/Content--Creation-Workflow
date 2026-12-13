import React from "react";
import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import type { PreparedScene } from "./contract.js";

const SAFE_TOP = 0.16;
const SAFE_BOTTOM = 0.18;
const SAFE_SIDE = 0.08;
const FADE_SEC = 0.2;

function motionScale(motion: string, frame: number, durationFrames: number): number {
  if (motion === "slow-push-in") {
    return interpolate(frame, [0, durationFrames], [1, 1.08], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  }
  if (motion === "snap-zoom") return 1.12;
  return 1;
}

const SceneLayer: React.FC<{
  scene: PreparedScene;
  index: number;
  scenes: PreparedScene[];
  fps: number;
}> = ({ scene, index, scenes, fps }) => {
  const frame = useCurrentFrame();
  const durationFrames = Math.max(1, Math.round(((scene.endMs - scene.startMs) / 1000) * fps));
  const fadeIn = index > 0 && scenes[index - 1].transitionOut === "dissolve";
  const fadeOut = scene.transitionOut === "dissolve";
  const fadeFrames = Math.max(1, Math.min(Math.round(FADE_SEC * fps), Math.floor(durationFrames / 2)));
  const opacity = interpolate(
    frame,
    [0, fadeFrames, Math.max(fadeFrames + 1, durationFrames - fadeFrames), durationFrames],
    [fadeIn ? 0 : 1, 1, 1, fadeOut ? 0 : 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const scale = motionScale(scene.motion, frame, durationFrames);
  const source = staticFile(scene.staticAsset);
  const isVideo = /\.(mp4|mov|webm|mkv)$/i.test(scene.asset);

  return (
    <AbsoluteFill style={{ opacity, backgroundColor: "black" }}>
      <AbsoluteFill style={{ transform: `scale(${scale})`, overflow: "hidden" }}>
        {isVideo ? (
          <OffthreadVideo
            src={source}
            muted
            style={{ width: "100%", height: "100%", objectFit: scene.fit }}
          />
        ) : (
          <Img
            src={source}
            style={{ width: "100%", height: "100%", objectFit: scene.fit }}
          />
        )}
      </AbsoluteFill>
      {scene.overlayText ? (
        <AbsoluteFill
          style={{
            justifyContent: "flex-start",
            alignItems: "center",
            paddingTop: `${SAFE_TOP * 100}%`,
            paddingBottom: `${SAFE_BOTTOM * 100}%`,
            paddingLeft: `${SAFE_SIDE * 100}%`,
            paddingRight: `${SAFE_SIDE * 100}%`,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              color: "white",
              fontFamily: '"Liberation Sans", "Inter", Arial, sans-serif',
              fontWeight: 800,
              fontSize: 72,
              lineHeight: 1.08,
              textAlign: "center",
              textShadow: "0 4px 18px rgba(0,0,0,0.75)",
              WebkitTextStroke: "2px rgba(0,0,0,0.35)",
              display: "-webkit-box",
              WebkitLineClamp: 3,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
            }}
          >
            {scene.overlayText}
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

export type ShortProps = {
  scenes: PreparedScene[];
  fps: number;
  durationMs: number;
  width: number;
  height: number;
};

export const Short: React.FC<ShortProps> = ({ scenes, fps }) => {
  return (
    <AbsoluteFill style={{ backgroundColor: "black" }}>
      {scenes.map((scene, index) => {
        const from = Math.max(0, Math.round((scene.startMs / 1000) * fps));
        const durationInFrames = Math.max(
          1,
          Math.round(((scene.endMs - scene.startMs) / 1000) * fps),
        );
        return (
          <Sequence key={scene.id} from={from} durationInFrames={durationInFrames}>
            <SceneLayer scene={scene} index={index} scenes={scenes} fps={fps} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
