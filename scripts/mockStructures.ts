/**
 * Narrative structures for the offline mock planner. Each structure is a different visual grammar (layouts, settings, components,
 * transitions, theme, cast), so different ideas do not come out as the same six scenes. None of them states a number or a fact.
 */
import type { EpisodeStoryboard } from "../packages/composition-templates/src/kit/episode.js";

export const STRUCTURES = ["story", "myth", "process", "compare", "evidence", "qa"] as const;
export type Structure = (typeof STRUCTURES)[number];

/** Keyword cues give two candidate structures; the idea's hash chooses between them so one cue does not always mean one look. */
const PARTNER: Record<Structure, Structure> = { compare: "evidence", myth: "qa", process: "qa", story: "myth", evidence: "qa", qa: "process" };

export function pickStructure(idea: string, hashByte: number): Structure {
  const v = idea.toLowerCase();
  const cues: Array<[RegExp, Structure]> = [
    [/\bvs\b|versus|compar|differen/, "compare"],
    [/myth|truth|really|mistake|wrong|\bfake\b/, "myth"],
    [/\bhow to\b|prepar|organiz|steps?|checklist/, "process"],
    [/after|when|story|lost|laid|changing|switch/, "story"],
    [/understand|read|reading|what affects|explain|why\b/, "evidence"],
  ];
  const hit = cues.find(([re]) => re.test(v));
  if (!hit) return STRUCTURES[hashByte % STRUCTURES.length]!;
  return hashByte % 2 === 0 ? hit[1] : PARTNER[hit[1]];
}

type Scene = EpisodeStoryboard["scenes"][number];
export interface StructureContext { short: string; focus: [string, string, string]; question: string }

const clip = (t: string): string => (t.length > 40 ? `${t.slice(0, 37).trimEnd()}...` : t);
const sting = (short: string) => ({ type: "Sting" as const, slot: "hero", props: { text: short } });
const cta = (c: StructureContext, cta = "Tell us below") => ({ type: "CtaQuestion" as const, slot: "hero", props: { question: c.question, cta } });

