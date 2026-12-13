import React from "react";
import { useCurrentFrame, useVideoConfig } from "remotion";
import { SceneView } from "./components.js";
import { FIXTURE_SCENES, SCENE_FRAMES, type FixtureScene } from "./fixture.js";
import type { KitTheme } from "./theme.js";

export interface KitFixtureProps {
  theme: KitTheme;
  debug?: boolean;
  scenes?: FixtureScene[];
}

/** One timeline; each 120-frame block is one scene from the 7-scene fixture. */
export const KitFixture: React.FC<KitFixtureProps> = ({ theme, debug = false, scenes = FIXTURE_SCENES }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (scenes.length === 0) throw new Error("KitFixture needs at least one scene");
  const index = Math.min(scenes.length - 1, Math.floor(frame / SCENE_FRAMES));
  const local = frame - index * SCENE_FRAMES;
  return <SceneView scene={scenes[index]} frame={local} fps={fps} theme={theme} debug={debug} />;
};
