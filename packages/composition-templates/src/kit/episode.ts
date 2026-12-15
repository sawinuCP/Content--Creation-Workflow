/**
 * Episode-D data model. Scene boundaries come from sentence boundaries in
 * timing-episode-d.json; the 120-frame constant is gone. This module is
 * browser-safe: the fixture loader lives in episodeLoad.ts.
 */

import {
  CAPTION_BAND,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  episodeSlotBoxes,
  type EpisodeBox,
  type EpisodeLayoutId,
} from "./episodeLayout.js";
import type { KitTheme } from "./theme.js";

export const EPISODE_COMPONENT_NAMES = [
  "BigNumber",
  "ChartBar",
  "SourceCard",
  "PercentFill",
  "Phone",
  "PunchlineCard",
  "Laptop",
  "CoffeeMug",
  "StatCompare",
  "Callout",
  "CtaQuestion",
  "Character",
  "QuestionCard",
  "ArtifactPop",
  "ChartLine",
  "CommentCard",
  "TranslatorSplit",
  "Sting",
  "StickyNote",
  "Checklist",
  "Meter",
  "Stamp",
] as const;
export type EpisodeComponentName = (typeof EPISODE_COMPONENT_NAMES)[number];

export const EPISODE_FPS = 30;
export const FIXTURE_WATERMARK = "FIXTURE: DO NOT PUBLISH";
export const SAFE_TOP = 290;
export const SAFE_BOTTOM = 1500;
export const SAFE_HEIGHT = SAFE_BOTTOM - SAFE_TOP;

export interface ScriptBeat {
  id: string;
  kind: "hook" | "context" | "percent" | "punchline" | "stat" | "callout" | "cta";
  sentenceIndexes: number[];
  spokenText: string;
  onScreenText: string;
}

export interface EpisodeScript {
  fixture: true;
  watermark: string;
  episodeId: string;
  title: string;
  fps: number;
  beats: ScriptBeat[];
}

export interface SoundCue {
  cue: "pop" | "whoosh" | "ping" | "record-scratch" | "paper";
  wordIndex: number;
}

export interface EpisodeComponentDef {
  type: EpisodeComponentName;
  slot: string;
  props: Record<string, unknown>;
}

export interface EpisodeSceneDef {
  id: string;
  layout: EpisodeLayoutId;
  beatId: string;
  components: EpisodeComponentDef[];
  soundCues: SoundCue[];
}

/** One recurring on-screen person. Indexes pick colours from the theme's character palette. */
export interface CastAppearance {
  appearanceId: string;
  seed: number;
  skin: number;
  hair: number;
  hairStyle: number;
  jacket: number;
  glasses: boolean;
}

export type EpisodeCast = Record<string, CastAppearance>;

export interface EpisodeStoryboard {
  fixture: true;
  schemaVersion: "1.0";
  themePreference: string;
  /** Exactly two recurring people; every Character must name one by appearanceId. */
  cast?: EpisodeCast;
  scenes: EpisodeSceneDef[];
}

export interface TimingSentence {
  index: number;
  text: string;
  startSec: number;
  endSec: number;
  seconds: number;
}

export interface TimingWord {
  word: string;
  startSec: number;
  endSec: number;
  sentenceIndex: number;
}

export interface TimingData {
  durationSec: number;
  sentences: TimingSentence[];
  words: TimingWord[];
  accuracyBasis?: string;
}

export interface ResolvedComponent extends EpisodeComponentDef {
  box: EpisodeBox;
}

export interface ResolvedCue extends SoundCue {
  timeSec: number;
  word: string;
}

export interface ResolvedScene {
  id: string;
  layout: EpisodeLayoutId;
  beatId: string;
  kind: ScriptBeat["kind"];
  startSec: number;
  endSec: number;
  startFrame: number;
  endFrame: number;
  caption: string;
  components: ResolvedComponent[];
  soundCues: ResolvedCue[];
  words: TimingWord[];
}

export interface EpisodeSpec {
  fixture: true;
  watermark: string;
  episodeId: string;
  title: string;
  fps: number;
  width: number;
  height: number;
  durationSec: number;
  durationFrames: number;
  captionBand: typeof CAPTION_BAND;
  theme: KitTheme;
  scenes: ResolvedScene[];
  cast: EpisodeCast;
  words: TimingWord[];
  /** Quantised mouth shape index per video frame (0..3). */
  mouthFrames?: number[];
}

