export type SkillFrontmatter = {
  name: string;
  description: string;
  compatibility?: string;
  metadata?: { version?: string };
};

export function parseFrontmatter(markdown: string): { data: SkillFrontmatter; body: string } {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    throw new Error("SKILL.md must start with YAML frontmatter");
  }
  const data: Record<string, unknown> = {};
  let currentObject: string | undefined;
  let nested: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const obj = line.match(/^([A-Za-z0-9_-]+):\s*$/);
    if (obj) {
      currentObject = obj[1];
      nested = {};
      data[currentObject] = nested;
      continue;
    }
    const nestedPair = line.match(/^\s{2}([A-Za-z0-9_-]+):\s*(.+)$/);
    if (nestedPair && currentObject) {
      nested[nestedPair[1]] = unquote(nestedPair[2]);
      continue;
    }
    currentObject = undefined;
    const pair = line.match(/^([A-Za-z0-9_-]+):\s*(.+)$/);
    if (!pair) continue;
    data[pair[1]] = unquote(pair[2]);
  }
  if (typeof data.name !== "string" || typeof data.description !== "string") {
    throw new Error("SKILL.md frontmatter requires name and description");
  }
  return { data: data as SkillFrontmatter, body: match[2].trim() };
}

function unquote(value: string): string {
  const v = value.trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1);
  }
  return v;
}
