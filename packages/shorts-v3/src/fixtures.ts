import type {
  Claim,
  ClaimDecision,
  ClaimLedger,
  ClaimSource,
  FormatId,
  SceneComponent,
  ScriptBeat,
  ScriptVersionV2,
} from "@content-workflow/domain-schemas";

export type FixtureEpisode = {
  id: "A" | "B" | "C";
  projectId: string;
  title: string;
  format: FormatId;
  durationMs: number;
  hookLayout: ScriptVersionV2["hookLayout"];
  claims: Claim[];
  decisions: ClaimDecision[];
  beats: ScriptBeat[];
  spokenText: string;
  components: SceneComponent[];
  caption: string;
  hashtags: string[];
};

const FIXTURE_EXCERPT = "FIXTURE — illustrative data only. Not a real publication.";

function src(sourceId: string, publisher: string, title: string): ClaimSource {
  return { sourceId, title, publisher, excerpt: FIXTURE_EXCERPT, untrusted: true };
}

function claim(partial: Omit<Claim, "status" | "risk" | "usedInScript"> & Partial<Pick<Claim, "status" | "risk" | "usedInScript">>): Claim {
  return { status: "supported", risk: "low", usedInScript: true, ...partial };
}

const A_CLAIMS: Claim[] = [
  claim({
    id: "a1",
    text: "Example Corp cut 400 roles in the third quarter.",
    kind: "statistic",
    numbers: [400],
    sources: [src("a-s1", "Example Corp", "Q3 filing (sample)")],
  }),
  claim({
    id: "a2",
    text: "Example Corp cut 120 roles in the second quarter.",
    kind: "statistic",
    numbers: [120],
    sources: [src("a-s2", "Example Corp", "Q2 filing (sample)")],
  }),
];

const A_BEATS: ScriptBeat[] = [
  { id: "a-b1", purpose: "hook", text: "The memo blames AI. The filing shows a hiring freeze.", claimIds: [] },
  { id: "a-b2", purpose: "context", text: "Example Corp cut 400 roles in the third quarter. That is up from 120 in the second quarter.", claimIds: ["a1", "a2"] },
  { id: "a-b3", purpose: "evidence", text: "The mix matters too: junior roles absorbed most of the cuts, but the filing does not say why.", claimIds: [] },
  { id: "a-b4", purpose: "evidence", text: "The filing does not say AI replaced those jobs. It says the company paused backfills and slowed hiring.", claimIds: [] },
  { id: "a-b5", purpose: "chart", text: "A backfill freeze is a budget decision. An AI replacement is a technology decision.", claimIds: [] },
  { id: "a-b6", purpose: "payoff", text: "That distinction is the whole story. Both can hurt. Only one is in the document.", claimIds: [] },
  { id: "a-b7", purpose: "close", text: "Watch what the next filing says about headcount, not what the memo actually says about AI.", claimIds: [] },
];

const B_CLAIMS: Claim[] = [
  claim({
    id: "b1",
    text: "The sample jobless rate for recent graduates is 6.2 percent.",
    kind: "statistic",
    numbers: [6.2],
    sources: [src("b-s1", "Sample Labor Office", "Recent graduate supplement (sample)")],
  }),
  claim({
    id: "b2",
    text: "Twelve percent of recent graduates are in jobs that do not use their degree.",
    kind: "statistic",
    numbers: [12],
    sources: [src("b-s2", "Sample Survey", "Graduate underemployment (sample)")],
  }),
];

const B_BEATS: ScriptBeat[] = [
  { id: "b-b1", purpose: "hook", text: "New grads are not walking into a bad market. They are walking into a slower one.", claimIds: [] },
  { id: "b-b2", purpose: "context", text: "The sample jobless rate for recent graduates is 6.2 percent. It was lower a year earlier.", claimIds: ["b1"] },
  { id: "b-b3", purpose: "evidence", text: "That is still below the sample peak, but the direction is not encouraging at all.", claimIds: [] },
  { id: "b-b4", purpose: "chart", text: "Underemployment is the quieter problem right now: 12 percent of recent grads are in jobs that do not use their degree.", claimIds: ["b2"] },
  { id: "b-b5", purpose: "payoff", text: "The useful question is not the headline rate. It is whether the first role pays enough to keep the degree from becoming a cost.", claimIds: [] },
  { id: "b-b6", purpose: "close", text: "That is the tradeoff right now. A degree still helps. It just helps less at the first job.", claimIds: [] },
];

const C_CLAIMS: Claim[] = [
  claim({
    id: "c1",
    text: "Right-sizing is a euphemism for cutting jobs.",
    kind: "definition",
    numbers: [],
    sources: [src("c-s1", "Sample HR glossary", "Corporate euphemisms (sample)")],
  }),
];

