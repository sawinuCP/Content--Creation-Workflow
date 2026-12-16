import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { EpisodeOverlay, EpisodeSceneView } from "./components.js";
import { sceneAtFrame } from "./episodeTimeline.js";
import { TRANSITION_FRAMES, transitionStyle } from "./motion.js";
import type { EpisodeSpec } from "./episode.js";

export interface EpisodePlayerProps {
  spec?: EpisodeSpec | null;
  debug?: boolean;
}

/** Plays one episode spec; scene lengths come from timing, never a fixed block. */
export const EpisodePlayer: React.FC<EpisodePlayerProps> = ({ spec, debug = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!spec) {
    return <div style={{ position: "absolute", inset: 0, backgroundColor: "black" }} />;
  }
  const { scene, index, localFrame } = sceneAtFrame(spec, frame);
  const duration = TRANSITION_FRAMES[scene.transition] ?? 0;
  if (index > 0 && duration > 0 && localFrame < duration) {
    // Two scenes overlap: the previous one stays on its last frame underneath, the new one animates in on top.
    const previous = spec.scenes[index - 1];
    const style = transitionStyle(scene.transition, localFrame);
    const clip = style.clipRadius === null ? undefined : `circle(${style.clipRadius}px at 540px 900px)`;
    return (
      <div style={{ position: "absolute", inset: 0 }}>
        <EpisodeSceneView
          spec={spec}
          scene={previous}
          localFrame={previous.endFrame - previous.startFrame - 1}
          globalFrame={frame}
          fps={fps}
          withoutOverlay
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: style.opacity,
            transform: `translateX(${style.translateX}px) scale(${style.scale})`,
            clipPath: clip,
          }}
        >
          <EpisodeSceneView spec={spec} scene={scene} localFrame={localFrame} globalFrame={frame} fps={fps} debug={debug} withoutOverlay />
        </div>
        <EpisodeOverlay spec={spec} scene={scene} globalFrame={frame} fps={fps} />
      </div>
    );
  }
  return <EpisodeSceneView spec={spec} scene={scene} localFrame={localFrame} globalFrame={frame} fps={fps} debug={debug} />;
};
