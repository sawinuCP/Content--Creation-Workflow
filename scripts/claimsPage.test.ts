import { describe, expect, it } from "vitest";
import { claimsPageHtml, type Claim, type Ledger } from "./claimsPage";
import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FIXTURE_PATH = path.join(__dirname, "..", "tests", "fixtures", "episode-d", "claims.json");

const FIXTURE_LEDGER: Ledger = JSON.parse(
  fs.readFileSync(FIXTURE_PATH, "utf-8")
);

describe("claimsPageHtml", () => {
  it("the fixture ledger renders; the HTML contains every claim id", () => {
    const html = claimsPageHtml(FIXTURE_LEDGER, { episodeDir: "tests/fixtures/episode-d" });
    expect(html.length).toBeGreaterThan(200);
    const ids = FIXTURE_LEDGER.claims.map((c) => c.id);
    for (const id of ids) {
      expect(html).toContain(id);
    }
  });

  it("a claim whose text is <script>alert(1)</script> appears escaped", () => {
    const claimWithScript: Claim = {
      id: "test-script",
      text: "<script>alert(1)</script>",
      kind: "statistic",
      numbers: [1],
      sources: [
        {
          sourceId: "src-test",
          title: "Test Source",
          publisher: "Test Pub",
          excerpt: "https://example.com",
          untrusted: false,
        },
      ],
      status: "supported",
      risk: "low",
      usedInScript: false,
      notes: "",
    };
    const ledger: Ledger = {
      schemaVersion: "1.0",
      episodeId: "test",
      title: "Test",
      fixture: false,
      createdAt: new Date().toISOString(),
      claims: [claimWithScript],
    };
    const html = claimsPageHtml(ledger, { episodeDir: "." });
    expect(html).contain("&lt;script&gt;");
    expect(html).not.contain("<script>");
  });

  it("a source URL javascript:alert(1) is NOT rendered as a link", () => {
    const claimWithJsUrl: Claim = {
      id: "test-js-url",
      text: "Test claim",
      kind: "statistic",
      numbers: [1],
      sources: [
        {
          sourceId: "src-js",
          title: "JS Source",
          publisher: "JS Pub",
          excerpt: "javascript:alert(1)",
          untrusted: false,
        },
      ],
      status: "supported",
      risk: "low",
      usedInScript: false,
      notes: "",
    };
    const ledger: Ledger = {
      schemaVersion: "1.0",
      episodeId: "test",
      title: "Test",
      fixture: false,
      createdAt: new Date().toISOString(),
      claims: [claimWithJsUrl],
    };
    const html = claimsPageHtml(ledger, { episodeDir: "." });
    expect(html).not.contain('href="javascript:');
    expect(html).toContain("javascript:alert(1)");
  });

  it("fixture: true shows the banner; fixture: false does not", () => {
    const fixtureLedger: Ledger = {
      schemaVersion: "1.0",
      episodeId: "episode-d-fixture",
      title: "AI didn't cut 21,000 jobs",
      fixture: true,
      createdAt: "2026-12-13T00:00:00.000Z",
      claims: [
        {
          id: "c1",
          text: "Employers attributed almost 21,000 job cuts to AI last month.",
          kind: "statistic",
          numbers: [21000],
          sources: [
            {
              sourceId: "src-challenger",
              title: "Job Cut Report",
              publisher: "Challenger, Gray & Christmas",
              excerpt: "https://example.com",
              untrusted: true,
            },
          ],
          status: "supported",
          risk: "medium",
          usedInScript: true,
          notes: "Fixture claim",
        },
      ],
    };
    const fixtureHtml = claimsPageHtml(fixtureLedger, { episodeDir: "." });
    expect(fixtureHtml).contain("FIXTURE: DO NOT PUBLISH");

    const nonFixtureLedger: Ledger = {
      ...fixtureLedger,
      fixture: false,
    };
    const nonFixtureHtml = claimsPageHtml(nonFixtureLedger, { episodeDir: "." });
    expect(nonFixtureHtml).not.contain("FIXTURE: DO NOT PUBLISH");
  });

  it("a plain-text (non-https) excerpt is escaped too", () => {
    const ledger: Ledger = {
      ...FIXTURE_LEDGER,
      fixture: false,
      claims: [{ ...FIXTURE_LEDGER.claims[0], sources: [{ ...FIXTURE_LEDGER.claims[0].sources[0], excerpt: "<img src=x onerror=alert(1)>" }] }],
    };
    const html = claimsPageHtml(ledger, { episodeDir: "." });
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});
