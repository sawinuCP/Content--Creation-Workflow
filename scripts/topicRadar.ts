/** Public, key-free signals for an agent's current-topic shortlist. Headlines are leads, not verified facts. */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export type TopicArea = "ai" | "tech" | "jobs" | "world" | "science" | "life" | "social";
export type TopicSource = "Google Trends" | "GDELT" | "Hacker News" | "BLS" | "BBC World" | "BBC Business" | "BBC Technology" | "BBC Science" | "BBC Health" | "Ars Technica";
export interface TopicLead {
  title: string; url: string; source: TopicSource; publishedAt?: string;
  area: TopicArea; signal?: string; score: number;
}
export interface RadarOptions { area?: TopicArea | "all"; region?: string; hours?: number; limit?: number; includeGdelt?: boolean; now?: Date; fetchFn?: typeof fetch }
export interface RadarResult { fetchedAt: string; region: string; hours: number; leads: TopicLead[]; errors: string[] }

const gdeltQueries: Record<TopicArea, string> = {
  ai: '"artificial intelligence" OR "AI model" OR "AI regulation"',
  tech: 'technology OR cybersecurity OR software',
  jobs: '"job market" OR layoffs OR hiring OR wages',
  world: '"world news" OR election OR economy OR climate',
  science: '"scientific discovery" OR space OR research',
  life: '"cost of living" OR health OR lifestyle',
  social: '"social media" OR "public debate" OR culture',
};

