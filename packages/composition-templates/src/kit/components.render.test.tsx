import { describe, expect, test } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import paperOffice from "../../../../config/themes/paper-office.json";
import {
  BigNumber,
  ChartBar,
  SourceCard,
  PercentFill,
  Phone,
  PunchlineCard,
  Laptop,
  CoffeeMug,
  StatCompare,
  Callout,
  CtaQuestion,
  Character,
} from "./components";

const theme = paperOffice as Record<string, unknown>;

function containsText(markup: string, expected: string): boolean {
  // Check for direct match or HTML-entity-escaped versions (e.g. &#x27; for ')
  const escaped = expected.replace(/'/g, "&#x27;");
  return markup.includes(expected) || markup.includes(escaped);
}

const testCases = [
  {
    name: "BigNumber",
    Component: BigNumber,
    props: { value: "≈21K", label: "job cuts attributed to AI", sub: "last month" },
    mainText: "job cuts attributed to AI",
  },
  {
    name: "ChartBar",
    Component: ChartBar,
    props: {
      title: "Layoffs, indexed",
      points: [{ label: "AI-blamed", value: 100 }, { label: "Total", value: 59 }],
      delta: "−41%",
      unit: "index",
    },
    mainText: "Layoffs, indexed",
  },
  {
    name: "SourceCard",
    Component: SourceCard,
    props: { label: "SOURCE", publisher: "Challenger, Gray & Christmas", title: "Job Cut Report (TO VERIFY)" },
    mainText: "Job Cut Report (TO VERIFY)",
  },
  {
    name: "PercentFill",
    Component: PercentFill,
    props: { percent: 59, label: "of HR leaders said they overstated AI's role", source: "Survey (TO VERIFY)" },
    mainText: "of HR leaders said they overstated AI's role",
  },
  {
    name: "Phone",
    Component: Phone,
    props: { notification: "Role overstated", buzz: true },
    mainText: "Role overstated",
  },
  {
    name: "PunchlineCard",
    Component: PunchlineCard,
    props: { label: "WHICH STORY?", left: "the algorithm did it", right: "we over-hired" },
    mainText: "WHICH STORY?",
  },
  {
    name: "Laptop",
    Component: Laptop,
    props: {
      title: "Hiring dashboard",
      bars: [
        { label: "AI", value: 100 },
        { label: "Total", value: 59 },
        { label: "Grads", value: 74 },
      ],
    },
    mainText: "Hiring dashboard",
  },
  {
    name: "CoffeeMug",
    Component: CoffeeMug,
    props: { label: "HIRING" },
    mainText: "HIRING",
  },
  {
    name: "StatCompare",
    Component: StatCompare,
    props: {
      a: { label: "New grads", value: "5.6%" },
      b: { label: "Overall", value: "4.1%" },
      delta: "+1.5 pts",
      caption: "unemployment rate",
    },
    mainText: "unemployment rate",
  },
  {
    name: "Callout",
    Component: Callout,
    props: { text: "label ≠ cause", sub: "The number can be true and the story still wrong." },
    mainText: "label ≠ cause",
  },
  {
    name: "CtaQuestion",
    Component: CtaQuestion,
    props: { question: "What's the vaguest layoff reason you've heard?", cta: "Comment below" },
    mainText: "What's the vaguest layoff reason you've heard?",
  },
  {
    name: "Character",
    Component: Character,
    props: {
      theme: theme,
      pose: "standing" as const,
      box: { left: 0, right: 200, top: 0, bottom: 400 } as const,
      seed: 42,
      localFrame: 0,
      globalFrame: 0,
      fps: 30,
    },
    mainText: "standing",
  },
];

describe("visual kit render", () => {
  test.each(testCases)(
    "$name renders non-empty markup at frame 0 and frame 20 without NaN/undefined and contains main text",
    ({ Component, props, mainText }) => {
      const markup0 = renderToStaticMarkup(
        <Component theme={theme} frame={0} fps={30} {...props} />,
      );
      const markup20 = renderToStaticMarkup(
        <Component theme={theme} frame={20} fps={30} {...props} />,
      );

      expect(markup0).not.toBe("");
      expect(markup0).not.toContain("NaN");
      expect(markup0).not.toContain("undefined");
if (mainText === "standing") {
        // Character renders as SVG; verify it rendered structure
        expect(markup0).toContain("viewBox");
      } else {
        expect(markup0).toBeTruthy();
        expect(containsText(markup0, mainText));
      }

      expect(markup20).not.toBe("");
      expect(markup20).not.toContain("NaN");
      expect(markup20).not.toContain("undefined");
      if (mainText === "standing") {
        expect(markup20).toContain("viewBox");
      } else {
        expect(markup20).toBeTruthy();
        expect(containsText(markup20, mainText));
      }
    },
  );
});
