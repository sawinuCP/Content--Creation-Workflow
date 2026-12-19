import { describe, expect, it } from "vitest";
import { collectTopicRadar, radarMarkdown } from "./topicRadar.js";

const now = new Date("2026-12-18T12:00:00Z");
const rss = (title: string, url: string, date = "Fri, 18 Dec 2026 10:00:00 GMT") => `<rss><channel><item><title><![CDATA[${title}]]></title><link>${url.replaceAll("&", "&amp;")}</link><pubDate>${date}</pubDate><ht:approx_traffic>100K+</ht:approx_traffic></item></channel></rss>`;

describe("topic radar", () => {
  it("combines current search, news, discussion and primary-source leads without declaring facts verified", async () => {
    const fetchFn = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("trends.google.com")) return new Response(rss("AI jobs search spike", "https://trends.google.com/trending/x"));
      if (url.includes("bls.gov")) return new Response(rss("Employment Situation release", "https://www.bls.gov/news.release/empsit.htm"));
      if (url.includes("bbci.co.uk") || url.includes("arstechnica.com")) return new Response(rss("Technology update", "https://example.com/technology"));
      if (url.endsWith("topstories.json")) return new Response(JSON.stringify([123]));
      if (url.includes("/item/123.json")) return new Response(JSON.stringify({ title: "New AI chip", url: "https://example.com/chip", time: 1797591600, score: 200, type: "story" }));
      if (url.includes("gdeltproject")) return new Response(JSON.stringify({ articles: [{ title: "AI hiring update", url: "https://example.com/hiring", seendate: "20261218T110000Z", domain: "example.com" }] }));
      throw new Error(url);
    }) as typeof fetch;
    const result = await collectTopicRadar({ area: "all", now, fetchFn, includeGdelt: true });
    expect(result.errors).toEqual([]);
    expect(result.leads.some((lead) => lead.source === "Google Trends" && lead.signal?.includes("100K+"))).toBe(true);
    expect(result.leads.some((lead) => lead.source === "BLS")).toBe(true);
    expect(result.leads.some((lead) => lead.source === "GDELT")).toBe(true);
    expect(radarMarkdown(result)).toContain("not verified facts");
    expect(radarMarkdown(result)).toContain("https://www.bls.gov/news.release/empsit.htm");
  });
  it("filters stale leads and keeps successful sources when one source fails", async () => {
    const fetchFn = (async (input: string | URL | Request) => {
      const url = String(input);
      if (url.includes("trends.google.com")) return new Response(rss("Old AI story", "https://example.com/old", "Mon, 14 Dec 2026 10:00:00 GMT"));
      if (url.includes("bls.gov")) return new Response(rss("Current wages report", "https://bls.gov/current"));
      if (url.includes("bbci.co.uk")) throw new Error("offline");
      return new Response(JSON.stringify({ articles: [] }));
    }) as typeof fetch;
    const result = await collectTopicRadar({ area: "jobs", now, hours: 48, fetchFn });
    expect(result.leads.map((lead) => lead.title)).toEqual(["Current wages report"]);
    expect(result.errors.some((error) => error.startsWith("BBC Business:"))).toBe(true);
  });
  it("uses focused sources for six discovery scopes and avoids tech-only general results", async () => {
    const calls: string[] = [];
    const fetchFn = (async (input: string | URL | Request) => {
      const url = String(input); calls.push(url);
      if (url.includes("trends.google.com")) return new Response(`<rss><channel>
        ${rss("Workplace hiring debate", "https://example.com/jobs").match(/<item>[\s\S]*<\/item>/)?.[0] ?? ""}
        ${rss("Viral relationship debate", "https://example.com/social").match(/<item>[\s\S]*<\/item>/)?.[0] ?? ""}
        ${rss("Grocery living cost question", "https://example.com/life").match(/<item>[\s\S]*<\/item>/)?.[0] ?? ""}
        ${rss("Space discovery research", "https://example.com/science").match(/<item>[\s\S]*<\/item>/)?.[0] ?? ""}
        ${rss("New software chip", "https://example.com/tech").match(/<item>[\s\S]*<\/item>/)?.[0] ?? ""}
      </channel></rss>`);
      if (url.endsWith("topstories.json")) return new Response("[]");
      if (url.includes("bls.gov")) return new Response(rss("Employment Situation release", "https://www.bls.gov/news.release/empsit.htm"));
      return new Response(rss("Publisher update", `https://example.com/${calls.length}`));
    }) as typeof fetch;
    const cases = [
      { area: "all", expected: ["jobs", "social", "life", "science", "tech"] },
      { area: "tech", expected: ["tech"] },
      { area: "jobs", expected: ["jobs"] },
      { area: "life", expected: ["life"] },
      { area: "social", expected: ["social"] },
      { area: "science", expected: ["science"] },
    ] as const;
    for (const testCase of cases) {
      calls.length = 0;
      const result = await collectTopicRadar({ area: testCase.area, now, fetchFn, limit: 20 });
      expect(result.leads.length).toBeGreaterThan(0);
      if (testCase.area === "all") for (const expected of testCase.expected) expect(result.leads.some((lead) => lead.area === expected)).toBe(true);
      else expect(result.leads.every((lead) => lead.area === testCase.area)).toBe(true);
      if (testCase.area === "social") expect(calls.some((url) => url.includes("bls.gov"))).toBe(false);
      if (testCase.area === "jobs") expect(calls.some((url) => url.includes("arstechnica.com"))).toBe(false);
    }
  });
  it("rejects invalid options and reports a complete source outage", async () => {
    await expect(collectTopicRadar({ region: "US/../../" })).rejects.toThrow(/region/);
    await expect(collectTopicRadar({ hours: 1000 })).rejects.toThrow(/hours/);
    const fetchFn = (async () => { throw new Error("offline"); }) as typeof fetch;
    await expect(collectTopicRadar({ fetchFn })).rejects.toThrow(/All topic sources failed/);
  });
});
