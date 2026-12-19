/** Reviewable, sourced script draft -> approved Episode D narration beats. This does not verify source truth. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BEAT_KINDS, type BeatKind, type EpisodeScript, validateScript } from "../packages/composition-templates/src/kit/episode.js";
import { buildNarrationInput, splitSentences } from "./narrationInput.js";

export type ClaimKind = "factual" | "interpretation" | "anecdote" | "fiction";
export interface ScriptSource {
  id: string; title: string; url: string; publishedAt?: string; eventAt?: string; dataPeriod?: string;
  role: "primary" | "independent" | "context";
}
export interface ScriptClaim { id: string; text: string; kind: ClaimKind; sourceIds: string[] }
export interface ProposalScene {
  id: string; kind: BeatKind; narration: string; onScreenText: string; purpose: string;
  visualIdea: string; motionIdea: string; emotionalTone: string;
  emphasis?: string; soundIdea?: string; claimIds: string[];
  /** Optional one entry per spoken sentence. Speed and pauses execute; tone remains editorial. */
  delivery?: Array<{ tone: string; speed?: number; pauseAfterMs?: number; blendVoice?: string; blendWeight?: number; phonemes?: string }>;
}
export interface ScriptProposal {
  schemaVersion: "1.0"; status: "DRAFT" | "APPROVED"; episodeId: string;
  title: string; topic: string; audience: string; angle: string; storytellingStyle: string;
  tone: string; hook: string; takeaway: string; targetDurationSec: number;
  narrationWpm: number; pauseSeconds: number;
  sources: ScriptSource[]; claims: ScriptClaim[]; scenes: ProposalScene[];
}
export interface ProposalCheck { wordCount: number; estimatedDurationSec: number; targetDurationSec: number; sceneCount: number; factualClaimCount: number }

