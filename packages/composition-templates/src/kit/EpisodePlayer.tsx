import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { EpisodeOverlay, EpisodeSceneView } from "./components.js";
import { sceneAtFrame } from "./episodeTimeline.js";
import {
  SILHOUETTE_BOTTOM,
  SILHOUETTE_TOP,
  TRANSITION_FRAMES,
  silhouetteWipe,
  transitionStyle,
  characterSilhouetteClip,
} from "./motion.js";
import { color } from "./theme.js";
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

  // Silhouette wipe: a hard paper edge plus a trailing ink bar sweeps left-to-right,
  // revealing the new scene. It is kept above the caption band so captions stay legible.
  // Additionally, if the scene has a Character, a rounded-rectangle mask in the
  // character's shape is applied (using @remotion/shapes), fading in over the
  // transition duration.
  if (index > 0 && scene.transition === "silhouette" && localFrame < TRANSITION_FRAMES.silhouette) {
    const previous = spec.scenes[index - 1];
    const wipe = silhouetteWipe(localFrame);
    const clipRight = Math.max(0, Math.round((1 - wipe.reveal) * 100));
    const bandHeight = SILHOUETTE_BOTTOM - SILHOUETTE_TOP;
    // Find the Character component in the current scene, if any.
    const character = scene.components.find((c) => c.type === "Character");
    const charClip = characterSilhouetteClip(character?.box);
    const charClipStyle = charClip
      ? { clipPath: `path(${charClip})` }
      : { clipPath: undefined };
    return (
      <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
        <EpisodeSceneView
          spec={spec}
          scene={previous}
          localFrame={previous.endFrame - previous.startFrame - 1}
          globalFrame={frame}
          fps={fps}
          withoutOverlay
        />
        <div style={{ position: "absolute", inset: 0, clipPath: `inset(0 ${clipRight}% 0 0)` }}>
          <EpisodeSceneView spec={spec} scene={scene} localFrame={localFrame} globalFrame={frame} fps={fps} debug={debug} withoutOverlay />
        </div>
        <div
          style={{
            position: "absolute",
            left: wipe.edgePx,
            top: SILHOUETTE_TOP,
            width: 8,
            height: bandHeight,
            backgroundColor: color(spec.theme, "paper"),
          }}
        />
        <div
          style={{
            position: "absolute",
            left: wipe.edgePx + 8,
            top: SILHOUETTE_TOP,
            width: wipe.bandWidth,
            height: bandHeight,
            backgroundColor: color(spec.theme, "ink"),
          }}
        />
        <div
          style={{
            position: "absolute",
            left: wipe.edgePx + 8 + Math.round(wipe.bandWidth / 3),
            top: SILHOUETTE_TOP,
            width: 10,
            height: bandHeight,
            backgroundColor: color(spec.theme, "paper"),
          }}
        />
        <EpisodeOverlay spec={spec} scene={scene} globalFrame={frame} fps={fps} />
      </div>
    );
  }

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
