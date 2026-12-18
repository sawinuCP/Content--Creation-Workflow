/**
 * Episode-D data model. Scene boundaries come from sentence boundaries in
 * timing-episode-d.json; the 120-frame constant is gone. This module is
 * browser-safe: the fixture loader lives in episodeLoad.ts.
 */

import { stillGaps, MAX_STILL_SECONDS, MAX_STILL_SECONDS_IN_HOOK } from "./motionBudget.js";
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
  "Arrow",
] as const;
export type EpisodeComponentName = (typeof EPISODE_COMPONENT_NAMES)[number];

export const EPISODE_FPS = 30;
export const FIXTURE_WATERMARK = "FIXTURE: DO NOT PUBLISH";
export const SAFE_TOP = 290;
export const SAFE_BOTTOM = 1500;
export const SAFE_HEIGHT = SAFE_BOTTOM - SAFE_TOP;

export const BEAT_KINDS = [
  "hook", "context", "percent", "punchline", "stat", "callout", "cta",
  "myth", "fact", "step", "story", "compare", "payoff", "question",
] as const;
export type BeatKind = (typeof BEAT_KINDS)[number];

/** Scene settings (backgrounds). The theme only changes colours and fonts, never the setting. */
export const SETTING_IDS = ["office", "park", "city", "graph", "pastel", "home", "void"] as const;
export type SettingId = (typeof SETTING_IDS)[number];

export const TRANSITION_IDS = ["cut", "slide", "iris", "zoom", "silhouette"] as const;
export type TransitionId = (typeof TRANSITION_IDS)[number];

/** Optional scene framing device drawn behind the content (circle stage / empty speech bubble). */
export const FRAMING_IDS = ["none", "circle", "bubble"] as const;
export type FramingId = (typeof FRAMING_IDS)[number];

export const MIN_SCENES = 3;
export const MAX_SCENES = 16;
export const MAX_CAST = 4;

export interface ScriptBeat {
  id: string;
  kind: BeatKind;
  sentenceIndexes: number[];
  spokenText: string;
  onScreenText: string;
}

export interface EpisodeScript {
  /** true marks test material; fixtures carry the watermark. Real episodes set false. */
  fixture: boolean;
  watermark?: string;
  episodeId: string;
  title: string;
  fps: number;
  /** Optional Kokoro speed (0.7-1.2). Default 1. Slower speech helps longer scripts stay within the format's words-per-minute range. */
  narrationSpeed?: number;
  beats: ScriptBeat[];
}

export interface SoundCue {
  cue: "pop" | "whoosh" | "ping" | "record-scratch" | "paper";
  wordIndex: number;
}

export const EFFECT_TYPES = ["confetti", "shake", "pop", "punch"] as const;
export type EffectType = (typeof EFFECT_TYPES)[number];

/** A one-off screen effect. `wordIndex` (global word index inside the scene) sets when it fires; default is just after the scene starts. */
export interface EpisodeEffectDef {
  type: EffectType;
  wordIndex?: number;
}

export interface ResolvedEffect {
  type: EffectType;
  atFrame: number;
}

export interface EpisodeComponentDef {
  type: EpisodeComponentName;
  slot: string;
  props: Record<string, unknown>;
}

/** A local asset supplied with the episode. The renderer fills `src` after staging it. */
export interface EpisodeMedia {
  kind: "image" | "video";
  file: string;
  source: string;
  license: string;
  attribution?: string;
  src?: string;
}

export interface EpisodeSceneDef {
  id: string;
  layout: EpisodeLayoutId;
  beatId: string;
  /** Background. Default "office". */
  setting?: SettingId;
  /** How this scene comes in. Default "cut". */
  transition?: TransitionId;
  /** Optional framing device behind the content. Default "none". */
  framing?: FramingId;
  components: EpisodeComponentDef[];
  /** Real footage or photography behind the scene's graphic overlays. */
  media?: EpisodeMedia;
  soundCues: SoundCue[];
  /** Optional one-off effects (confetti burst, camera shake, emphasis pop). */
  effects?: EpisodeEffectDef[];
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
  fixture: boolean;
  schemaVersion: "1.0";
  themePreference: string;
  /** "cinematic" (default) adds slow camera push, vignette, light leak and grain; "clean" is flat. */
  look?: "clean" | "cinematic";
  /** Up to four recurring people (none needed if no Character is used); every Character must name one by appearanceId. */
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
  /** Silence after the last word; included in durationSec. */
  tailSec?: number;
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
  setting: SettingId;
  transition: TransitionId;
  framing: FramingId;
  beatId: string;
  kind: ScriptBeat["kind"];
  startSec: number;
  endSec: number;
  startFrame: number;
  endFrame: number;
  caption: string;
  components: ResolvedComponent[];
  media?: EpisodeMedia;
  soundCues: ResolvedCue[];
  effects: ResolvedEffect[];
  words: TimingWord[];
}