/** A closed catalog: each layout must contain exactly these component types. */
export const REQUIRED_COMPONENTS: Record<EpisodeLayoutId, EpisodeComponentName[]> = {
  "hook-number": ["BigNumber", "Character"],
  "context-chart": ["ChartBar", "SourceCard", "Character"],
  "percent-phone": ["PercentFill", "Phone", "Character"],
  "punchline-laptop": ["PunchlineCard", "Laptop", "CoffeeMug", "Character"],
  "stat-compare": ["StatCompare", "SourceCard", "Character"],
  callout: ["Callout", "Character"],
  "cta-question": ["CtaQuestion", "Character"],
};

export const CUE_NAMES: SoundCue["cue"][] = ["pop", "whoosh", "ping", "record-scratch", "paper"];

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export function validateScript(script: EpisodeScript): void {
  assert(script.fixture === true, "script must set fixture=true");
  assert(script.watermark === FIXTURE_WATERMARK, `script watermark must be ${FIXTURE_WATERMARK}`);
  assert(script.fps === EPISODE_FPS, `script fps must be ${EPISODE_FPS}`);
  assert(script.beats.length === 7, `script needs 7 beats, got ${script.beats.length}`);
  const ids = new Set<string>();
  for (const beat of script.beats) {
    assert(!ids.has(beat.id), `duplicate beat id ${beat.id}`);
    ids.add(beat.id);
    assert(beat.sentenceIndexes.length > 0, `beat ${beat.id} has no sentences`);
    assert(beat.spokenText.trim().length > 0, `beat ${beat.id} has no spoken text`);
    assert(beat.onScreenText.trim().length > 0, `beat ${beat.id} has no on-screen text`);
  }
}

export function validateStoryboard(storyboard: EpisodeStoryboard): void {
  assert(storyboard.fixture === true, "storyboard must set fixture=true");
  assert(storyboard.schemaVersion === "1.0", "storyboard schemaVersion must be 1.0");
  assert(storyboard.scenes.length === 7, `storyboard needs 7 scenes, got ${storyboard.scenes.length}`);
  const cast = storyboard.cast ?? {};
  const castList = Object.values(cast);
  assert(castList.length === 2, `storyboard cast must have exactly 2 people, got ${castList.length}`);
  const castIds = new Set(castList.map((member) => member.appearanceId));
  assert(castIds.size === 2, "cast appearanceIds must be unique");
  assert(
    castList[0].skin !== castList[1].skin && castList[0].hair !== castList[1].hair,
    "the two cast members must differ in skin and hair so viewers can tell them apart",
  );
  const seen = new Set<string>();
  for (const scene of storyboard.scenes) {
    for (const component of scene.components) {
      if (component.type !== "Character") continue;
      const id = component.props.appearanceId;
      assert(typeof id === "string" && castIds.has(id), `scene ${scene.id} Character needs appearanceId from the cast, got ${String(id)}`);
      const interact = component.props.interact as { prop?: string } | undefined;
      if (interact) {
        assert(
          scene.components.some((c) => c.type === interact.prop),
          `scene ${scene.id} Character interacts with ${String(interact.prop)} but the scene has no such component`,
        );
      }
    }
    assert(!seen.has(scene.id), `duplicate scene id ${scene.id}`);
    seen.add(scene.id);
    const required = REQUIRED_COMPONENTS[scene.layout];
    assert(required, `scene ${scene.id} uses unknown layout ${scene.layout}`);
    const slots = new Set<string>();
    const types = new Set<EpisodeComponentName>();
    for (const component of scene.components) {
      assert(
        (EPISODE_COMPONENT_NAMES as readonly string[]).includes(component.type),
        `scene ${scene.id} uses unknown component ${component.type}`,
      );
      assert(!slots.has(component.slot), `scene ${scene.id} reuses slot ${component.slot}`);
      slots.add(component.slot);
      types.add(component.type);
    }
    for (const type of required) {
      assert(types.has(type), `scene ${scene.id} (${scene.layout}) is missing ${type}`);
    }
    for (const cue of scene.soundCues) {
      assert(CUE_NAMES.includes(cue.cue), `scene ${scene.id} has unknown cue ${cue.cue}`);
      assert(Number.isInteger(cue.wordIndex) && cue.wordIndex >= 0, `scene ${scene.id} has an invalid wordIndex`);
    }
  }
}