function requireText(value: unknown, name: string): asserts value is string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${name} is required`);
}
function uniqueIds(values: Array<{ id: string }>, name: string): void {
  const ids = new Set<string>();
  for (const value of values) {
    requireText(value.id, `${name} id`);
    if (ids.has(value.id)) throw new Error(`duplicate ${name} id ${value.id}`);
    ids.add(value.id);
  }
}
function dateField(value: string | undefined, name: string): void {
  if (value !== undefined && !Number.isFinite(Date.parse(value))) throw new Error(`${name} must be a parseable date`);
}
export function checkProposal(value: ScriptProposal): ProposalCheck {
  if (!value || value.schemaVersion !== "1.0") throw new Error("proposal schemaVersion must be 1.0");
  if (value.status !== "DRAFT" && value.status !== "APPROVED") throw new Error("status must be DRAFT or APPROVED");
  for (const key of ["episodeId", "title", "topic", "audience", "angle", "storytellingStyle", "tone", "hook", "takeaway"] as const) requireText(value[key], key);
  if (!Number.isFinite(value.targetDurationSec) || value.targetDurationSec < 55 || value.targetDurationSec > 60) throw new Error("targetDurationSec must be 55–60");
  if (!Number.isFinite(value.narrationWpm) || value.narrationWpm < 100 || value.narrationWpm > 190) throw new Error("narrationWpm must be 100–190");
  if (!Number.isFinite(value.pauseSeconds) || value.pauseSeconds < 0 || value.pauseSeconds > 15) throw new Error("pauseSeconds must be 0–15");
  if (!Array.isArray(value.sources) || !Array.isArray(value.claims) || !Array.isArray(value.scenes)) throw new Error("sources, claims and scenes must be arrays");
  if (value.scenes.length < 3 || value.scenes.length > 16) throw new Error("proposal needs 3–16 scenes");
  uniqueIds(value.sources, "source"); uniqueIds(value.claims, "claim"); uniqueIds(value.scenes, "scene");
  const sourceIds = new Set(value.sources.map((source) => source.id));
  for (const source of value.sources) {
    requireText(source.title, `source ${source.id} title`);
    if (source.role !== "primary" && source.role !== "independent" && source.role !== "context") throw new Error(`source ${source.id} has invalid role`);
    try { if (new URL(source.url).protocol !== "https:") throw new Error(); }
    catch { throw new Error(`source ${source.id} requires an HTTPS URL`); }
    dateField(source.publishedAt, `source ${source.id} publishedAt`);
    dateField(source.eventAt, `source ${source.id} eventAt`);
  }
  const claimIds = new Set(value.claims.map((claim) => claim.id));
  for (const claim of value.claims) {
    requireText(claim.text, `claim ${claim.id} text`);
    if (!["factual", "interpretation", "anecdote", "fiction"].includes(claim.kind)) throw new Error(`claim ${claim.id} has invalid kind`);
    if (!Array.isArray(claim.sourceIds)) throw new Error(`claim ${claim.id} sourceIds must be an array`);
    if (claim.kind === "factual" && claim.sourceIds.length === 0) throw new Error(`factual claim ${claim.id} needs a source`);
    for (const id of claim.sourceIds) if (!sourceIds.has(id)) throw new Error(`claim ${claim.id} references unknown source ${id}`);
  }
  const usedClaims = new Set<string>();
  if (!value.scenes[0]!.narration.startsWith(value.hook)) throw new Error("hook must match the opening spoken line");
  for (const scene of value.scenes) {
    if (!(BEAT_KINDS as readonly string[]).includes(scene.kind)) throw new Error(`scene ${scene.id} has invalid beat kind`);
    for (const key of ["narration", "onScreenText", "purpose", "visualIdea", "motionIdea", "emotionalTone"] as const) requireText(scene[key], `scene ${scene.id} ${key}`);
    if (!/[.!?]["']?$/.test(scene.narration.trim())) throw new Error(`scene ${scene.id} narration must end with sentence punctuation`);
    if (!Array.isArray(scene.claimIds)) throw new Error(`scene ${scene.id} claimIds must be an array`);
    if (scene.delivery) {
      if (!Array.isArray(scene.delivery) || scene.delivery.length !== splitSentences(scene.narration).length) throw new Error(`scene ${scene.id} delivery needs one entry per sentence`);
      for (const [index, item] of scene.delivery.entries()) {
        requireText(item.tone, `scene ${scene.id} delivery ${index} tone`);
        if (item.speed !== undefined && !(item.speed >= 0.7 && item.speed <= 1.2)) throw new Error(`scene ${scene.id} delivery ${index} speed must be 0.7–1.2`);
        if (item.pauseAfterMs !== undefined && (!Number.isInteger(item.pauseAfterMs) || item.pauseAfterMs < 0 || item.pauseAfterMs > 1200)) throw new Error(`scene ${scene.id} delivery ${index} pauseAfterMs must be 0–1200`);
        if (item.blendVoice !== undefined && !/^[a-z][a-z0-9_]{1,40}$/.test(item.blendVoice)) throw new Error(`scene ${scene.id} delivery ${index} blendVoice must be a Kokoro voice ID`);
        if (item.blendWeight !== undefined && (!item.blendVoice || !(item.blendWeight > 0 && item.blendWeight <= 0.35))) throw new Error(`scene ${scene.id} delivery ${index} blendWeight must be >0–0.35 with blendVoice`);
        if (item.blendVoice && item.blendWeight === undefined) throw new Error(`scene ${scene.id} delivery ${index} blendVoice needs blendWeight`);
        if (item.phonemes !== undefined && (typeof item.phonemes !== "string" || !item.phonemes.trim() || item.phonemes.length > 500 || /\[[^\]]+\]\(\//.test(item.phonemes))) throw new Error(`scene ${scene.id} delivery ${index} phonemes must be a full sequence`);
      }
    }
    for (const id of scene.claimIds) {
      if (!claimIds.has(id)) throw new Error(`scene ${scene.id} references unknown claim ${id}`);
      usedClaims.add(id);
    }
  }
  for (const claim of value.claims) if (claim.kind === "factual" && !usedClaims.has(claim.id)) throw new Error(`factual claim ${claim.id} is not mapped to a scene`);
  const words = value.scenes.map((scene) => scene.narration).join(" ").trim().split(/\s+/).filter(Boolean);
  const estimatedDurationSec = words.length * 60 / value.narrationWpm + value.pauseSeconds;
  if (estimatedDurationSec < 55 || estimatedDurationSec > 60) throw new Error(`estimated narration ${estimatedDurationSec.toFixed(1)} s falls outside 55–60 s; revise text or pace`);
  return { wordCount: words.length, estimatedDurationSec: Number(estimatedDurationSec.toFixed(1)), targetDurationSec: value.targetDurationSec, sceneCount: value.scenes.length, factualClaimCount: value.claims.filter((claim) => claim.kind === "factual").length };
}

export function toEpisodeScript(value: ScriptProposal): EpisodeScript {
  checkProposal(value);
  if (value.status !== "APPROVED") throw new Error("creator approval is required before Episode D script conversion");
  let sentenceIndex = 0;
  const beats = value.scenes.map((scene) => {
    const count = splitSentences(scene.narration).length;
    const sentenceIndexes = Array.from({ length: count }, () => sentenceIndex++);
    return { id: scene.id, kind: scene.kind, sentenceIndexes, spokenText: scene.narration, onScreenText: scene.onScreenText };
  });
  const direction = value.scenes.flatMap((scene) => Array.from({ length: splitSentences(scene.narration).length }, (_, index) => ({ tone: scene.delivery?.[index]?.tone ?? scene.emotionalTone, speed: scene.delivery?.[index]?.speed ?? 1, pauseAfterMs: scene.delivery?.[index]?.pauseAfterMs ?? 360, ...(scene.delivery?.[index]?.blendVoice ? { blendVoice: scene.delivery[index]!.blendVoice, blendWeight: scene.delivery[index]!.blendWeight } : {}), ...(scene.delivery?.[index]?.phonemes ? { phonemes: scene.delivery[index]!.phonemes } : {}) })));
  const script: EpisodeScript = { fixture: false, episodeId: value.episodeId, title: value.title, fps: 30, beats, narrationDirection: { sentences: direction } };
  validateScript(script);
  buildNarrationInput(script, []);
  return script;
}

const safe = (value: string) => value.replace(/</g, "&lt;").replace(/>/g, "&gt;");
function proposalMarkdownBody(value: ScriptProposal): string {
  const check = checkProposal(value);
  return `# ${safe(value.title)}\n\nStatus: **${value.status} — creator review ${value.status === "DRAFT" ? "pending" : "recorded"}**  \nTopic: ${safe(value.topic)}  \nAudience: ${safe(value.audience)}  \nAngle: ${safe(value.angle)}  \nStyle and tone: ${safe(value.storytellingStyle)}; ${safe(value.tone)}  \nHook: ${safe(value.hook)}  \nTakeaway: ${safe(value.takeaway)}  \nEstimated duration: **${check.estimatedDurationSec} s** (${check.wordCount} words at ${value.narrationWpm} WPM plus ${value.pauseSeconds} s pauses; target ${value.targetDurationSec} s). Actual runtime requires narration rendering.\n\n## Complete narration\n\n${value.scenes.map((scene) => safe(scene.narration)).join("\n\n")}\n\n## Scene-purpose suggestions for the video director\n\n${value.scenes.map((scene, i) => `### ${i + 1}. ${safe(scene.id)} — ${safe(scene.purpose)}\n\n- Narration: ${safe(scene.narration)}\n- Visual: ${safe(scene.visualIdea)}\n- Motion: ${safe(scene.motionIdea)}\n- Tone: ${safe(scene.emotionalTone)}\n- On-screen emphasis: ${safe(scene.emphasis ?? scene.onScreenText)}\n- Sound idea: ${safe(scene.soundIdea ?? "none")}\n- Claim IDs: ${scene.claimIds.join(", ") || "none"}`).join("\n\n")}\n\nThese are editorial suggestions, not Episode D storyboard fields. The director selects supported Remotion components after approval.\n\n## Claim notes\n\n${value.claims.length ? value.claims.map((claim) => `- **${safe(claim.id)}** (${claim.kind}): ${safe(claim.text)}. Sources: ${claim.sourceIds.join(", ") || "none"}.`).join("\n") : "No factual claims recorded; check the narration before approval."}\n\n## Sources\n\n${value.sources.length ? value.sources.map((source) => `- **${safe(source.id)}** (${source.role}): [${safe(source.title)}](${source.url}); published ${source.publishedAt ?? "unknown"}; event/data period ${safe(source.dataPeriod ?? source.eventAt ?? "unknown")}.`).join("\n") : "None supplied."}\n\nSource links and claim labels are research notes, not spoken narration. Confirm all factual assertions and creator wording before setting status to APPROVED.\n`;
}

