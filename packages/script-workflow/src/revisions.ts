import { appendFile, mkdir, readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { RevisionComment, ScriptVersion } from "@content-workflow/domain-schemas";

export async function appendRevision(projectRoot: string, comment: RevisionComment): Promise<void> {
  const dir = path.join(projectRoot, "script");
  await mkdir(dir, { recursive: true });
  await appendFile(path.join(dir, "revisions.jsonl"), `${JSON.stringify(comment)}\n`, "utf8");
}

export async function listRevisions(projectRoot: string): Promise<RevisionComment[]> {
  try {
    const raw = await readFile(path.join(projectRoot, "script", "revisions.jsonl"), "utf8");
    return raw
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as RevisionComment);
  } catch {
    return [];
  }
}

export async function listScriptVersions(projectRoot: string): Promise<Array<{ path: string; version: number; title: string }>> {
  try {
    const dir = path.join(projectRoot, "script");
    const names = (await readdir(dir)).filter((n) => /^script-v\d+\.json$/.test(n)).sort();
    const out = [];
    for (const name of names) {
      const script = JSON.parse(await readFile(path.join(dir, name), "utf8")) as ScriptVersion;
      out.push({ path: `script/${name}`, version: script.version, title: script.treatmentTitle });
    }
    return out;
  } catch {
    return [];
  }
}
