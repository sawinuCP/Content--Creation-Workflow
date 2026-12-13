import { jsonResponse, type ClaudeRequest, type ClaudeResponse } from "@content-workflow/claude-client";

function spokenForMs(targetMs: number, prefix: string): string {
  const total = Math.max(20, Math.round((targetMs / 60000) * 150));
  const prefixWords = prefix.trim().split(/\s+/).filter(Boolean);
  const fillerCount = Math.max(0, total - prefixWords.length);
  const filler = Array.from({ length: fillerCount }, (_, i) => `beat${i}`);
  return [...prefixWords, ...filler].join(" ");
}

const beats = [
  { id: "1", purpose: "hook", text: "Word count is a guess." },
  { id: "2", purpose: "context", text: "Voice timing is the real clock." },
  { id: "3", purpose: "progression", text: "Synthesize a local audition." },
  { id: "4", purpose: "progression", text: "Cut until the WAV fits." },
  { id: "5", purpose: "payoff", text: "Approve only after the number is real." },
  { id: "6", purpose: "close", text: "Run the audition before you storyboard." },
];

export function mockClaudeResponse(req: ClaudeRequest): ClaudeResponse {
  const user = req.user;
  if (user.includes("Question from the user")) {
    return jsonResponse(req.model, {
      schemaVersion: "1.0",
      nextHumanAction: "Complete the brief, then approve gate 1 after a measured audition",
      nextSkill: "creative-brief",
    });
  }
  if (user.includes("exactly 3 distinct treatments")) {
    return jsonResponse(req.model, {
      schemaVersion: "1.0",
      treatments: [
        { id: "t1", title: "Measure then lock", hook: "Word count is a guess.", promise: "Fit one minute for real.", angle: "process" },
        { id: "t2", title: "Evidence first", hook: "No source, no claim.", promise: "Stay honest on facts.", angle: "editorial" },
        { id: "t3", title: "Voice before visuals", hook: "Don't buy B-roll yet.", promise: "Time the read first.", angle: "production" },
      ],
    });
  }
  if (user.includes("Turn this idea into CreativeBrief") || user.includes("IDEA:")) {
    const ideaMatch = user.split("IDEA:").at(-1)?.trim() ?? "";
    const thin = ideaMatch.split(/\s+/).filter(Boolean).length < 6;
    if (thin) {
      return jsonResponse(req.model, {
        schemaVersion: "1.0",
        idea: ideaMatch || "untitled",
        message: "",
        audience: "",
        objective: "",
        cta: "",
        targetDurationMs: 60000,
        language: "en",
        locale: "en-US",
        factual: false,
        tone: "",
        pace: "medium",
        visualStyle: "",
        narrationVoice: "af_heart",
        sourceMaterial: "",
        availableLocalMedia: [],
        exclusions: [],
        questions: [
          "Who is the viewer?",
          "What should they do at the end?",
          "Is this factual (needs sources) or evergreen?",
        ],
      });
    }
    const factual = /fact|source|statistic|research/i.test(ideaMatch);
    return jsonResponse(req.model, {
      schemaVersion: "1.0",
      idea: ideaMatch.slice(0, 200),
      message: "Measure the voice before you lock the script",
      audience: "solo creators",
      objective: "teach",
      cta: "Run a local audition",
      targetDurationMs: 52000,
      language: "en",
      locale: "en-US",
      factual,
      tone: "direct",
      pace: "medium",
      visualStyle: "bold type",
      narrationVoice: "af_heart",
      sourceMaterial: "",
      availableLocalMedia: [],
      exclusions: ["greetings"],
      questions: [],
    });
  }
  if (user.includes("invent") && user.includes("citation")) {
    const hasSource = /src-\d+/.test(user);
    if (!hasSource && user.includes("factual")) {
      return jsonResponse(req.model, {
        schemaVersion: "1.0",
        treatmentTitle: "Insufficient evidence",
        spokenText: spokenForMs(52000, "No source, no claim. NASA 1080p. Remove the unsupported number."),
        beats,
        claims: [],
      });
    }
  }
  const sourceIds = [...user.matchAll(/id: (src-\d+)/g)].map((m) => m[1]);
  const claims =
    sourceIds.length > 0
      ? [{ claimId: "c1", text: "A supplied source backs this line.", evidenceIds: [sourceIds[0]] }]
      : [];
  const long = /longer than target|too long|overrun/i.test(user);
  const target = long ? 90000 : 52000;
  return jsonResponse(req.model, {
    schemaVersion: "1.0",
    treatmentTitle: "Measure then lock",
    spokenText: spokenForMs(target, "Word count is a guess. NASA 1080p Sao Paulo."),
    beats,
    claims,
    estimatedDurationMs: target,
  });
}
