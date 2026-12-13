import React from "react";
import { Composition, registerRoot } from "remotion";
import { EpisodePlayer } from "./kit/EpisodePlayer.js";
import type { EpisodeSpec } from "./kit/episode.js";

export type EpisodeRootProps = { spec: EpisodeSpec | null };

const defaultProps: EpisodeRootProps = { spec: null };

export const RemotionRoot: React.FC = () => (
  <Composition
    id="Episode"
    component={EpisodePlayer}
    durationInFrames={1}
    fps={30}
    width={1080}
    height={1920}
    defaultProps={defaultProps}
    calculateMetadata={({ props }) => {
      const typed = props as EpisodeRootProps;
      return {
        durationInFrames: Math.max(1, typed.spec?.durationFrames ?? 1),
        fps: typed.spec?.fps ?? 30,
        width: typed.spec?.width ?? 1080,
        height: typed.spec?.height ?? 1920,
      };
    }}
  />
);

registerRoot(RemotionRoot);