export interface EpisodeSpec {
  fixture: boolean;
  watermark: string;
  episodeId: string;
  title: string;
  fps: number;
  look: "clean" | "cinematic";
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
  hero: [],
  duo: [],
  "hero-side": [],
};

export const CUE_NAMES: SoundCue["cue"][] = ["pop", "whoosh", "ping", "record-scratch", "paper"];

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export function validateScript(script: EpisodeScript): void {
  assert(typeof script.fixture === "boolean", "script must set fixture to true or false");
  if (script.fixture) assert(script.watermark === FIXTURE_WATERMARK, `fixture script watermark must be ${FIXTURE_WATERMARK}`);
  assert(script.fps === EPISODE_FPS, `script fps must be ${EPISODE_FPS}`);
  assert(
    script.beats.length >= MIN_SCENES && script.beats.length <= MAX_SCENES,
    `script needs ${MIN_SCENES}-${MAX_SCENES} beats, got ${script.beats.length}`,
  );
  const ids = new Set<string>();
  for (const beat of script.beats) {
    assert((BEAT_KINDS as readonly string[]).includes(beat.kind), `beat ${beat.id} has unknown kind ${beat.kind}`);
    assert(!ids.has(beat.id), `duplicate beat id ${beat.id}`);
    ids.add(beat.id);
    assert(beat.sentenceIndexes.length > 0, `beat ${beat.id} has no sentences`);
    assert(beat.spokenText.trim().length > 0, `beat ${beat.id} has no spoken text`);
    assert(beat.onScreenText.trim().length > 0, `beat ${beat.id} has no on-screen text`);
  }
}