function clean(value: string): string {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n))).replace(/\s+/g, " ").trim();
}
function tag(xml: string, name: string): string {
  const match = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i"));
  return match ? clean(match[1]!) : "";
}
function validUrl(value: string): string | undefined {
  try { const url = new URL(value); return url.protocol === "https:" ? url.toString() : undefined; } catch { return undefined; }
}
function iso(value: string | number | undefined): string | undefined {
  if (value === undefined || value === "") return undefined;
  const date = new Date(typeof value === "number" ? value * 1000 : value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}
function areaOf(text: string): TopicArea {
  if (/\b(job|employment|layoff|hiring|wage|salary|labor|labour|unemployment)\b/i.test(text)) return "jobs";
  if (/\b(ai|artificial intelligence|openai|anthropic|llm|machine learning|mistral|nvidia|gemini|claude|gpt)\b/i.test(text)) return "ai";
  if (/\b(science|scientist|research|discovery|space|astronomy|physics|biology|archaeology)\b/i.test(text)) return "science";
  if (/\b(health|housing|rent|food|grocery|family|commute|consumer|lifestyle|living cost)\b/i.test(text)) return "life";
  if (/\b(social|viral|meme|culture|community|relationship|generational|debate|tiktok|reddit)\b/i.test(text)) return "social";
  if (/\b(software|chip|cyber|technology|tech|startup|computer|internet)\b/i.test(text)) return "tech";
  return "world";
}
function parseRss(xml: string, source: TopicSource, area?: TopicArea): TopicLead[] {
  return [...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].flatMap((match) => {
    const item = match[1]!;
    const title = tag(item, "title");
    const url = validUrl(tag(item, "link"));
    if (!title || !url || (source === "BLS" && /latest numbers|principal federal economic indicators/i.test(title))) return [];
    const traffic = tag(item, "ht:approx_traffic");
    return [{ title, url, source, area: area ?? areaOf(title), publishedAt: iso(tag(item, "pubDate")),
      signal: source === "Google Trends" ? (traffic ? `Google Trends approximate search volume: ${traffic}` : "Google Trends rising search") : source === "BLS" ? "Official U.S. labor release" : "Recent publisher coverage",
      score: source === "Google Trends" ? 75 : source === "BLS" ? 70 : 60 }];
  });
}
async function getText(url: string, fetchFn: typeof fetch): Promise<string> {
  const response = await fetchFn(url, { signal: AbortSignal.timeout(12000), headers: { "User-Agent": "ContentWorkflowTopicRadar/1.0 (editorial research)" } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const text = await response.text();
  if (text.length > 5_000_000) throw new Error("Response too large");
  return text;
}
async function gdelt(area: TopicArea, hours: number, fetchFn: typeof fetch): Promise<TopicLead[]> {
  const url = new URL("https://api.gdeltproject.org/api/v2/doc/doc");
  url.searchParams.set("query", gdeltQueries[area]); url.searchParams.set("mode", "artlist");
  url.searchParams.set("format", "json"); url.searchParams.set("timespan", `${hours}h`); url.searchParams.set("maxrecords", "25");
  const data = JSON.parse(await getText(url.toString(), fetchFn)) as { articles?: Array<{ title?: string; url?: string; seendate?: string; domain?: string }> };
  return (data.articles ?? []).flatMap((article) => {
    const link = validUrl(article.url ?? "");
    if (!article.title || !link) return [];
    const rawDate = article.seendate?.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/, "$1-$2-$3T$4:$5:$6Z");
    return [{ title: clean(article.title), url: link, source: "GDELT" as const, area,
      publishedAt: iso(rawDate), signal: `News coverage indexed by GDELT${article.domain ? ` (${article.domain})` : ""}`, score: 55 }];
  });
}
async function hackerNews(fetchFn: typeof fetch): Promise<TopicLead[]> {
  const ids = JSON.parse(await getText("https://hacker-news.firebaseio.com/v0/topstories.json", fetchFn)) as number[];
  const stories = await Promise.all(ids.slice(0, 20).map(async (id) => {
    try { return JSON.parse(await getText(`https://hacker-news.firebaseio.com/v0/item/${id}.json`, fetchFn)) as { title?: string; url?: string; time?: number; score?: number; dead?: boolean; deleted?: boolean; type?: string }; }
    catch { return null; }
  }));
  return stories.flatMap((story) => {
    const url = validUrl(story?.url ?? "");
    if (!story?.title || !url || story.dead || story.deleted || story.type !== "story" || areaOf(story.title) === "world") return [];
    return [{ title: clean(story.title), url, source: "Hacker News" as const, area: areaOf(story.title),
      publishedAt: iso(story.time), signal: `Hacker News discussion (${story.score ?? 0} points)`, score: 50 + Math.min(25, Math.floor((story.score ?? 0) / 20)) }];
  });
}
export async function collectTopicRadar(options: RadarOptions = {}): Promise<RadarResult> {
  const area = options.area ?? "all"; const region = (options.region ?? "US").toUpperCase();
  const hours = options.hours ?? 48; const limit = options.limit ?? 12;
  if (!["all", "ai", "tech", "jobs", "world", "science", "life", "social"].includes(area)) throw new Error("area must be all, ai, tech, jobs, world, science, life, or social");
  if (!/^[A-Z]{2}$/.test(region)) throw new Error("region must be a two-letter country code");
  if (!Number.isInteger(hours) || hours < 4 || hours > 168) throw new Error("hours must be 4–168");
  if (!Number.isInteger(limit) || limit < 1 || limit > 30) throw new Error("limit must be 1–30");
  const now = options.now ?? new Date(); const fetchFn = options.fetchFn ?? fetch;
  const errors: string[] = []; const groups: TopicLead[][] = [];
  const sources: Array<[string, () => Promise<TopicLead[]>]> = [
    ["Google Trends", async () => parseRss(await getText(`https://trends.google.com/trending/rss?geo=${region}`, fetchFn), "Google Trends")],
    ["Hacker News", () => hackerNews(fetchFn)],
    ["BLS", async () => parseRss(await getText("https://www.bls.gov/feed/bls_latest.rss", fetchFn), "BLS", "jobs")],
    ["BBC World", async () => parseRss(await getText("https://feeds.bbci.co.uk/news/world/rss.xml", fetchFn), "BBC World", "world")],
    ["BBC Business", async () => parseRss(await getText("https://feeds.bbci.co.uk/news/business/rss.xml", fetchFn), "BBC Business")],
    ["BBC Technology", async () => parseRss(await getText("https://feeds.bbci.co.uk/news/technology/rss.xml", fetchFn), "BBC Technology", "tech")],
    ["BBC Science", async () => parseRss(await getText("https://feeds.bbci.co.uk/news/science_and_environment/rss.xml", fetchFn), "BBC Science", "science")],
    ["BBC Health", async () => parseRss(await getText("https://feeds.bbci.co.uk/news/health/rss.xml", fetchFn), "BBC Health", "life")],
    ["Ars Technica", async () => parseRss(await getText("https://feeds.arstechnica.com/arstechnica/index", fetchFn), "Ars Technica", "tech")],
    ...((options.includeGdelt ? ["ai", "tech", "jobs", "world", "science", "life", "social"] : []) as TopicArea[]).filter((item) => area === "all" || item === area)
      .map((item): [string, () => Promise<TopicLead[]>] => [`GDELT ${item}`, () => gdelt(item, hours, fetchFn)]),
  ];
  const usefulFor: Record<TopicArea, string[]> = {
    ai: ["Google Trends", "Hacker News", "BBC Technology", "Ars Technica"],
    tech: ["Google Trends", "Hacker News", "BBC Technology", "Ars Technica"],
    jobs: ["Google Trends", "BLS", "BBC Business"],
    world: ["Google Trends", "BBC World", "BBC Business"],
    science: ["Google Trends", "BBC Science"],
    life: ["Google Trends", "BBC Health", "BBC Business"],
    social: ["Google Trends"],
  };
  const activeSources = area === "all" ? sources : sources.filter(([name]) => usefulFor[area].includes(name) || name === `GDELT ${area}`);
  const settled = await Promise.allSettled(activeSources.map(([, run]) => run()));
  settled.forEach((result, index) => result.status === "fulfilled" ? groups.push(result.value) : errors.push(`${activeSources[index]![0]}: ${String(result.reason instanceof Error ? result.reason.message : result.reason)}`));
  if (groups.length === 0) throw new Error(`All topic sources failed: ${errors.join("; ")}`);
  const cutoff = now.getTime() - hours * 3600_000;
  const seen = new Set<string>();
  const perSource = new Map<TopicSource, number>();
  const candidates = groups.flat().filter((lead) => (area === "all" || lead.area === area) && Boolean(lead.publishedAt) && new Date(lead.publishedAt!).getTime() >= cutoff)
    .sort((a, b) => b.score - a.score || (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))
    .filter((lead) => { const key = lead.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); const cap = lead.source === "Google Trends" ? (area === "all" ? Math.min(8, Math.ceil(limit / 2)) : 3) : 3; if (seen.has(key) || (perSource.get(lead.source) ?? 0) >= cap) return false; seen.add(key); perSource.set(lead.source, (perSource.get(lead.source) ?? 0) + 1); return true; })
  const areaCounts = new Map<TopicArea, number>();
  const areaCap = Math.max(2, Math.ceil(limit / 3));
  const diverse = candidates.filter((lead) => {
    if (area !== "all") return true;
    const count = areaCounts.get(lead.area) ?? 0;
    if (count >= areaCap) return false;
    areaCounts.set(lead.area, count + 1);
    return true;
  }).slice(0, limit);
  const selected = new Set(diverse);
  const leads = [...diverse, ...candidates.filter((lead) => !selected.has(lead))].slice(0, limit);
  return { fetchedAt: now.toISOString(), region, hours, leads, errors };
}
export function radarMarkdown(result: RadarResult): string {
  const safe = (s: string) => s.replace(/\|/g, "\\|").replace(/[\r\n]/g, " ");
  return `# Current topic leads\n\nFetched: ${result.fetchedAt}  \nGoogle Trends search region: ${result.region} (publisher feeds may cover other regions)  \nLookback: ${result.hours} hours\n\nThese are **research leads**, not verified facts or a promise of virality. Check publication and event dates, open original reporting, and corroborate claims before writing a script.\n\n| # | Topic lead | Signal | Seen/published | Source |\n| --- | --- | --- | --- | --- |\n${result.leads.map((lead, i) => `| ${i + 1} | [${safe(lead.title).replace(/\]/g, "\\]")}](${lead.url}) | ${safe(lead.signal ?? lead.area)} | ${lead.publishedAt ?? "unknown"} | ${lead.source} |`).join("\n")}\n\n${result.errors.length ? `Source errors: ${result.errors.map(safe).join("; ")}\n\n` : ""}Next: choose 2–3 leads, use web search for independent reporting and the relevant primary source, then prepare a dated idea brief with angle, audience value, evidence links, uncertainties, and a proposed 55–60 second story. Seek creator review before drafting final narration.\n`;
}
if (process.argv[1]?.endsWith("topicRadar.ts")) {
  const arg = (name: string): string | undefined => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? undefined : process.argv[i + 1]; };
  collectTopicRadar({ area: arg("area") as RadarOptions["area"], region: arg("region"), hours: arg("hours") ? Number(arg("hours")) : undefined, limit: arg("limit") ? Number(arg("limit")) : undefined, includeGdelt: process.argv.includes("--gdelt") })
    .then((result) => { const day = result.fetchedAt.slice(0, 10); const output = path.resolve(arg("out") ?? path.join("latest news", day, "topic-radar.md")); mkdirSync(path.dirname(output), { recursive: true }); writeFileSync(output, radarMarkdown(result)); console.log(`Wrote ${output}: ${result.leads.length} leads, ${result.errors.length} source errors`); })
    .catch((error) => { console.error(error); process.exit(1); });
}
