import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { EpisodeSceneView } from "./components.js";
import { sceneAtFrame } from "./episodeTimeline.js";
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
  const { scene, localFrame } = sceneAtFrame(spec, frame);
  return <EpisodeSceneView spec={spec} scene={scene} localFrame={localFrame} globalFrame={frame} fps={fps} debug={debug} />;
};
