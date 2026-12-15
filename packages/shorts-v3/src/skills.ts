import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

export const V3_REQUIRED_SECTIONS = ["mission", "inputs", "process", "outputs", "guardrails", "references"] as const;

export type SkillLintResult = {
  checked: number;
  errors: string[];
  warnings: string[];
};

type Frontmatter = {
  name?: string;
  description?: string;
  version?: string;
  v3?: boolean;
  state?: string;
  outputs?: string;
};

function frontmatter(raw: string): { data: Frontmatter; body: string } | null {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw);
  if (!match) return null;
  const data: Frontmatter = {};
  for (const line of match[1].split(/\r?\n/)) {
    const m = /^(\s*)([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!m) continue;
    const [, indent, key, value] = m;
    const clean = value.replace(/^["']|["']$/g, "").trim();
    if (key === "name") data.name = clean;
    if (key === "description") data.description = clean;
    if (key === "version") data.version = clean;
    if (key === "v3") data.v3 = clean === "true";
    if (key === "state") data.state = clean;
    if (key === "outputs") data.outputs = clean;
    if (key === "version" && indent) data.version = clean;
  }
  return { data, body: match[2] };
}

function sections(body: string): Set<string> {
  const found = new Set<string>();
  for (const line of body.split(/\r?\n/)) {
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (m) found.add(m[1].toLowerCase().replace(/[^a-z0-9]+/g, " ").trim());
  }
  return found;
}

async function exists(file: string): Promise<boolean> {
  try {
    return (await stat(file)).isFile();
  } catch {
    return false;
  }
}

export const SKILL_MAX_LINES = 200;

export async function lintSkills(repoRoot: string): Promise<SkillLintResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const listFile = path.join(repoRoot, "config", "skills.json");
  let names: string[] = [];
  try {
    const parsed = JSON.parse(await readFile(listFile, "utf8")) as { skills?: string[] };
    names = parsed.skills ?? [];
  } catch {
    return { checked: 0, errors: ["config/skills.json is missing or unreadable"], warnings };
  }
  if (names.length !== 13) errors.push(`config/skills.json must list exactly 13 skills (v3 set plus humour-punchup), found ${names.length}`);
  if (new Set(names).size !== names.length) errors.push("config/skills.json has duplicate skill names");

  for (const name of names) {
    const dir = path.join(repoRoot, "skills", name);
    const skillFile = path.join(dir, "SKILL.md");
    if (!(await exists(skillFile))) {
      errors.push(`${name}: SKILL.md is missing`);
      continue;
    }
    const raw = await readFile(skillFile, "utf8");
    const parsed = frontmatter(raw);
    if (!parsed) {
      errors.push(`${name}: frontmatter is missing`);
      continue;
    }
    const { data, body } = parsed;
    if (data.name !== name) errors.push(`${name}: frontmatter name must match the directory`);
    if (!data.description || data.description.length < 20) errors.push(`${name}: description must be at least 20 characters`);
    if (data.v3 !== true) errors.push(`${name}: metadata.v3 must be true`);
    if (!data.version || !data.version.startsWith("3.")) errors.push(`${name}: metadata.version must be 3.x`);
    if (!data.state) errors.push(`${name}: metadata.state is required`);
    if (!data.outputs) errors.push(`${name}: metadata.outputs is required`);
    if (body.trim().length < 200) errors.push(`${name}: SKILL.md body is too thin`);
    const lineCount = raw.split(/\r?\n/).length;
    if (lineCount > SKILL_MAX_LINES) errors.push(`${name}: SKILL.md has ${lineCount} lines (budget ${SKILL_MAX_LINES})`);

    const found = sections(body);
    for (const section of V3_REQUIRED_SECTIONS) {
      if (![...found].some((s) => s === section || s.startsWith(`${section} `))) {
        errors.push(`${name}: missing ## ${section} section`);
      }
    }
    if (/\b(TODO|TBD|FIXME)\b/.test(raw)) errors.push(`${name}: contains an unresolved TODO/TBD/FIXME`);

    for (const match of raw.matchAll(/(?:references|examples)\/[A-Za-z0-9._/-]+/g)) {
      const rel = match[0].replace(/[.,)]+$/, "");
      if (!(await exists(path.join(dir, rel)))) errors.push(`${name}: referenced file does not exist: ${rel}`);
    }

    try {
      const evalRaw = await readFile(path.join(dir, "eval-cases.json"), "utf8");
      const cases = JSON.parse(evalRaw) as Array<{ id?: string; input?: string; expect?: string }>;
      if (!Array.isArray(cases) || cases.length < 4) errors.push(`${name}: eval-cases.json needs at least 4 cases`);
      for (const [i, c] of (Array.isArray(cases) ? cases : []).entries()) {
        if (!c.id || !c.input || !c.expect) errors.push(`${name}: eval case ${i} needs id, input, and expect`);
      }
    } catch {
      errors.push(`${name}: eval-cases.json is missing or invalid JSON`);
    }

    for (const sub of ["references", "examples"]) {
      try {
        const entries = await readdir(path.join(dir, sub));
        if (entries.length === 0) warnings.push(`${name}: ${sub}/ is empty`);
      } catch {
        errors.push(`${name}: ${sub}/ directory is missing`);
      }
    }
  }
  return { checked: names.length, errors, warnings };
}
