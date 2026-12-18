/** A transparent, editable stand-in for model-authored episode inputs. */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { ClaimLedger } from "@content-workflow/domain-schemas";
import {
  EPISODE_FPS, FIXTURE_WATERMARK, type EpisodeScript, type EpisodeStoryboard,
} from "../packages/composition-templates/src/kit/episode.js";
import { splitSentences } from "./narrationInput.js";
import { pickStructure, structureScenes } from "./mockStructures.js";

export type TopicFamily = "jobs" | "pay" | "layoffs" | "ai" | "general";

export function topicFamily(idea: string): TopicFamily {
  const value = idea.toLowerCase();
  if (/layoff|redundan|severance|job loss/.test(value)) return "layoffs";
  if (/salary|pay|wage|raise|compensation/.test(value)) return "pay";
  if (/\bai\b|artificial intelligence|automat|machine learning/.test(value)) return "ai";
  if (/job|career|interview|resume|hiring|workplace/.test(value)) return "jobs";
  return "general";
}

export function planMockIdea(idea: string): { script: EpisodeScript; storyboard: EpisodeStoryboard; claims: ClaimLedger; family: TopicFamily; structure: string } {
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
  const structure = pickStructure(title, createHash("sha256").update(title).digest()[0]!);
  const built = structureScenes(structure, { short, focus: focus as [string, string, string], question: lines[5]! });
  const storyboard: EpisodeStoryboard = {
    fixture: true, schemaVersion: "1.0", themePreference: built.theme, look: "cinematic",
    ...(built.cast ? { cast: built.cast } : {}),
    scenes: built.scenes,
  };
  const claims: ClaimLedger = {
    schemaVersion: "1.0", episodeId: id, title, fixture: true, createdAt: new Date(0).toISOString(),
    claims: [{ id: "framing", text: `This fixture asks viewers to examine ${title} without making a factual assertion.`, kind: "opinion", numbers: [], sources: [], status: "opinion", risk: "low", usedInScript: true, notes: "Mock template only. Edit and verify before any real publication." }],
  };
  return { script, storyboard, claims, family, structure };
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
