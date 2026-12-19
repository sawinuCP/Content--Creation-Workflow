import { describe, expect, it } from "vitest";
import { buildNarrationInput } from "./narrationInput.js";
import { checkProposal, toEpisodeScript, type ScriptProposal, type ScriptSource } from "./scriptProposal.js";

interface Scenario {
  id: string; title: string; topic: string; angle: string; style: string; tone: string; audience: string; takeaway: string;
  narration: [string, string, string]; visuals: [string, string, string];
  source?: ScriptSource; source2?: ScriptSource; claim?: string;
}

const scenarios: Scenario[] = [
  {
    id: "current-ai-feature", title: "What changed in shared AI spreadsheets?", topic: "A new AI feature announced this week",
    angle: "What does the shared spreadsheet feature actually do and who can use it?", style: "dated news explainer", tone: "specific and measured", audience: "office workers and creators",
    takeaway: "The announced feature changes collaboration, with access and mobile limits at launch.",
    narration: [
      "A spreadsheet you can edit with an assistant and your teammates sounds convenient. But what exactly changed this week? OpenAI's December seventeenth release notes describe shared Sheets in Space for eligible accounts.",
      "The key point is collaboration: people can edit cells and formulas on the web or desktop app, and can ask ChatGPT for changes. Mobile is view only at launch. That limitation matters if your work happens on a phone.",
      "So the story is not that spreadsheets have vanished. It is that a familiar document is becoming a shared workspace with an assistant inside. Before planning a workflow around it, check whether your account has access.",
    ],
    visuals: ["Dated release note beside a shared sheet", "Show two editors and the mobile view-only label", "End on a clear eligibility check"],
    source: { id: "openai-release", title: "ChatGPT release notes", url: "https://help-lb.openai.com/en/articles/6825453-chatgpt-release-notes", role: "primary", publishedAt: "2026-12-17", eventAt: "2026-12-17" },
    claim: "OpenAI's December 17 release notes describe shared Sheets in Space for eligible accounts, with web/desktop editing and mobile view-only access at launch.",
  },
  {
    id: "daytime-moon", title: "Why is the Moon out at lunchtime?", topic: "A scientific question about the daytime Moon",
    angle: "Why can the Moon appear while the Sun is up?", style: "visual science explanation", tone: "curious and clear", audience: "general viewers",
    takeaway: "The Moon reflects sunlight and its visible time depends on phase and position.",
    narration: [
      "Why can you see the Moon while the Sun is up? It feels like the sky forgot its schedule. But the Moon is not a night-only object; it travels across the daytime sky too.",
      "NASA explains that we see sunlight reflected from the Moon. Whether it is visible during the day depends on where it sits in the sky, its phase, and how bright the sky is around it.",
      "A full Moon generally rises around sunset, while a first-quarter Moon rises around midday. So the next time you spot a pale Moon over lunch, you are seeing normal orbital timing, not an astronomical mistake.",
    ],
    visuals: ["Daytime Moon above a familiar street", "Simple Sun, Earth and Moon geometry", "Split view of full and first-quarter rise times"],
    source: { id: "nasa-phases", title: "NASA Moon Phases", url: "https://science.nasa.gov/moon/moon-phases/", role: "primary" },
    claim: "The Moon reflects sunlight, and daytime visibility and approximate rise times vary with lunar phase.",
  },
  {
    id: "small-mistakes", title: "Did everyone notice your awkward moment?", topic: "A psychological topic about minor social mistakes",
    angle: "Why might a harmless mistake feel bigger to you than to observers?", style: "qualified behavioral explanation", tone: "warm and precise", audience: "people who replay awkward moments",
    takeaway: "People may overestimate harsh judgment of harmless blunders; context matters.",
    narration: [
      "You wave at someone, and they wave at the person behind you. Somehow your brain saves that moment in high definition. Did everyone else notice?",
      "Research summarized by the American Psychological Association suggests we can overestimate how harshly others judge small, harmless mistakes. In online experiments, people who laughed at their own minor blunders were judged more positively than people who reacted with embarrassment.",
      "That does not mean every mistake is funny. The study found laughter was inappropriate when someone was hurt. For the harmless wave, though, the audience in your head may be much bigger than the real one.",
    ],
    visuals: ["A mistaken wave pauses in a crowd", "Study source and two reaction paths", "Contrast harmless mistake with harm boundary"],
    source: { id: "apa-blunders", title: "APA: When you stumble, laughter beats embarrassment", url: "https://www.apa.org/news/press/releases/2026/02/laughter-beats-embarrassment", role: "primary", publishedAt: "2026-02-26" },
    claim: "APA-reported online experiments found a more positive observer response to laughing at harmless mistakes, with a boundary when harm was caused.",
  },
  {
    id: "mary-celeste", title: "What happened to the Mary Celeste?", topic: "A historical maritime mystery",
    angle: "Which details are documented, and where does the evidence stop?", style: "documentary mystery", tone: "intriguing but restrained", audience: "history-curious viewers",
    takeaway: "The ship was found without its people; the cause remains uncertain.",
    narration: [
      "A ship was found adrift in eighteen seventy-two. Its people were gone. The Mary Celeste still invites an obvious question: what made everyone leave?",
      "The Smithsonian's account says the lifeboat was missing, the cargo largely intact, and food and water remained aboard. Those details narrow the story, but they do not identify a proven cause. Some explanations are plausible; none is a final witness account.",
      "The strongest ending here is the honest one. We know the ship arrived without its crew. We know later theories multiplied. The gap between those facts and certainty is the very reason the mystery survives.",
    ],
    visuals: ["Historic ship silhouette and dated route", "Documented clues beside a separate theories column", "Leave the final cause card blank"],
    source: { id: "smithsonian-celeste", title: "Smithsonian: Abandoned Ship: The Mary Celeste", url: "https://www.smithsonianmag.com/history/abandoned-ship-the-mary-celeste-174488104/", role: "independent", publishedAt: "2007-11" },
    claim: "The Mary Celeste was found adrift in 1872 without its people, with a missing lifeboat and largely intact cargo; no cause is proven.",
  },
  {
    id: "raise-paycheck", title: "Did a tax bracket eat your raise?", topic: "A business and financial explanation",
    angle: "Why can take-home pay change less than gross pay?", style: "practical myth test", tone: "calm and careful", audience: "U.S. employees",
    takeaway: "Higher federal brackets do not apply to every dollar; withholding and deductions affect a paycheck.",
    narration: [
      "Your pay goes up, but your next deposit barely seems to move. Did a higher tax bracket eat the entire raise? In the United States, that is not how federal brackets work.",
      "The IRS explains that income is taxed in layers. Moving into a higher bracket does not apply that higher rate to every dollar you earned. Your paycheck can still change because withholding and other deductions affect what arrives today.",
      "So compare gross pay with take-home pay, then inspect each deduction before blaming the bracket. A tax return may tell a different story from one paycheck. This is a general explanation, not a calculation of your own tax bill.",
    ],
    visuals: ["Gross pay and deposit diverge", "Layered tax bracket graphic, then paycheck deductions", "Return to a clearly labeled sample pay stub"],
    source: { id: "irs-brackets", title: "IRS Federal income tax rates and brackets", url: "https://www.irs.gov/filing/federal-income-tax-rates-and-brackets", role: "primary" },
    source2: { id: "irs-withholding", title: "IRS Tax withholding", url: "https://www.irs.gov/payments/tax-withholding", role: "primary" },
    claim: "U.S. federal income tax brackets apply in layers, and paycheck withholding affects take-home pay.",
  },
  {
    id: "hard-skill", title: "The quiet sign that you are learning", topic: "A motivational idea about learning a hard skill",
    angle: "What is a small sign of progress before mastery?", style: "specific motivational story", tone: "encouraging without a promise", audience: "beginners learning a difficult skill",
    takeaway: "Notice one concrete improvement and keep practicing without demanding instant mastery.",
    narration: [
      "Learning a hard skill can make you feel worse before you feel better. At first, you notice everything you cannot do. That is a terrible scoreboard for day one.",
      "Try a smaller test: choose one move you could not do last week, and practice it until it feels less strange. Record the attempt, not just the result. Tomorrow, change only one thing and try again.",
      "Progress rarely arrives with a soundtrack. Sometimes it sounds like, oh, I needed fewer hints this time. That is enough to keep going. You do not need to become a different person before you can begin.",
    ],
    visuals: ["Beginner faces one difficult task", "Side-by-side first and later attempts", "One small improvement is highlighted"],
  },
  {
    id: "entry-experience", title: "Why does entry-level ask for experience?", topic: "A relatable job-market situation",
    angle: "What does entry-level actually describe in a posting?", style: "candidate-centered explainer", tone: "empathetic and qualified", audience: "job seekers",
    takeaway: "Read the duties and requirements rather than treating the title as a complete definition.",
    narration: [
      "Why does an entry-level job ask for experience? It can feel like a locked door with the key on the other side. But the label entry-level may be doing more work than you think.",
      "Indeed Hiring Lab says its entry-level classification is based on a role's tasks and typical requirements, not just the age of the applicant. Its data also show experienced workers applying for entry-level roles. That can make the pool look confusing.",
      "One posting cannot explain the whole market. Read the actual tasks, separate must-haves from preferences, and look for ways your projects or training show those skills. The title alone does not tell you whether to apply.",
    ],
    visuals: ["Entry-level title and experience line collide", "Source methodology card and mixed applicant pool", "Highlight duties, requirements and evidence of skill"],
    source: { id: "indeed-entry", title: "Indeed Hiring Lab: Entry-Level Jobs Aren’t Just for Inexperienced Workers", url: "https://hiringlab.indeed.com/2026/07/23/entry-level-jobs-arent-just-for-inexperienced-workers/", role: "primary", publishedAt: "2026-07-23", dataPeriod: "May 2026 application data" },
    claim: "Indeed Hiring Lab classifies entry-level roles by tasks and typical requirements, and reports experienced workers applying to entry-level roles.",
  },
  {
    id: "lost-keys", title: "The mystery of the keys in your hand", topic: "A simple idea about losing keys",
    angle: "How does an ordinary search turn into an absurd investigation?", style: "relatable observational comedy", tone: "playful and self-aware", audience: "anyone who has searched for misplaced keys",
    takeaway: "The search itself becomes the joke when the keys were there all along.",
    narration: [
      "You lose your keys five minutes before leaving. Naturally, you search the sensible places first: the table, the bag, the table again, but with more suspicion.",
      "Then the search becomes a crime drama. You interview the sofa. You accuse yesterday's jacket. By now, the clock is judging you too. You check the fridge, not because you believe it, but because the plot needs a twist.",
      "Finally, you hear a tiny jingle. They are in your hand. You have been holding the evidence the whole time. The real mystery is why you immediately check the table one more time anyway.",
    ],
    visuals: ["Rushed exit and empty key hook", "Comic investigation across ordinary objects", "Reveal keys in the character's hand"],
  },
];