export function validateStoryboard(storyboard: EpisodeStoryboard): void {
  assert(typeof storyboard.fixture === "boolean", "storyboard must set fixture to true or false");
  assert(storyboard.schemaVersion === "1.0", "storyboard schemaVersion must be 1.0");
  assert(
    storyboard.scenes.length >= MIN_SCENES && storyboard.scenes.length <= MAX_SCENES,
    `storyboard needs ${MIN_SCENES}-${MAX_SCENES} scenes, got ${storyboard.scenes.length}`,
  );
  const cast = storyboard.cast ?? {};
  const castList = Object.values(cast);
  assert(castList.length <= MAX_CAST, `storyboard cast has ${castList.length} people; the maximum is ${MAX_CAST}`);
  const castIds = new Set(castList.map((member) => member.appearanceId));
  assert(castIds.size === castList.length, "cast appearanceIds must be unique");
  for (let i = 0; i < castList.length; i += 1) {
    for (let j = i + 1; j < castList.length; j += 1) {
      const a = castList[i];
      const b = castList[j];
      const differences = [a.skin !== b.skin, a.hair !== b.hair, a.hairStyle !== b.hairStyle, a.jacket !== b.jacket, a.glasses !== b.glasses].filter(Boolean).length;
      assert(differences >= 2, `cast members ${a.appearanceId} and ${b.appearanceId} must differ in at least two of skin, hair, hair style, jacket, glasses so viewers can tell them apart`);
    }
  }
  const seen = new Set<string>();
  for (const scene of storyboard.scenes) {
    if (scene.media) {
      const media = scene.media;
      assert(media.kind === "image" || media.kind === "video", `scene ${scene.id} has unknown media kind`);
      assert(/^media\/[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(media.file) && !media.file.split("/").includes(".."), `scene ${scene.id} media must be a relative file under media/`);
      const extension = media.file.toLowerCase().split(".").pop();
      assert(media.kind === "image" ? ["png", "jpg", "jpeg", "webp"].includes(extension ?? "") : ["mp4", "mov", "webm"].includes(extension ?? ""), `scene ${scene.id} media file type does not match ${media.kind}`);
      assert(media.source.trim().length > 0 && media.license.trim().length > 0, `scene ${scene.id} media needs source and license`);
    }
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
    assert(scene.components.length > 0, `scene ${scene.id} has no components`);
    if (scene.setting !== undefined) assert((SETTING_IDS as readonly string[]).includes(scene.setting), `scene ${scene.id} has unknown setting ${scene.setting}`);
    if (scene.transition !== undefined) assert((TRANSITION_IDS as readonly string[]).includes(scene.transition), `scene ${scene.id} has unknown transition ${scene.transition}`);
    if (scene.framing !== undefined) assert((FRAMING_IDS as readonly string[]).includes(scene.framing), `scene ${scene.id} has unknown framing ${scene.framing}`);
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
    for (const effect of scene.effects ?? []) {
      assert((EFFECT_TYPES as readonly string[]).includes(effect.type), `scene ${scene.id} has unknown effect ${effect.type}`);
      assert(effect.wordIndex === undefined || (Number.isInteger(effect.wordIndex) && effect.wordIndex >= 0), `scene ${scene.id} has an invalid effect wordIndex`);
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
  options: { mouthFrames?: number[]; /** Add emphasis pops where nothing would change for too long. Default true. */ autoPace?: boolean } = {},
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
    if (character) {
      const characterHeight = character.box.bottom - character.box.top;
      assert(
        characterHeight >= SAFE_HEIGHT * 0.45,
        `scene ${scene.id} character is ${characterHeight}px; hero scenes need >= ${Math.round(SAFE_HEIGHT * 0.45)}px`,
      );
    }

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
    const effects: ResolvedEffect[] = (scene.effects ?? []).map((effect) => {
      if (effect.wordIndex === undefined) return { type: effect.type, atFrame: startFrame + Math.round(fps * 0.3) };
      const target = timing.words[effect.wordIndex];
      assert(target, `scene ${scene.id} effect wordIndex ${effect.wordIndex} is out of range`);
      assert(
        target.startSec >= startSec - 1e-6 && target.endSec <= endSec + 1e-6,
        `scene ${scene.id} effect wordIndex ${effect.wordIndex} ("${target.word}") is outside the scene`,
      );
      return { type: effect.type, atFrame: Math.round(target.startSec * fps) };
    });
    scenes.push({
      id: scene.id,
      layout: scene.layout,
      setting: scene.setting ?? "office",
      transition: scene.transition ?? "cut",
      framing: scene.framing ?? "none",
      beatId: beat.id,
      kind: beat.kind,
      startSec,
      endSec,
      startFrame,
      endFrame: Math.round(endSec * fps),
      caption: beat.onScreenText,
      components,
      media: scene.media,
      effects,
      soundCues: scene.soundCues.map((cue) => ({
        ...cue,
        timeSec: timing.words[cue.wordIndex].startSec,
        word: timing.words[cue.wordIndex].word,
      })),
      words,
    });
  }

  assert(usedSentences.size === timing.sentences.length, `storyboard covers ${usedSentences.size}/${timing.sentences.length} sentences`);
  scenes[scenes.length - 1].endFrame = totalFrames;
  for (let i = 1; i < scenes.length; i += 1) scenes[i].startFrame = scenes[i - 1].endFrame;
  assert(scenes[0].startFrame === 0, "first scene must start at frame 0");
  const covered = scenes[scenes.length - 1].endSec - scenes[0].startSec;
  assert(Math.abs(covered - (timing.durationSec - (timing.tailSec ?? 0))) <= 0.1, `scene seconds sum ${covered} != narration ${timing.durationSec}`);

  const built: EpisodeSpec = {
    fixture: script.fixture,
    look: ((): "clean" | "cinematic" => {
      const look = storyboard.look ?? "cinematic";
      assert(look === "clean" || look === "cinematic", `storyboard look must be "clean" or "cinematic" (got ${String(look)})`);
      return look;
    })(),
    watermark: script.watermark ?? "",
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
    cast: (storyboard.cast ?? {}) as EpisodeCast,
    words: timing.words,
    mouthFrames: options.mouthFrames,
  };
  if (options.autoPace !== false) autoPace(built);
  return built;
}

/**
 * Fills stretches where nothing would change on screen with punch-in zooms (a quick snap-in of the whole frame) that land on spoken words,
 * so any script (including model-written storyboards) meets the motion budget without hand-tuning.
 * Authored effects, count-ups and entrances are kept; pops are only added inside the gaps that remain.
 */
export function autoPace(spec: EpisodeSpec): void {
  for (let guard = 0; guard < 200; guard += 1) {
    const gap = stillGaps(spec).find((g) => g.seconds > (g.inHook ? MAX_STILL_SECONDS_IN_HOOK : MAX_STILL_SECONDS));
    if (!gap) return;
    const limit = gap.inHook ? MAX_STILL_SECONDS_IN_HOOK : MAX_STILL_SECONDS;
    const targetSec = gap.fromSec + Math.min(limit - 0.4, gap.inHook ? 1.1 : 2.2);
    const scene = spec.scenes.find((candidate) => targetSec >= candidate.startSec && targetSec < candidate.endSec) ?? spec.scenes[spec.scenes.length - 1];
    // Land on the spoken word closest to the target time, inside this scene.
    const candidates = scene.words.filter((word) => word.startSec >= gap.fromSec + 0.2);
    const best = candidates.reduce<TimingWord | undefined>(
      (pick, word) => (pick === undefined || Math.abs(word.startSec - targetSec) < Math.abs(pick.startSec - targetSec) ? word : pick),
      undefined,
    );
    const atSec = best && Math.abs(best.startSec - targetSec) <= 0.7 ? best.startSec : targetSec;
    const atFrame = Math.round(atSec * spec.fps);
    if (scene.effects.some((effect) => effect.atFrame === atFrame && effect.type === "punch")) return;
    scene.effects.push({ type: "punch", atFrame });
    scene.effects.sort((a, b) => a.atFrame - b.atFrame);
  }
}