export function structureScenes(kind: Structure, c: StructureContext): { scenes: Scene[]; theme: string; cast?: EpisodeStoryboard["cast"] } {
  // No footer text: the lower frame belongs to captions and platform controls. A footer is only for a real source or action.
  const S = (id: number, layout: Scene["layout"], setting: Scene["setting"], transition: Scene["transition"], components: Scene["components"]): Scene => ({ id: `s${id}`, beatId: `b${id}`, layout, setting, transition, components, soundCues: [] });
  switch (kind) {
    case "story":
      return {
        theme: "teal-office",
        cast: { sam: { appearanceId: "sam-1", seed: 21, skin: 2, hair: 3, hairStyle: 1, jacket: 4, glasses: false } },
        scenes: [
          S(0, "hero-side", "office", undefined, [sting(c.short), { type: "Character", slot: "character", props: { pose: "surprised", appearanceId: "sam-1", enter: "left" } }]),
          S(1, "hero-side", "home", "slide", [{ type: "QuestionCard", slot: "hero", props: { question: "What outcome matters?" } }, { type: "Character", slot: "character", props: { pose: "thinking", appearanceId: "sam-1", brow: "worried" } }]),
          S(2, "hero-side", "city", "zoom", [{ type: "CoffeeMug", slot: "hero", props: { label: "cooling" } }, { type: "Character", slot: "character", props: { pose: "thinking", appearanceId: "sam-1" } }]),
          S(3, "hero-side", "graph", "iris", [{ type: "Callout", slot: "hero", props: { text: c.focus[1], sub: c.focus[2] } }, { type: "Character", slot: "character", props: { pose: "point", appearanceId: "sam-1" } }]),
          S(4, "hero-side", "park", "cut", [{ type: "Checklist", slot: "hero", props: { title: "One small question", items: [{ text: "What can I verify?", done: true }, { text: "What is unknown?", done: false }] } }, { type: "Character", slot: "character", props: { pose: "cheer", appearanceId: "sam-1" } }]),
          S(5, "hero", "pastel", "silhouette", [cta(c)]),
        ],
      };
    case "myth":
      return {
        theme: "midnight-data",
        scenes: [
          S(0, "hero", "void", undefined, [{ type: "QuestionCard", slot: "hero", props: { question: `Is it true about ${c.short}?` } }]),
          S(1, "hero", "void", "zoom", [{ type: "Stamp", slot: "hero", props: { text: "MYTH?", tone: "bad" } }]),
          S(2, "hero", "graph", "slide", [{ type: "TranslatorSplit", slot: "hero", props: { jargon: "What it says", plain: "What it means" } }]),
          S(3, "hero", "graph", "cut", [{ type: "ComparisonStage", slot: "hero", props: { title: "Two things to separate", left: clip(c.focus[1]), right: clip(c.focus[2]), takeaway: "Check both before you decide." } }]),
          S(4, "hero", "void", "iris", [{ type: "Stamp", slot: "hero", props: { text: "CHECK IT", tone: "good" } }]),
          S(5, "hero", "void", "silhouette", [cta(c)]),
        ],
      };
    case "process":
      return {
        theme: "sunny-pop",
        scenes: [
          S(0, "hero", "pastel", undefined, [sting(c.short)]),
          S(1, "hero", "home", "slide", [{ type: "Checklist", slot: "hero", props: { title: "Step 1: the outcome", items: [{ text: "Say what you want", done: true }, { text: "Note what is unknown", done: false }] } }]),
          S(2, "hero", "office", "zoom", [{ type: "StickyNote", slot: "hero", props: { text: `Find context for ${c.focus[0]}`, tilt: -4 } }]),
          S(3, "duo", "pastel", "slide", [{ type: "Callout", slot: "top", props: { text: c.focus[1] } }, { type: "Arrow", slot: "bottom", props: { from: [0.15, 0.2], to: [0.85, 0.8], label: "then compare" } }]),
          S(4, "hero", "park", "iris", [{ type: "ArtifactPop", slot: "hero", props: { kind: "document", title: "Next question", lines: ["What can I verify?", "What remains uncertain?"] } }]),
          S(5, "hero", "pastel", "silhouette", [cta(c)]),
        ],
      };
    case "compare":
      return {
        theme: "evidence-navy",
        scenes: [
          S(0, "hero", "city", undefined, [sting(c.short)]),
          S(1, "duo", "graph", "slide", [{ type: "Callout", slot: "top", props: { text: c.focus[0], sub: "Path A" } }, { type: "Callout", slot: "bottom", props: { text: c.focus[1], sub: "Path B" } }]),
          S(2, "hero", "graph", "zoom", [{ type: "TranslatorSplit", slot: "hero", props: { jargon: c.focus[1], plain: c.focus[2] } }]),
          S(3, "hero", "graph", "cut", [{ type: "ComparisonStage", slot: "hero", props: { title: "What changes?", left: clip(c.focus[1]), right: clip(c.focus[2]), takeaway: "Weigh the tradeoff, then decide." } }]),
          S(4, "hero", "office", "iris", [{ type: "ArtifactPop", slot: "hero", props: { kind: "document", title: "Write it down", lines: [c.focus[1], c.focus[2]] } }]),
          S(5, "hero", "graph", "silhouette", [cta(c)]),
        ],
      };
    case "evidence":
      return {
        theme: "paper-office",
        scenes: [
          S(0, "hero", "office", undefined, [sting(c.short)]),
          S(1, "hero", "office", "slide", [{ type: "ArtifactPop", slot: "hero", props: { kind: "document", title: "The document", lines: ["Who wrote it?", "When?", "What does it say?"] } }]),
          S(2, "hero", "home", "zoom", [{ type: "Checklist", slot: "hero", props: { title: "Check the context", items: [{ text: "Source", done: true }, { text: "Date", done: true }, { text: "Unknowns", done: false }] } }]),
          S(3, "hero", "graph", "cut", [{ type: "ComparisonStage", slot: "hero", props: { title: "Separate the two", left: clip(c.focus[1]), right: clip(c.focus[2]), takeaway: "Facts first, then opinion." } }]),
          S(4, "hero", "park", "iris", [{ type: "CommentCard", slot: "hero", props: { author: "@viewer", text: "What can I actually verify?", likes: 0 } }]),
          S(5, "hero", "pastel", "silhouette", [cta(c)]),
        ],
      };
    case "qa":
    default:
      return {
        theme: "sunny-pop",
        scenes: [
          S(0, "hero", "pastel", undefined, [{ type: "QuestionCard", slot: "hero", props: { question: "Where do you even start?" } }]),
          S(1, "hero", "home", "slide", [{ type: "CommentCard", slot: "hero", props: { author: "@viewer", text: `Where do I start with ${c.short}?`, likes: 0 } }]),
          S(2, "hero", "city", "zoom", [{ type: "Checklist", slot: "hero", props: { title: "Start with three things", items: [{ text: c.focus[0], done: true }, { text: c.focus[1], done: true }, { text: c.focus[2], done: false }] } }]),
          S(3, "hero", "graph", "cut", [{ type: "StickyNote", slot: "hero", props: { text: "Write down what is unknown", tilt: 3 } }]),
          S(4, "hero", "park", "iris", [{ type: "Stamp", slot: "hero", props: { text: "ASK", tone: "good" } }]),
          S(5, "hero", "pastel", "silhouette", [cta(c)]),
        ],
      };
  }
}