const C_BEATS: ScriptBeat[] = [
  { id: "c-b1", purpose: "hook", text: "Companies do not fire people anymore. They right-size. It sounds gentler.", claimIds: [] },
  { id: "c-b2", purpose: "context", text: "Right-sizing is a softer word for cutting jobs. Same payroll, nicer label.", claimIds: ["c1"] },
  { id: "c-b3", purpose: "evidence", text: "It usually means fewer roles, same work, and a press release about growth.", claimIds: [] },
  { id: "c-b4", purpose: "payoff", text: "When you hear it, ask: how many roles, and which ones?", claimIds: [] },
  { id: "c-b5", purpose: "close", text: "That is the translation. The word is vague, so ask.", claimIds: [] },
];

function joinBeats(beats: ScriptBeat[]): string {
  return beats.map((b) => b.text).join(" ");
}

function componentsFor(episode: "A" | "B" | "C"): SceneComponent[] {
  if (episode === "A") {
    return [
      { id: "a-sc1", type: "hook", anchorWordIndex: 0, startMs: 0, endMs: 3500, layout: "contrast", text: "The memo blames AI.\nThe filing shows a hiring freeze.", transitionOut: "cut" },
      { id: "a-sc2", type: "context", anchorWordIndex: 10, startMs: 3500, endMs: 9500, layout: "statement", text: "400 roles cut in Q3.\nUp from 120 in Q2.", claimIds: ["a1", "a2"], transitionOut: "paper-wipe" },
      { id: "a-sc3", type: "chart", anchorWordIndex: 28, startMs: 9500, endMs: 18000, layout: "bar", text: "Roles cut by quarter", claimIds: ["a1", "a2"], chart: { type: "bar", title: "Roles cut by quarter", unit: "roles", labels: ["Q2", "Q3"], values: [120, 400], sourceClaimId: "a1" }, transitionOut: "cut" },
      { id: "a-sc4", type: "context", anchorWordIndex: 52, startMs: 18000, endMs: 27000, layout: "statement", text: "The filing says backfills paused.\nIt does not say AI replaced the jobs.", transitionOut: "cut" },
      { id: "a-sc5", type: "source-card", anchorWordIndex: 86, startMs: 27000, endMs: 30500, layout: "source", claimIds: ["a1"], sourceCard: { claimId: "a1", sourceId: "a-s1", publisher: "Example Corp", title: "Q3 filing (sample)", label: "SOURCE", durationMs: 3500 }, transitionOut: "cut" },
      { id: "a-sc6", type: "source-card", anchorWordIndex: 92, startMs: 30500, endMs: 34000, layout: "source", claimIds: ["a2"], sourceCard: { claimId: "a2", sourceId: "a-s2", publisher: "Example Corp", title: "Q2 filing (sample)", label: "SOURCE", durationMs: 3500 }, transitionOut: "cut" },
      { id: "a-sc7", type: "payoff", anchorWordIndex: 104, startMs: 34000, endMs: 41000, layout: "statement", text: "Backfill freeze: budget.\nAI replacement: technology.", transitionOut: "paper-wipe" },
      { id: "a-sc8", type: "payoff", anchorWordIndex: 128, startMs: 41000, endMs: 45000, layout: "number", text: "Watch the next filing,\nnot the memo.", transitionOut: "cut" },
    ];
  }
  if (episode === "B") {
    return [
      { id: "b-sc1", type: "hook", anchorWordIndex: 0, startMs: 0, endMs: 3500, layout: "statement", text: "Not a bad market.\nA slower one.", transitionOut: "cut" },
      { id: "b-sc2", type: "context", anchorWordIndex: 12, startMs: 3500, endMs: 9000, layout: "statement", text: "Recent grads: 6.2% jobless.\nLower a year earlier.", claimIds: ["b1"], transitionOut: "paper-wipe" },
      { id: "b-sc3", type: "context", anchorWordIndex: 24, startMs: 9000, endMs: 16000, layout: "statement", text: "Below the sample peak.\nThe direction is still worse.", transitionOut: "cut" },
      { id: "b-sc4", type: "context", anchorWordIndex: 38, startMs: 16000, endMs: 23000, layout: "statement", text: "Underemployment:\n12% are in jobs that do not use their degree.", claimIds: ["b2"], transitionOut: "cut" },
      { id: "b-sc5", type: "source-card", anchorWordIndex: 58, startMs: 23000, endMs: 26500, layout: "source", claimIds: ["b1"], sourceCard: { claimId: "b1", sourceId: "b-s1", publisher: "Sample Labor Office", title: "Recent graduate supplement (sample)", label: "SOURCE", durationMs: 3500 }, transitionOut: "cut" },
      { id: "b-sc6", type: "source-card", anchorWordIndex: 64, startMs: 26500, endMs: 30000, layout: "source", claimIds: ["b2"], sourceCard: { claimId: "b2", sourceId: "b-s2", publisher: "Sample Survey", title: "Graduate underemployment (sample)", label: "SOURCE", durationMs: 3500 }, transitionOut: "cut" },
      { id: "b-sc7", type: "payoff", anchorWordIndex: 78, startMs: 30000, endMs: 39000, layout: "statement", text: "The headline rate is not\nthe whole decision.", transitionOut: "paper-wipe" },
      { id: "b-sc8", type: "payoff", anchorWordIndex: 108, startMs: 39000, endMs: 45000, layout: "statement", text: "Ask what the first role pays.\nThat is the tradeoff.", transitionOut: "cut" },
    ];
  }
  return [
    { id: "c-sc1", type: "hook", anchorWordIndex: 0, startMs: 0, endMs: 3000, layout: "question", text: "Not fired.\nRight-sized.", transitionOut: "cut" },
    { id: "c-sc2", type: "context", anchorWordIndex: 8, startMs: 3000, endMs: 8000, layout: "statement", text: "Right-sizing:\na softer word for cutting jobs.", claimIds: ["c1"], transitionOut: "paper-wipe" },
    { id: "c-sc3", type: "context", anchorWordIndex: 18, startMs: 8000, endMs: 14000, layout: "statement", text: "Fewer roles. Same work.\nA press release about growth.", transitionOut: "cut" },
    { id: "c-sc4", type: "source-card", anchorWordIndex: 32, startMs: 14000, endMs: 17500, layout: "source", claimIds: ["c1"], sourceCard: { claimId: "c1", sourceId: "c-s1", publisher: "Sample HR glossary", title: "Corporate euphemisms (sample)", label: "SOURCE", durationMs: 3500 }, transitionOut: "cut" },
    { id: "c-sc5", type: "payoff", anchorWordIndex: 44, startMs: 17500, endMs: 22000, layout: "question", text: "How many roles?\nWhich ones?", transitionOut: "cut" },
  ];
}

