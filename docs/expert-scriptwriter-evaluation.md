# Expert scriptwriter: ten realistic evaluation prompts

These prompts exercise the [agent skill](../.agents/skills/expert-short-scriptwriter/SKILL.md) in future Codex sessions. Run them one at a time. For every output, inspect the cited original page, the proposed angle, first spoken line, natural narration, claim classification, estimated timing, scene purpose, and payoff. `scripts/scriptProposal.ts` checks structure and source references; a human reviewer must still judge factual support and writing quality.

## Executed examples

| Example | Observed result | Editorial finding |
| --- | --- | --- |
| [Plain-language explainer](../tests/fixtures/script-proposals/plain-language.json) | 5 scenes, 144 words, 57.7 s estimated, one CDC-backed factual claim; proposal and Episode D sentence mapping pass. | A sweeping line about “most notices” was removed during review because the cited guidance did not establish its prevalence. |
| [Monday meeting comedy](../tests/fixtures/script-proposals/monday-meeting.json) | 4 scenes, 97 words, 56.9 s estimated at a slower comedy pace; no factual claims or fabricated citations; Episode D sentence mapping passes. | The first timing check failed at 47.8 s; slower delivery and pauses fit the written punchline rhythm. Actual Kokoro duration remains unmeasured. |
| [Junior developer claim](../tests/fixtures/script-proposals/junior-developers-claim.json) | 5 scenes, 127 words, 56.4 s estimated; BLS claim links and Episode D sentence mapping pass. | The narration distinguishes an occupation-wide projection from claims about present junior openings. It does not assert that the viral claim is true or false without the missing denominator. |

All ten prompts below now have complete narration and scene-purpose test drafts: #4 and #9 are standalone JSON proposals; the other eight are in [the scenario test](../scripts/scriptProposalScenarios.test.ts). The plain-language explainer is an additional sourced example. The checker passed all ten through estimated timing, source references, and the Episode D sentence adapter. Sources for the fact-based cases were opened during implementation, but these drafts have **not** been narrated by Kokoro, reviewed as videos, or measured for audience retention. A future agent run should still judge the writing and refresh time-sensitive sources.

| Scenario group | Executed result | Revision or limit observed |
| --- | --- | --- |
| Recent AI feature, daytime Moon, social mistake, Mary Celeste | Four fact-based drafts pass proposal and Episode D sentence checks. | The announcement is explicitly dated; astronomy uses NASA; the behavior script limits the study to harmless blunders; the mystery keeps cause uncertain. |
| U.S. raise, entry-level jobs | Two practical drafts pass with IRS and Indeed Hiring Lab sources. | The finance draft is scoped to U.S. federal taxes and distinguishes tax brackets from paycheck withholding; the jobs draft does not generalize one posting to the whole market. |
| Hard skill, lost keys | Two source-free motivational/comic drafts pass without fabricated citations. | The lost-keys draft initially fell below the minimum estimated speaking rate; a specific escalation line was added, then it passed. |

These are **authored fixtures**, not an unattended model benchmark. The repo has no AI model key for repeatable automatic generation, and a structural checker cannot determine whether humour lands, a source truly supports every sentence, or the final audio fits 55–60 seconds. The coding agent must perform those editorial and audio checks on each real request.

| # | Realistic creator prompt | Expected research choice | Story and tone to assess | Main failure to catch |
| --- | --- | --- | --- | --- |
| 1 | “Explain a new AI feature announced this week and why workers might care.” | Dated company announcement, independent reporting, current availability. | Specific change → practical consequence → caveat; clear, brisk. | Recycled launch, invented capability, overclaim about jobs. |
| 2 | “Why do we sometimes see the Moon in daytime?” | Astronomy agency or observatory explanation. | Familiar question → geometry → visual payoff; curious. | Incorrect phase or orbit explanation. |
| 3 | “Why do people remember embarrassing moments so strongly?” | Psychological literature or qualified expert source; note study limits. | Relatable moment → tested explanation → reassurance; humane. | Treating a broad theory as settled diagnosis. |
| 4 | “Make a funny short about a Monday meeting that could have been an email.” | Everyday observation; no fake survey needed. | Setup → escalation → earned punchline; observational comedy. | Invented workplace statistics or punchline that mocks a vulnerable person. |
| 5 | “Tell the story of the disappearance of the Mary Celeste.” | Archival or museum account, distinguish records from theories. | Mystery → known facts → honest unresolved ending. | Presenting a theory as the proven cause. |
| 6 | “Why does a pay rise sometimes feel smaller than expected?” | Tax/payroll authority and dated example assumptions for the chosen country. | Expectation → explanation → practical takeaway; careful. | Personalized tax advice, unstated jurisdiction, false universal rule. |
| 7 | “Write something motivating about learning a hard skill.” | No invented biography; research only if making a psychological claim. | Specific struggle → achievable next step → earned encouragement. | Empty slogans or guaranteed success. |
| 8 | “Why do entry-level jobs ask for experience?” | Recent job-ad examples, employer/recruitment reporting, labor context. | Candidate frustration → possible reasons → useful distinction. | Claiming one cause explains the whole market. |
| 9 | “Is it true that AI has already replaced most junior developers?” | Primary labor data, definitions, recent employer evidence, counterevidence. | Claim → test → calibrated answer; investigative. | Accepting a viral assertion without denominator or period. |
| 10 | “Make a video about losing your keys.” | Ask what kind of story if it changes the result; otherwise choose a relatable angle, no fake research. | Small escalation → surprise or useful observation → payoff. | Generic list of tips unrelated to the chosen angle. |

The prompts define expected behavior, not canned scripts. A no-key coding agent can execute each with web access. For regression review, save each actual proposal and checker output under ignored `out/scriptwriter-evals/`, then record any unsupported claims or pacing failures and revise the skill or draft. Do not mark an unrun prompt as a passing live evaluation.
