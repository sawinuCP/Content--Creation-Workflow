import path from "node:path";
import { mkdir } from "node:fs/promises";
import { sha256Buffer, writeJsonAtomic } from "./atomic.js";
import type { CreativeBrief, ProjectRecord } from "@content-workflow/domain-schemas";

export const PROJECT_SUBDIRS = [
  "brief",
  "research",
  "script",
  "narration",
  "captions",
  "storyboard",
  "assets/source",
  "assets/normalized",
  "audio/music",
  "audio/sfx",
  "audio/mix",
  "manifests",
  "previews",
  "output",
  "render-jobs",
  "logs",
  "temp",
] as const;

export function projectDir(root: string, projectId: string): string {
  return path.join(root, "projects", projectId);
}

export async function createProjectLayout(projectRoot: string): Promise<void> {
  for (const dir of PROJECT_SUBDIRS) {
    await mkdir(path.join(projectRoot, ...dir.split("/")), { recursive: true });
  }
}

export function versionedName(kind: string, version: number, ext = "json"): string {
  return `${kind}-v${String(version).padStart(3, "0")}.${ext}`;
}

export async function writeInitialProject(opts: {
  root: string;
  projectId: string;
  title: string;
  factual: boolean;
  language?: string;
  locale?: string;
}): Promise<{ projectRoot: string; record: ProjectRecord; brief: CreativeBrief }> {
  const projectRoot = projectDir(opts.root, opts.projectId);
  await createProjectLayout(projectRoot);
  const now = new Date().toISOString();
  const brief: CreativeBrief = {
    schemaVersion: "1.0",
    version: 1,
    idea: opts.title,
    message: "",
    audience: "",
    objective: "",
    cta: "",
    targetDurationMs: 60000,
    language: opts.language ?? "en",
    locale: opts.locale ?? "en-US",
    factual: opts.factual,
    tone: "",
    pace: "medium",
    visualStyle: "",
    narrationVoice: "af_heart",
    sourceMaterial: "",
    availableLocalMedia: [],
    exclusions: [],
  };
  const briefRel = `brief/${versionedName("brief", 1)}`;
  const briefJson = `${JSON.stringify(brief, null, 2)}\n`;
  const sha = sha256Buffer(briefJson);
  await writeJsonAtomic(path.join(projectRoot, "brief", versionedName("brief", 1)), brief);
  const record: ProjectRecord = {
    schemaVersion: "1.0",
    projectId: opts.projectId,
    title: opts.title,
    state: "BRIEF_DRAFT",
    createdAt: now,
    updatedAt: now,
    language: brief.language,
    locale: brief.locale,
    factual: opts.factual,
    currentArtifacts: {
      brief: { kind: "brief", path: briefRel, sha256: sha, version: 1 },
    },
    approvals: [],
  };
  await writeJsonAtomic(path.join(projectRoot, "project.json"), record);
  await writeJsonAtomic(path.join(projectRoot, "project.json.bak"), record);
  return { projectRoot, record, brief };
}