export const FIXTURE_EPISODES: FixtureEpisode[] = [
  {
    id: "A",
    projectId: "fixture-v3-a-decoder",
    title: "The memo blames AI. The filing shows a hiring freeze.",
    format: "decoder",
    durationMs: 45000,
    hookLayout: "contrast",
    claims: A_CLAIMS,
    decisions: [
      { claimId: "a1", decision: "approved", note: "Fixture source matches the number." },
      { claimId: "a2", decision: "approved", note: "Fixture source matches the number." },
    ],
    beats: A_BEATS,
    spokenText: joinBeats(A_BEATS),
    components: componentsFor("A"),
    caption: "The memo says AI. The filing says backfills paused. Here is the difference.",
    hashtags: ["#jobs", "#AI", "#layoffs", "#economy"],
  },
  {
    id: "B",
    projectId: "fixture-v3-b-job-check",
    title: "New grads are not walking into a bad market. They are walking into a slower one.",
    format: "job_check",
    durationMs: 45000,
    hookLayout: "statement",
    claims: B_CLAIMS,
    decisions: B_CLAIMS.map((c) => ({ claimId: c.id, decision: "approved" as const, note: "Fixture source matches the number." })),
    beats: B_BEATS,
    spokenText: joinBeats(B_BEATS),
    components: componentsFor("B"),
    caption: "Recent-grad joblessness is up, but still below the sample peak. Underemployment is the quieter problem.",
    hashtags: ["#jobs", "#newgrads", "#economy", "#paychecks"],
  },
  {
    id: "C",
    projectId: "fixture-v3-c-translator",
    title: "Right-sizing, translated.",
    format: "translator",
    durationMs: 22000,
    hookLayout: "question",
    claims: C_CLAIMS,
    decisions: [{ claimId: "c1", decision: "approved", note: "Definition matches the fixture glossary." }],
    beats: C_BEATS,
    spokenText: joinBeats(C_BEATS),
    components: componentsFor("C"),
    caption: "Right-sizing is a softer word for cutting jobs. Ask how many roles and which ones.",
    hashtags: ["#jobs", "#layoffs", "#economy"],
  },
];

export function fixtureLedger(episode: FixtureEpisode): ClaimLedger {
  return {
    schemaVersion: "1.0",
    episodeId: episode.projectId,
    title: episode.title,
    fixture: true,
    createdAt: "2026-12-11T00:00:00.000Z",
    claims: episode.claims,
  };
}

export function scriptFor(episode: FixtureEpisode): ScriptVersionV2 {
  const words = episode.spokenText.trim().split(/\s+/).filter(Boolean).length;
  return {
    schemaVersion: "2.0",
    version: 1,
    format: episode.format,
    title: episode.title,
    hookLayout: episode.hookLayout,
    hook: episode.beats[0].text,
    spokenText: episode.spokenText,
    wordCount: words,
    estimatedDurationMs: episode.durationMs,
    beats: episode.beats,
    claims: episode.claims.filter((c) => episode.beats.some((b) => b.claimIds.includes(c.id))).map((c) => ({ claimId: c.id, text: c.text })),
    disclosures: ["Written with AI assistance; verified by a human.", "Synthetic narration.", "Sources on screen."],
    fixture: true,
  };
}
