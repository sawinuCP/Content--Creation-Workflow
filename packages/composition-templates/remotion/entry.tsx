import React from "react";
import { Composition, registerRoot } from "remotion";
import paperOffice from "../../../config/themes/paper-office.json";
import scriptJson from "../../../tests/fixtures/episode-d/script.json";
import storyboardJson from "../../../tests/fixtures/episode-d/storyboard.json";
import timingJson from "../../../tests/fixtures/episode-d/timing.json";
import { CharacterSheet } from "../src/kit/components.js";
import { buildEpisodeSpec, type EpisodeScript, type EpisodeStoryboard, type TimingData } from "../src/kit/episode.js";
import { EpisodePlayer } from "../src/kit/EpisodePlayer.js";
import type { KitTheme } from "../src/kit/theme.js";

const theme = paperOffice as KitTheme;
const spec = buildEpisodeSpec(
  scriptJson as EpisodeScript,
  storyboardJson as EpisodeStoryboard,
  timingJson as TimingData,
  theme,
);

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Episode"
      component={EpisodePlayer}
      durationInFrames={spec.durationFrames}
      fps={spec.fps}
      width={spec.width}
      height={spec.height}
      defaultProps={{ spec }}
    />
    <Composition
      id="EpisodeDebug"
      component={EpisodePlayer}
      durationInFrames={spec.durationFrames}
      fps={spec.fps}
      width={spec.width}
      height={spec.height}
      defaultProps={{ spec, debug: true }}
    />
    <Composition
      id="CharacterSheet"
      component={CharacterSheet}
      durationInFrames={1}
      fps={30}
      width={1080}
      height={1920}
      defaultProps={{ theme }}
    />
  </>
);

registerRoot(RemotionRoot);
