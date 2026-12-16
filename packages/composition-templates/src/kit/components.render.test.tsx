import { describe, expect, it, test } from "vitest";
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
  QuestionCard,
  ArtifactPop,
  ChartLine,
  CommentCard,
  TranslatorSplit,
  Sting,
  StickyNote,
  Checklist,
  Meter,
  Stamp,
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
  {
    name: "QuestionCard",
    Component: QuestionCard,
    props: { question: "Is your role next on the list?" },
    mainText: "Is your role next on the list?",
  },
  {
    name: "ArtifactPop",
    Component: ArtifactPop,
    props: { kind: "payslip", title: "Pay statement", lines: ["Gross 4,200", "Tax 900"] },
    mainText: "Pay statement",
  },
  {
    name: "ChartLine",
    Component: ChartLine,
    props: { title: "Openings", points: [{ label: "Jan", value: 10 }, { label: "Feb", value: 14 }, { label: "Mar", value: 9 }] },
    mainText: "Openings",
  },
  {
    name: "CommentCard",
    Component: CommentCard,
    props: { author: "Sam", text: "My boss said restructuring.", likes: 12 },
    mainText: "My boss said restructuring.",
  },
  {
    name: "TranslatorSplit",
    Component: TranslatorSplit,
    props: { jargon: "Right-sizing", plain: "Layoffs" },
    mainText: "Right-sizing",
  },
  {
    name: "Sting",
    Component: Sting,
    props: { text: "Label is not cause" },
    mainText: "Label is not cause",
  },
  { name: "StickyNote", Component: StickyNote, props: { text: "Ask for it in writing" }, mainText: "Ask for it in writing" },
  { name: "Checklist", Component: Checklist, props: { title: "Before you sign", items: [{ text: "Read severance terms", done: true }, { text: "Ask about benefits", done: false }] }, mainText: "Before you sign" },
  { name: "Meter", Component: Meter, props: { label: "Confidence", value: 60, unit: "%" }, mainText: "Confidence" },
  { name: "Stamp", Component: Stamp, props: { text: "CHECKED", tone: "good" }, mainText: "CHECKED" },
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
        expect(containsText(markup0, mainText)).toBe(true);
      }

      expect(markup20).not.toBe("");
      expect(markup20).not.toContain("NaN");
      expect(markup20).not.toContain("undefined");
      if (mainText === "standing") {
        expect(markup20).toContain("viewBox");
      } else {
        expect(markup20).toBeTruthy();
        expect(containsText(markup20, mainText)).toBe(true);
      }
    },
  );

  test("ChartLine with all-equal values and a single point stays finite", () => {
    const flat = renderToStaticMarkup(
      <ChartLine theme={theme} title="Flat" points={[{ label: "a", value: 5 }, { label: "b", value: 5 }]} frame={30} fps={30} />,
    );
    expect(flat).not.toContain("NaN");
    expect(flat).not.toContain("Infinity");
    const one = renderToStaticMarkup(
      <ChartLine theme={theme} title="One" points={[{ label: "a", value: 5 }]} frame={30} fps={30} />,
    );
    expect(one).not.toContain("NaN");
  });

  test("ArtifactPop shows at most 4 lines", () => {
    const m = renderToStaticMarkup(
      <ArtifactPop theme={theme} kind="email" title="T" lines={["L1", "L2", "L3", "L4", "L5", "L6"]} frame={30} fps={30} />,
    );
    expect(m).toContain("L4");
    expect(m).not.toContain("L5");
    expect(m).not.toContain("L6");
  });

  test("Meter clamps out-of-range values", () => {
    for (const v of [250, -5]) {
      const m = renderToStaticMarkup(<Meter theme={theme} label="L" value={v} frame={60} fps={30} />);
      expect(m).not.toContain("NaN");
      expect(m).not.toMatch(/width:\s*(1[0-9]{2}\.|[2-9][0-9]{2})/);
    }
  });

  test("Checklist shows only the first 5 items", () => {
    const items = Array.from({ length: 8 }, (_, i) => ({ text: `Item${i + 1}x`, done: false }));
    const m = renderToStaticMarkup(<Checklist theme={theme} title="T" items={items} frame={120} fps={30} />);
    expect(m).toContain("Item5x");
    expect(m).not.toContain("Item6x");
  });

  test("StickyNote survives a 400-character text", () => {
    expect(() => renderToStaticMarkup(<StickyNote theme={theme} text={"w".repeat(400)} frame={10} fps={30} />)).not.toThrow();
  });
});

describe("Character brow from the storyboard props", () => {
  it("a Character scene accepts brow and renders a different face than the default", async () => {
    const { Character } = await import("./components");
    const base = { theme, pose: "standing" as const, box: { left: 0, right: 200, top: 0, bottom: 400 }, seed: 3, localFrame: 5, globalFrame: 5, fps: 30 };
    const plain = renderToStaticMarkup(<Character {...base} />);
    const angry = renderToStaticMarkup(<Character {...base} brow="angry" />);
    expect(angry).not.toBe(plain);
    expect(angry).not.toContain("NaN");
  });
});
