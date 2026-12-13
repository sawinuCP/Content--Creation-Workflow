import React from "react";
import { Composition, registerRoot } from "remotion";
import { Short, type ShortProps } from "./Short.js";

const defaultProps: ShortProps = {
  scenes: [],
  fps: 30,
  durationMs: 60_000,
  width: 1080,
  height: 1920,
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="Short"
      component={Short}
      durationInFrames={1800}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={defaultProps}
      calculateMetadata={({ props }) => ({
        durationInFrames: Math.max(1, Math.round((props.durationMs / 1000) * props.fps)),
        fps: props.fps,
        width: props.width,
        height: props.height,
      })}
    />
  );
};

registerRoot(RemotionRoot);
