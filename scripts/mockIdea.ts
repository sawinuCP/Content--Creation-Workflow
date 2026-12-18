/** A transparent, editable stand-in for model-authored episode inputs. */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ClaimLedger } from "@content-workflow/domain-schemas";
import {
  EPISODE_FPS, FIXTURE_WATERMARK, type EpisodeScript, type EpisodeStoryboard,
} from "../packages/composition-templates/src/kit/episode.js";
import { splitSentences } from "./narrationInput.js";

export type TopicFamily = "jobs" | "pay" | "layoffs" | "ai" | "general";

export function topicFamily(idea: string): TopicFamily {
  const value = idea.toLowerCase();
  if (/layoff|redundan|severance|job loss/.test(value)) return "layoffs";
  if (/salary|pay|wage|raise|compensation/.test(value)) return "pay";
  if (/\bai\b|artificial intelligence|automat|machine learning/.test(value)) return "ai";
  if (/job|career|interview|resume|hiring|workplace/.test(value)) return "jobs";
  return "general";
}

export function planMockIdea(idea: string): { script: EpisodeScript; storyboard: EpisodeStoryboard; claims: ClaimLedger; family: TopicFamily } {
  const title = idea.replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
  if (title.length < 5 || title.length > 90 || /[\r\n<>]/.test(title)) throw new Error("--idea needs 5-90 plain-text characters on one line");
  const short = title.length > 42 ? `${title.slice(0, 39).trimEnd()}…` : title;
  const family = topicFamily(title);
  const focus = {
    jobs: ["role and location", "required skills", "hiring timeline"],
    pay: ["role and location", "pay range", "total compensation"],
    layoffs: ["what the notice says", "benefits and deadlines", "questions for a qualified adviser"],
    ai: ["the task", "the data going in", "human review of the result"],
    general: ["the scope", "the available evidence", "the tradeoffs"],
  }[family];
  const lines = [
    `Thinking about ${title}? Start with a clear question before choosing an answer.`,
    `First, define what outcome matters. For this topic, note ${focus[0]} and what is still unknown.`,
    `Next, gather context from a source you can inspect. Separate a documented fact from somebody's opinion.`,
    `Compare possible paths using ${focus[1]} and ${focus[2]}. Write down what each path might change.`,
    `Choose one small question to investigate next. Keep uncertainty visible instead of filling gaps with guesses.`,
    `Which part of ${title} would you like explained in more detail?`,
  ];
  const id = `mock-${title.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32)}-${createHash("sha256").update(title).digest("hex").slice(0, 8)}`;
  const labels = [short, "Define the outcome", "Find the context", "Compare paths", "Investigate one question", "What next?"];
  const kinds = ["hook", "context", "story", "compare", "payoff", "cta"] as const;
  let sentenceCursor = 0;
  const beats: EpisodeScript["beats"] = lines.map((spokenText, index) => {
    const count = splitSentences(spokenText).length;
    const sentenceIndexes = Array.from({ length: count }, (_, offset) => sentenceCursor + offset);
    sentenceCursor += count;
    return { id: `b${index}`, kind: kinds[index], sentenceIndexes, spokenText, onScreenText: labels[index] };
  });
  const script: EpisodeScript = {
    fixture: true, watermark: FIXTURE_WATERMARK, episodeId: id, title, fps: EPISODE_FPS, narrationSpeed: 0.9,
    beats,
  };
  const storyboard: EpisodeStoryboard = {
    fixture: true, schemaVersion: "1.0", themePreference: "paper-office", look: "cinematic",
    scenes: [
      { id: "s0", beatId: "b0", layout: "hero", setting: "city", components: [{ type: "Sting", slot: "hero", props: { text: short } }], soundCues: [] },
      { id: "s1", beatId: "b1", layout: "hero", setting: "office", transition: "slide", components: [{ type: "QuestionCard", slot: "hero", props: { question: "What outcome matters?" } }], soundCues: [] },
      { id: "s2", beatId: "b2", layout: "hero", setting: "home", transition: "zoom", components: [{ type: "Checklist", slot: "hero", props: { title: "Check the context", items: [{ text: "Source", done: true }, { text: "Date", done: true }, { text: "Unknowns", done: false }] } }], soundCues: [] },
      { id: "s3", beatId: "b3", layout: "hero", setting: "graph", transition: "cut", components: [{ type: "ComparisonStage", slot: "hero", props: { title: "Compare what matters", left: focus[1], right: focus[2], takeaway: "Look at both before deciding what changes." } }], soundCues: [] },
      { id: "s4", beatId: "b4", layout: "hero", setting: "park", transition: "iris", components: [{ type: "ArtifactPop", slot: "hero", props: { kind: "document", title: "Next question", lines: ["What can I verify?", "What remains uncertain?"] } }], soundCues: [] },
      { id: "s5", beatId: "b5", layout: "hero", setting: "pastel", transition: "silhouette", components: [{ type: "CtaQuestion", slot: "hero", props: { question: "What should we explain next?", cta: "Tell us below" } }], soundCues: [] },
    ],
  };
  const claims: ClaimLedger = {
    schemaVersion: "1.0", episodeId: id, title, fixture: true, createdAt: new Date(0).toISOString(),
    claims: [{ id: "framing", text: `This fixture asks viewers to examine ${title} without making a factual assertion.`, kind: "opinion", numbers: [], sources: [], status: "opinion", risk: "low", usedInScript: true, notes: "Mock template only. Edit and verify before any real publication." }],
  };
  return { script, storyboard, claims, family };
}

export function writeMockIdea(root: string, idea: string): string {
  const plan = planMockIdea(idea);
  const dir = path.join(root, "out", "mock-episodes", plan.script.episodeId);
  if (existsSync(dir)) return dir; // Preserve human edits to a generated draft.
  mkdirSync(dir, { recursive: true });
  for (const name of ["script", "storyboard", "claims"] as const) {
    writeFileSync(path.join(dir, `${name}.json`), `${JSON.stringify(plan[name], null, 2)}\n`, "utf8");
  }
  return dir;
}