export function buildEpisodeSpec(
  script: EpisodeScript,
  storyboard: EpisodeStoryboard,
  timing: TimingData,
  theme: KitTheme,
  options: { mouthFrames?: number[] } = {},
): EpisodeSpec {
  validateScript(script);
  validateStoryboard(storyboard);
  assert(timing.sentences.length > 0, "timing has no sentences");
  assert(timing.words.length > 0, "timing has no words");
  const fps = script.fps;
  const totalFrames = Math.round(timing.durationSec * fps);

  const beatById = new Map(script.beats.map((beat) => [beat.id, beat]));
  const usedSentences = new Set<number>();
  const scenes: ResolvedScene[] = [];

  for (const [sceneIndex, scene] of storyboard.scenes.entries()) {
    const beat = beatById.get(scene.beatId);
    assert(beat, `scene ${scene.id} references unknown beat ${scene.beatId}`);
    const firstSentence = beat.sentenceIndexes[0];
    const lastSentence = beat.sentenceIndexes[beat.sentenceIndexes.length - 1];
    assert(firstSentence === usedSentences.size, `scene ${scene.id} must start at the next uncovered sentence`);
    for (const index of beat.sentenceIndexes) {
      assert(!usedSentences.has(index), `sentence ${index} is used twice`);
      usedSentences.add(index);
    }
    const startSec = timing.sentences[firstSentence].startSec;
    const endSec = timing.sentences[lastSentence].endSec;
    assert(endSec > startSec, `scene ${scene.id} has a non-positive duration`);

    const boxes = new Map(episodeSlotBoxes(scene.layout, theme.safeZones).map((box) => [box.id, box]));
    const components = scene.components.map((component) => {
      const box = boxes.get(component.slot);
      assert(box, `scene ${scene.id} has no slot ${component.slot}`);
      return { ...component, box };
    });
    const character = components.find((component) => component.type === "Character");
    assert(character, `scene ${scene.id} has no character`);
    const characterHeight = character.box.bottom - character.box.top;
    assert(
      characterHeight >= SAFE_HEIGHT * 0.45,
      `scene ${scene.id} character is ${characterHeight}px; hero scenes need >= ${Math.round(SAFE_HEIGHT * 0.45)}px`,
    );

    const words = timing.words.filter((word) => beat.sentenceIndexes.includes(word.sentenceIndex));
    for (const cue of scene.soundCues) {
      const target = timing.words[cue.wordIndex];
      assert(target, `scene ${scene.id} cue wordIndex ${cue.wordIndex} is out of range`);
      assert(
        target.startSec >= startSec - 1e-6 && target.endSec <= endSec + 1e-6,
        `scene ${scene.id} cue wordIndex ${cue.wordIndex} ("${target.word}") is outside the scene`,
      );
    }

    const startFrame = sceneIndex === 0 ? 0 : Math.round(startSec * fps);
    scenes.push({
      id: scene.id,
      layout: scene.layout,
      beatId: beat.id,
      kind: beat.kind,
      startSec,
      endSec,
      startFrame,
      endFrame: Math.round(endSec * fps),
      caption: beat.onScreenText,
      components,
      soundCues: scene.soundCues.map((cue) => ({
        ...cue,
        timeSec: timing.words[cue.wordIndex].startSec,
        word: timing.words[cue.wordIndex].word,
      })),
      words,
    });
  }

  assert(usedSentences.size === timing.sentences.length, `storyboard covers ${usedSentences.size}/${timing.sentences.length} sentences`);
  assert(scenes.length === 7, "episode needs seven scenes");
  scenes[scenes.length - 1].endFrame = totalFrames;
  for (let i = 1; i < scenes.length; i += 1) scenes[i].startFrame = scenes[i - 1].endFrame;
  assert(scenes[0].startFrame === 0, "first scene must start at frame 0");
  const covered = scenes[scenes.length - 1].endSec - scenes[0].startSec;
  assert(Math.abs(covered - timing.durationSec) <= 0.1, `scene seconds sum ${covered} != narration ${timing.durationSec}`);

  return {
    fixture: true,
    watermark: script.watermark,
    episodeId: script.episodeId,
    title: script.title,
    fps,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    durationSec: timing.durationSec,
    durationFrames: totalFrames,
    captionBand: CAPTION_BAND,
    theme,
    scenes,
    cast: storyboard.cast as EpisodeCast,
    words: timing.words,
    mouthFrames: options.mouthFrames,
  };
}
