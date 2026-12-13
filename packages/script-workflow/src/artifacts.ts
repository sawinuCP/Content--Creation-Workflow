import path from "node:path";
import type { CreativeBrief, ScriptVersion } from "@content-workflow/domain-schemas";
import { versionedName, writeFileAtomic } from "@content-workflow/local-storage";
import { loadProject, recordArtifact } from "@content-workflow/workflow-engine";
import { briefToMarkdown } from "./brief-md.js";
import { appendRevision } from "./revisions.js";

export async function saveBrief(projectRoot: string, brief: CreativeBrief): Promise<CreativeBrief> {
  const record = await loadProject(projectRoot);
  brief.schemaVersion = "1.0";
  brief.version = (record.currentArtifacts.brief?.version ?? 0) + 1;
  const rel = `brief/${versionedName("brief", brief.version)}`;
  const json = `${JSON.stringify(brief, null, 2)}\n`;
  await writeFileAtomic(path.join(projectRoot, rel), json);
  await writeFileAtomic(path.join(projectRoot, rel.replace(/\.json$/, ".md")), briefToMarkdown(brief));
  await recordArtifact(projectRoot, "brief", rel, brief.version, json);
  return brief;
}

export async function saveScript(
  projectRoot: string,
  script: ScriptVersion,
  comment?: string,
): Promise<ScriptVersion> {
  const record = await loadProject(projectRoot);
  script.schemaVersion = "1.0";
  script.version = (record.currentArtifacts.script?.version ?? 0) + 1;
  const rel = `script/${versionedName("script", script.version)}`;
  const json = `${JSON.stringify(script, null, 2)}\n`;
  await writeFileAtomic(path.join(projectRoot, rel), json);
  await recordArtifact(projectRoot, "script", rel, script.version, json);
  if (comment) {
    await appendRevision(projectRoot, {
      at: new Date().toISOString(),
      artifactKind: "script",
      version: script.version,
      comment,
    });
  }
  return script;
}
