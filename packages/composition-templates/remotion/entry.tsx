import React from "react";
import { Composition, registerRoot } from "remotion";
import paperOffice from "../../../config/themes/paper-office.json";
import { KitFixture, type KitFixtureProps } from "../src/kit/KitFixture.js";
import { FIXTURE_TOTAL_FRAMES, FIXTURE_FPS } from "../src/kit/fixture.js";
import type { KitTheme } from "../src/kit/theme.js";

const defaultProps: KitFixtureProps = {
  theme: paperOffice as KitTheme,
  debug: false,
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="KitFixture"
      component={KitFixture}
      durationInFrames={FIXTURE_TOTAL_FRAMES}
      fps={FIXTURE_FPS}
      width={1080}
      height={1920}
      defaultProps={defaultProps}
    />
    <Composition
      id="KitFixtureDebug"
      component={KitFixture}
      durationInFrames={FIXTURE_TOTAL_FRAMES}
      fps={FIXTURE_FPS}
      width={1080}
      height={1920}
      defaultProps={{ ...defaultProps, debug: true }}
    />
  </>
);

registerRoot(RemotionRoot);