export function proposalMarkdown(value: ScriptProposal): string {
  const notes = value.scenes.flatMap((scene) => (scene.delivery ?? []).map((item, index) => `- **${safe(scene.id)} sentence ${index + 1}:** ${safe(item.tone)}; Kokoro speed ${item.speed ?? 1}; pause after ${item.pauseAfterMs ?? 360} ms${item.blendVoice ? `; blend ${safe(item.blendVoice)} at ${Math.round((item.blendWeight ?? 0) * 100)}%` : ""}${item.phonemes ? "; full phoneme override for audition" : ""}.`));
  return `${proposalMarkdownBody(value)}\n## Narration delivery\n\n${notes.length ? notes.join("\n") : "Default Kokoro speed 1 and 360 ms inter-sentence pauses. Scene emotional tones are audition notes, not TTS emotion controls."}\n\nThe local renderer applies a minimum 320 ms gap between sentences, including after an explicitly shorter direction. Review the actual voice audition before approving pacing or emotion.\n`;
}

if (process.argv[1]?.endsWith("scriptProposal.ts")) {
  try {
    const index = process.argv.indexOf("--check") >= 0 ? process.argv.indexOf("--check") : process.argv.indexOf("--episode-script");
    if (index < 0 || !process.argv[index + 1]) throw new Error("usage: scriptProposal.ts --check <proposal.json> [--out <review.md>] | --episode-script <approved-proposal.json> --out <script.json>");
    const file = path.resolve(process.argv[index + 1]!);
    const value = JSON.parse(readFileSync(file, "utf8")) as ScriptProposal;
    const outIndex = process.argv.indexOf("--out");
    const output = outIndex >= 0 ? process.argv[outIndex + 1] : undefined;
    if (process.argv[index] === "--check") {
      const report = checkProposal(value);
      if (output) { const target = path.resolve(output); mkdirSync(path.dirname(target), { recursive: true }); writeFileSync(target, proposalMarkdown(value)); }
      console.log(JSON.stringify(report));
    } else {
      if (!output) throw new Error("--episode-script requires --out <script.json>");
      const target = path.resolve(output); mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, JSON.stringify(toEpisodeScript(value), null, 2) + "\n");
      console.log(`Wrote ${target}`);
    }
  } catch (error) { console.error(error); process.exitCode = 1; }
}
