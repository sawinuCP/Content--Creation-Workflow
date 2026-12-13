import type { Pose } from "./rig.js";
import type { SceneKind } from "./slots.js";

export interface FixtureChartPoint {
  label: string;
  value: number;
}

export interface FixtureScene {
  id: string;
  kind: SceneKind;
  kicker: string;
  title: string;
  body: string;
  caption: string;
  pose: Pose;
  accentWord?: string;
  chart?: FixtureChartPoint[];
  source?: { publisher: string; title: string };
}

export const FIXTURE_FPS = 30;
export const SCENE_FRAMES = 120;

/** Seven scenes covering every slot layout once. */
export const FIXTURE_SCENES: FixtureScene[] = [
  {
    id: "hook",
    kind: "hook",
    kicker: "THE DECODER",
    title: "AI got blamed for 21,000 job cuts.",
    body: "The number is real. The cause is messier.",
    caption: "AI layoffs, decoded",
    pose: "point",
    accentWord: "21,000",
  },
  {
    id: "context",
    kind: "context",
    kicker: "WHAT HAPPENED",
    title: "Total layoffs fell 41 percent.",
    body: "Employers attributed cuts to AI while overall layoffs dropped year over year.",
    caption: "One number, two stories",
    pose: "explain",
    accentWord: "41 percent",
  },
  {
    id: "chart",
    kind: "chart",
    kicker: "THE GAP",
    title: "AI-attributed vs total layoffs",
    body: "Indexed to last year's baseline.",
    caption: "Attribution is not causation",
    pose: "explain",
    chart: [
      { label: "AI blamed", value: 100 },
      { label: "Total", value: 59 },
      { label: "New grads", value: 74 },
    ],
  },
  {
    id: "quote",
    kind: "quote",
    kicker: "FROM THE SURVEY",
    title: "59 percent of HR leaders admitted overstating AI's role.",
    body: "\"The algorithm did it\" is easier to say than \"we over-hired.\"",
    caption: "The label is doing work",
    pose: "shrug",
  },
  {
    id: "artifact",
    kind: "artifact",
    kicker: "ON THE DOCUMENT",
    title: "The separation letter names AI.",
    body: "The headcount spreadsheet tells a different story.",
    caption: "Read the footnote",
    pose: "hold",
  },
  {
    id: "source-card",
    kind: "source-card",
    kicker: "SOURCE",
    title: "Challenger, Gray & Christmas",
    body: "Job-cut announcements, monthly release.",
    caption: "Always show the source",
    pose: "explain",
    source: { publisher: "Challenger, Gray & Christmas", title: "Job Cut Report" },
  },
  {
    id: "payoff",
    kind: "payoff",
    kicker: "SO WHAT",
    title: "Ask who is counting, and what they are selling.",
    body: "The number can be true and the story can still be wrong.",
    caption: "What's the vaguest layoff reason you've heard?",
    pose: "point",
    accentWord: "who is counting",
  },
];

export const FIXTURE_TOTAL_FRAMES = FIXTURE_SCENES.length * SCENE_FRAMES;
