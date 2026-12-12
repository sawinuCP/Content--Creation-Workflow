import { readFile } from "node:fs/promises";
import path from "node:path";
import { loadFeatureFlags, repoRootFromHere } from "@content-workflow/local-storage";

export type VisualTemplate = {
  id: string;
  captionStyle: string;
  motion: string;
  fit: "cover" | "contain";
  transitionOut: "cut" | "dissolve";
  experimental?: boolean;
};

export async function loadTemplates(): Promise<VisualTemplate[]> {
  const raw = JSON.parse(await readFile(path.join(repoRootFromHere(), "config", "templates.json"), "utf8")) as {
    templates: VisualTemplate[];
  };
  const allowExtra = (await loadFeatureFlags()).extraTemplates;
  return raw.templates.filter((t) => !t.experimental || allowExtra);
}

export async function getTemplate(id: string): Promise<VisualTemplate> {
  const templates = await loadTemplates();
  const found = templates.find((t) => t.id === id);
  if (!found) throw new Error(`Unknown template: ${id}`);
  return found;
}
