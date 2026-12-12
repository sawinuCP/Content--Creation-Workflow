import { readFile } from "node:fs/promises";
import path from "node:path";
import { repoRootFromHere } from "./config.js";
import { loadFeatureFlags } from "./flags.js";

export type LanguagePack = {
  id: string;
  label: string;
  ttsEngine: string;
  benchmarked: boolean;
  captionFont: string;
};

export async function loadLanguagePacks(): Promise<LanguagePack[]> {
  const raw = JSON.parse(await readFile(path.join(repoRootFromHere(), "config", "languages.json"), "utf8")) as {
    languages: LanguagePack[];
  };
  return raw.languages;
}

export async function assertLanguageAllowed(id: string): Promise<LanguagePack> {
  const packs = await loadLanguagePacks();
  const lang = packs.find((p) => p.id === id || id.startsWith(p.id));
  if (!lang) throw new Error(`UNSUPPORTED_LANGUAGE:${id}`);
  if (!lang.benchmarked && !(await loadFeatureFlags()).experimentalLanguages) {
    throw new Error(`LANGUAGE_NOT_BENCHMARKED:${lang.id}`);
  }
  return lang;
}
