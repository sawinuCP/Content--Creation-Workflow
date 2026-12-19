/** Optional real-footage backgrounds for mock ideas: `npm run make -- --dry --idea "..." --stock` (needs PIXABAY_API_KEY). */
import path from "node:path";
import { fetchForScene } from "./pixabay.js";
import type { TopicFamily } from "./mockIdea.js";

export interface StockRequest { sceneId: string; query: string }

const QUERIES: Record<TopicFamily, [string, string]> = {
  layoffs: ["office employees meeting", "man reading document desk"],
  pay: ["business meeting negotiation", "calculator desk finances"],
  ai: ["artificial intelligence computer", "team working laptop office"],
  jobs: ["job interview office", "office team working"],
  general: ["office workers", "city business people"],
};

/** Two scenes get footage: the second beat (sets the scene) and the fourth (the turn). The hook and the call-to-action stay graphic. */
export function stockRequests(family: TopicFamily): StockRequest[] {
  const [a, b] = QUERIES[family];
  return [{ sceneId: "s1", query: a }, { sceneId: "s3", query: b }];
}

/** Fail-soft: a missing key, no network or no match leaves the plain illustrated scene in place and returns the reasons. */
export async function applyStock(root: string, episodeDir: string, family: TopicFamily, fetchFn?: typeof fetch): Promise<{ applied: string[]; skipped: string[] }> {
  const applied: string[] = [];
  const skipped: string[] = [];
  for (const { sceneId, query } of stockRequests(family)) {
    try {
      const p = await fetchForScene({ root, episodeDir: path.resolve(episodeDir), sceneId, query, video: true, minSeconds: 9, apply: true, ...(fetchFn ? { fetchFn } : {}) });
      applied.push(`${sceneId}: ${p.attribution}`);
    } catch (e) {
      skipped.push(`${sceneId}: ${(e as Error).message}`);
    }
  }
  return { applied, skipped };
}
