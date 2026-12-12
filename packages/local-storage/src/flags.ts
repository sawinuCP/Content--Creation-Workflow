import { readFile } from "node:fs/promises";
import path from "node:path";
import { repoRootFromHere } from "./config.js";

export type FeatureFlags = {
  openVoiceV2: boolean;
  assetCatalog: boolean;
  extraTemplates: boolean;
  storyboardHaikuAb: boolean;
  batchApi: boolean;
  experimentalLanguages: boolean;
  remotionRenderer: boolean;
};

const ENV_MAP: Record<keyof FeatureFlags, string> = {
  openVoiceV2: "CONTENT_WORKFLOW_OPENVOICE",
  assetCatalog: "CONTENT_WORKFLOW_ASSET_CATALOG",
  extraTemplates: "CONTENT_WORKFLOW_EXTRA_TEMPLATES",
  storyboardHaikuAb: "CONTENT_WORKFLOW_STORYBOARD_HAIKU",
  batchApi: "CONTENT_WORKFLOW_BATCH",
  experimentalLanguages: "CONTENT_WORKFLOW_LANG_EXPERIMENTAL",
  remotionRenderer: "CONTENT_WORKFLOW_REMOTION",
};

const DEFAULTS: FeatureFlags = {
  openVoiceV2: false,
  assetCatalog: false,
  extraTemplates: false,
  storyboardHaikuAb: false,
  batchApi: false,
  experimentalLanguages: false,
  remotionRenderer: false,
};

export async function loadFeatureFlags(): Promise<FeatureFlags> {
  let file = { ...DEFAULTS };
  try {
    const raw = JSON.parse(await readFile(path.join(repoRootFromHere(), "config", "feature-flags.json"), "utf8")) as Partial<FeatureFlags>;
    file = { ...DEFAULTS, ...raw };
  } catch {
    file = { ...DEFAULTS };
  }
  const out = { ...file };
  for (const key of Object.keys(ENV_MAP) as (keyof FeatureFlags)[]) {
    const env = process.env[ENV_MAP[key]];
    if (env === "1") out[key] = true;
    if (env === "0") out[key] = false;
  }
  return out;
}

export function flagFromEnv(name: keyof FeatureFlags): boolean {
  const env = process.env[ENV_MAP[name]];
  if (env === "1") return true;
  if (env === "0") return false;
  return DEFAULTS[name];
}