function proposalFor(scenario: Scenario): ScriptProposal {
  const words = scenario.narration.join(" ").trim().split(/\s+/).length;
  const narrationWpm = Math.round(words * 60 / 56);
  return {
    schemaVersion: "1.0", status: "DRAFT", episodeId: scenario.id, title: scenario.title, topic: scenario.topic,
    audience: scenario.audience, angle: scenario.angle, storytellingStyle: scenario.style, tone: scenario.tone,
    hook: scenario.narration[0].split(/(?<=[.!?])\s+/)[0]!, takeaway: scenario.takeaway,
    targetDurationSec: 58, narrationWpm, pauseSeconds: 2,
    sources: [scenario.source, scenario.source2].filter((source): source is ScriptSource => Boolean(source)),
    claims: scenario.claim ? [{ id: "c1", text: scenario.claim, kind: "factual", sourceIds: [scenario.source!.id, ...(scenario.source2 ? [scenario.source2.id] : [])] }] : [],
    scenes: scenario.narration.map((narration, index) => ({
      id: ["hook", "development", "payoff"][index]!, kind: (["hook", "fact", "payoff"] as const)[index]!, narration,
      onScreenText: [scenario.title, scenario.angle, scenario.takeaway][index]!, purpose: ["Introduce the viewer question", "Develop the evidence or situation", "Resolve the opening promise"][index]!,
      visualIdea: scenario.visuals[index]!, motionIdea: "Reveal the visual in step with the spoken idea", emotionalTone: scenario.tone,
      claimIds: scenario.claim && index === 1 ? ["c1"] : [],
    })),
  };
}

describe("eight additional realistic scriptwriter scenarios", () => {
  it.each(scenarios)("validates $id as a reviewable proposal and Episode D narration", (scenario) => {
    const proposal = proposalFor(scenario);
    const result = checkProposal(proposal);
    expect(result.estimatedDurationSec).toBeGreaterThanOrEqual(55);
    expect(result.estimatedDurationSec).toBeLessThanOrEqual(60);
    expect(proposal.narrationWpm).toBeGreaterThanOrEqual(100);
    expect(proposal.narrationWpm).toBeLessThanOrEqual(150);
    const approved = { ...proposal, status: "APPROVED" as const };
    expect(buildNarrationInput(toEpisodeScript(approved), []).sentences.length).toBeGreaterThanOrEqual(3);
  });
});
