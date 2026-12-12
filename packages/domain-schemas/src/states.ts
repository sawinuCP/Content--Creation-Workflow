export const PROJECT_STATES = [
  "IDEA",
  "CLAIMS_DRAFT",
  "CLAIMS_VERIFIED",
  "BRIEF_DRAFT",
  "BRIEF_APPROVED",
  "RESEARCH_READY",
  "SCRIPT_DRAFT",
  "SCRIPT_APPROVED",
  "NARRATION_READY",
  "CAPTIONS_READY",
  "STORYBOARD_DRAFT",
  "ASSETS_READY",
  "STORYBOARD_APPROVED",
  "PRODUCTION_MANIFEST_READY",
  "PREVIEW_RENDERED",
  "PREVIEW_APPROVED",
  "FINAL_RENDERED",
  "QC_PASSED",
  "DELIVERED",
  "PACKAGED",
  "NEEDS_REVISION",
  "FAILED",
  "CANCELLED",
] as const;

export type ProjectState = (typeof PROJECT_STATES)[number];

export const ARTIFACT_KINDS = [
  "brief",
  "research",
  "script",
  "narration",
  "captions",
  "storyboard",
  "assets",
  "manifest",
  "preview",
  "final",
  "qc",
] as const;

export type ArtifactKind = (typeof ARTIFACT_KINDS)[number];

/** Downstream artifacts that become stale when this kind changes. */
export const INVALIDATION_MAP: Record<ArtifactKind, ArtifactKind[]> = {
  brief: [
    "research",
    "script",
    "narration",
    "captions",
    "storyboard",
    "assets",
    "manifest",
    "preview",
    "final",
    "qc",
  ],
  research: ["script", "narration", "captions", "storyboard", "manifest", "preview", "final", "qc"],
  script: ["narration", "captions", "storyboard", "manifest", "preview", "final", "qc"],
  narration: ["captions", "storyboard", "manifest", "preview", "final", "qc"],
  captions: ["storyboard", "manifest", "preview", "final", "qc"],
  storyboard: ["manifest", "preview", "final", "qc"],
  assets: ["manifest", "preview", "final", "qc"],
  manifest: ["preview", "final", "qc"],
  preview: ["final", "qc"],
  final: ["qc"],
  qc: [],
};

export const NEXT_SKILL: Partial<Record<ProjectState, string | null>> = {
  IDEA: "channel-strategist",
  CLAIMS_DRAFT: "claim-verifier",
  CLAIMS_VERIFIED: "script-architect",
  PACKAGED: null,
  BRIEF_DRAFT: "creative-brief",
  BRIEF_APPROVED: "grounded-scriptwriter",
  RESEARCH_READY: "grounded-scriptwriter",
  SCRIPT_DRAFT: "grounded-scriptwriter",
  SCRIPT_APPROVED: "narration-director",
  CAPTIONS_READY: "storyboard-director",
  STORYBOARD_DRAFT: "storyboard-director",
  PREVIEW_RENDERED: "final-quality-review",
};

export const HUMAN_GATES: Partial<Record<ProjectState, ArtifactKind>> = {
  BRIEF_APPROVED: "brief",
  SCRIPT_APPROVED: "script",
  STORYBOARD_APPROVED: "storyboard",
  PREVIEW_APPROVED: "preview",
};
