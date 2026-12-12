export const FORMAT_IDS = ["decoder", "job_check", "translator"] as const;

export type FormatId = (typeof FORMAT_IDS)[number];

export const HOOK_LAYOUTS = ["statement", "question", "number", "contrast"] as const;
export type HookLayout = (typeof HOOK_LAYOUTS)[number];

export const CHART_TYPES = ["bar", "line", "dot", "slope"] as const;
export type ChartType = (typeof CHART_TYPES)[number];
