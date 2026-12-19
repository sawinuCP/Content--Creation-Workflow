/** Metadata-only routing for the coding-agent path. Never executes a skill or a tool. */
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseFrontmatter } from "@content-workflow/skill-loader";

export type AgentIntent = "discover_topics" | "write_script" | "revise_script" | "create_video" | "revise_video" | "improve_animation" | "fix_render" | "publish_handoff";
export const INTENTS: AgentIntent[] = ["discover_topics", "write_script", "revise_script", "create_video", "revise_video", "improve_animation", "fix_render", "publish_handoff"];

interface RegistryOverride {
  id: string; intents: AgentIntent[]; tasks: string[]; triggers: string[]; inputs: string[]; outputs: string[];
  dependencies: string[]; conflicts: string[]; tools: string[]; context: string; approval: string; status: "ready" | "reference-only";
}
export interface SkillRecord extends RegistryOverride {
  name: string; description: string; file: string; origin: "agent" | "legacy-v3"; version: string; compatible: string[];
}
export interface RouteResult {
  intent: AgentIntent | "unclassified"; skills: Array<{ id: string; file: string; reason: string; context: string; approval: string }>;
  skipped: string[]; note: string;
}

export async function loadAgentSkillRegistry(root = process.cwd()): Promise<SkillRecord[]> {
  const config = JSON.parse(await readFile(path.join(root, "config", "agent-skill-registry.json"), "utf8")) as { schemaVersion: string; skills: RegistryOverride[] };
  if (config.schemaVersion !== "1.0" || !Array.isArray(config.skills)) throw new Error("agent skill registry must use schemaVersion 1.0");
  const overrides = new Map(config.skills.map((skill) => [skill.id, skill]));
  if (overrides.size !== config.skills.length) throw new Error("duplicate agent skill registry id");
  const found: SkillRecord[] = [];
  for (const [folder, origin] of [[".agents/skills", "agent"], ["skills", "legacy-v3"]] as const) {
    for (const entry of await readdir(path.join(root, folder), { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const rel = `${folder}/${entry.name}/SKILL.md`;
      const raw = await readFile(path.join(root, rel), "utf8");
      const { data } = parseFrontmatter(raw);
      const id = data.name;
      if (found.some((item) => item.id === id)) throw new Error(`duplicate discovered skill ${id}`);
      const detail = overrides.get(id);
      found.push({
        id, name: data.name, description: data.description, file: rel, origin,
        version: data.metadata?.version ?? "unversioned", compatible: [],
        intents: detail?.intents ?? [], tasks: detail?.tasks ?? [], triggers: detail?.triggers ?? [],
        inputs: detail?.inputs ?? [], outputs: detail?.outputs ?? [], dependencies: detail?.dependencies ?? [],
        conflicts: detail?.conflicts ?? [], tools: detail?.tools ?? [],
        context: detail?.context ?? "Load SKILL.md only when selected for a specific task",
        approval: detail?.approval ?? "see skill instructions", status: detail?.status ?? "reference-only",
      });
    }
  }
  const ids = new Set(found.map((item) => item.id));
  for (const id of overrides.keys()) if (!ids.has(id)) throw new Error(`registered skill ${id} has no SKILL.md`);
  for (const skill of found) {
    for (const dep of skill.dependencies) if (!ids.has(dep)) throw new Error(`${skill.id}: missing dependency ${dep}`);
    for (const conflict of skill.conflicts) if (!ids.has(conflict)) throw new Error(`${skill.id}: unknown conflict ${conflict}`);
    skill.compatible = found.filter((other) => other.id !== skill.id && !skill.conflicts.includes(other.id) && !other.conflicts.includes(skill.id)).map((other) => other.id);
  }
  return found.sort((a, b) => a.id.localeCompare(b.id));
}

/** Conservative classifier: ambiguous requests return no route for agent judgment. */
export function classifyAgentIntent(request: string): AgentIntent | "unclassified" {
  const q = request.toLowerCase();
  if (/trend|topic ideas|video ideas|latest news|what should (i|we) cover/.test(q)) return "discover_topics";
  if (/publish|upload|youtube handoff/.test(q)) return "publish_handoff";
  if (/render error|render fail|debug.*render|fix.*render/.test(q)) return "fix_render";
  if (/(change|revise|edit|improve).*(video|mp4|shot)/.test(q)) return "revise_video";
  if (/animation|motion graphic|more cinematic|visual design/.test(q) && !/(create|make|generate).*(video|mp4)/.test(q)) return "improve_animation";
  if (/(rewrite|improve|edit).*(script|narration)/.test(q)) return "revise_script";
  if (/(write|draft|create|generate).*(script|narration)/.test(q) && !/(mp4|render|video from)/.test(q)) return "write_script";
  if (/(create|make|generate|render).*(video|mp4|short)|video from.*script|script to.*mp4/.test(q)) return "create_video";
  return "unclassified";
}

const EXECUTION_ORDER = ["trending-topic-discovery", "expert-short-scriptwriter", "professional-video-production", "professional-video-graphic-design", "remotion-best-practices", "youtube-publishing-handoff"];

export function routeAgentSkills(registry: SkillRecord[], intent: AgentIntent | "unclassified"): RouteResult {
  if (intent === "unclassified") return { intent, skills: [], skipped: registry.map((s) => s.id), note: "No confident metadata route; the agent should inspect the request and select a skill explicitly if useful." };
  const byId = new Map(registry.map((skill) => [skill.id, skill]));
  const selected = new Set<string>();
  const visiting = new Set<string>();
  const add = (id: string) => {
    if (visiting.has(id)) throw new Error(`circular skill dependency at ${id}`);
    if (selected.has(id)) return;
    const skill = byId.get(id);
    if (!skill) throw new Error(`missing skill ${id}`);
    visiting.add(id);
    for (const dep of skill.dependencies) add(dep);
    visiting.delete(id);
    selected.add(id);
  };
  for (const skill of registry) if (skill.status === "ready" && skill.intents.includes(intent)) add(skill.id);
  for (const id of selected) {
    const skill = byId.get(id)!;
    for (const conflict of skill.conflicts) if (selected.has(conflict)) throw new Error(`skill conflict: ${id} and ${conflict}`);
  }
  const ordered = [...selected].sort((a, b) => EXECUTION_ORDER.indexOf(a) - EXECUTION_ORDER.indexOf(b));
  return {
    intent,
    skills: ordered.map((id) => ({ id, file: byId.get(id)!.file, reason: byId.get(id)!.intents.includes(intent) ? `supports ${intent}` : "required dependency", context: byId.get(id)!.context, approval: byId.get(id)!.approval })),
    skipped: registry.filter((skill) => !selected.has(skill.id)).map((skill) => skill.id),
    note: "Metadata route only. Load selected SKILL.md files when their stage begins; the agent still verifies intent, user constraints and output contracts.",
  };
}

/** Called at a stage boundary, after the metadata route has been reviewed. */
export async function loadSelectedSkillInstructions(root: string, route: RouteResult, ids: string[]): Promise<Array<{ id: string; content: string }>> {
  const selected = new Map(route.skills.map((skill) => [skill.id, skill]));
  if (new Set(ids).size !== ids.length) throw new Error("duplicate skill load");
  return Promise.all(ids.map(async (id) => {
    const skill = selected.get(id);
    if (!skill) throw new Error(`skill ${id} is outside selected route`);
    return { id, content: await readFile(path.join(root, skill.file), "utf8") };
  }));
}

async function main(): Promise<void> {
  const registry = await loadAgentSkillRegistry();
  const args = process.argv.slice(2);
  const list = args.includes("--list");
  const index = args.indexOf("--intent");
  const requestIndex = args.indexOf("--request");
  const explicit = index >= 0 ? args[index + 1] : undefined;
  if (explicit && !INTENTS.includes(explicit as AgentIntent)) throw new Error(`unknown intent ${explicit}`);
  const intent = explicit as AgentIntent | undefined ?? (requestIndex >= 0 ? classifyAgentIntent(args[requestIndex + 1] ?? "") : "unclassified");
  const result = list ? registry : routeAgentSkills(registry, intent);
  const json = `${JSON.stringify(result, null, 2)}\n`;
  const outIndex = args.indexOf("--out");
  if (outIndex >= 0) {
    const out = args[outIndex + 1];
    if (!out) throw new Error("--out needs a file path");
    await writeFile(path.resolve(out), json);
  }
  process.stdout.write(json);
}

if (process.argv[1] && /agentSkillRouter\.[cm]?[jt]s$/.test(process.argv[1])) {
  void main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
