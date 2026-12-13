import type { ArtifactKind, ProjectState } from "./states.js";

export type TransitionKind =
  | "forward"
  | "approval"
  | "revision"
  | "failure"
  | "retry"
  | "cancel"
  | "resume";

export type TransitionRule = {
  from: ProjectState;
  to: ProjectState;
  kind: TransitionKind;
  requiredArtifacts?: ArtifactKind[];
  humanGate?: boolean;
};

/** Forward and approval edges. Revision/fail/cancel are handled separately. */
export const FORWARD_TRANSITIONS: TransitionRule[] = [
  { from: "IDEA", to: "BRIEF_DRAFT", kind: "forward" },
  { from: "IDEA", to: "CLAIMS_DRAFT", kind: "forward" },
  { from: "BRIEF_DRAFT", to: "CLAIMS_DRAFT", kind: "forward" },
  { from: "CLAIMS_DRAFT", to: "CLAIMS_VERIFIED", kind: "approval", humanGate: true },
  { from: "CLAIMS_VERIFIED", to: "SCRIPT_DRAFT", kind: "forward" },
  { from: "BRIEF_DRAFT", to: "BRIEF_APPROVED", kind: "approval", requiredArtifacts: ["brief"], humanGate: true },
  { from: "BRIEF_APPROVED", to: "CLAIMS_DRAFT", kind: "forward", requiredArtifacts: ["brief"] },
  { from: "BRIEF_APPROVED", to: "RESEARCH_READY", kind: "forward", requiredArtifacts: ["brief"] },
  { from: "RESEARCH_READY", to: "CLAIMS_DRAFT", kind: "forward", requiredArtifacts: ["brief"] },
  { from: "SCRIPT_DRAFT", to: "SCRIPT_APPROVED", kind: "approval", requiredArtifacts: ["brief", "script"], humanGate: true },
  { from: "SCRIPT_APPROVED", to: "NARRATION_READY", kind: "forward", requiredArtifacts: ["script"] },
  { from: "NARRATION_READY", to: "CAPTIONS_READY", kind: "forward", requiredArtifacts: ["narration"] },
  { from: "CAPTIONS_READY", to: "STORYBOARD_DRAFT", kind: "forward", requiredArtifacts: ["captions"] },
  { from: "STORYBOARD_DRAFT", to: "ASSETS_READY", kind: "forward", requiredArtifacts: ["storyboard"] },
  { from: "ASSETS_READY", to: "STORYBOARD_APPROVED", kind: "approval", requiredArtifacts: ["storyboard", "assets"], humanGate: true },
  { from: "STORYBOARD_APPROVED", to: "PRODUCTION_MANIFEST_READY", kind: "forward", requiredArtifacts: ["storyboard"] },
  { from: "PRODUCTION_MANIFEST_READY", to: "PREVIEW_RENDERED", kind: "forward", requiredArtifacts: ["manifest"] },
  { from: "PREVIEW_RENDERED", to: "PREVIEW_APPROVED", kind: "approval", requiredArtifacts: ["preview"], humanGate: true },
  { from: "PREVIEW_APPROVED", to: "FINAL_RENDERED", kind: "forward", requiredArtifacts: ["preview"] },
  { from: "FINAL_RENDERED", to: "QC_PASSED", kind: "forward", requiredArtifacts: ["final"] },
  { from: "QC_PASSED", to: "DELIVERED", kind: "forward", requiredArtifacts: ["qc"] },
  { from: "QC_PASSED", to: "PACKAGED", kind: "forward", requiredArtifacts: ["qc"] },
];

export const REVISION_TARGET_STATE: Record<ArtifactKind, ProjectState> = {
  brief: "BRIEF_DRAFT",
  research: "RESEARCH_READY",
  script: "SCRIPT_DRAFT",
  narration: "NARRATION_READY",
  captions: "CAPTIONS_READY",
  storyboard: "STORYBOARD_DRAFT",
  assets: "ASSETS_READY",
  manifest: "PRODUCTION_MANIFEST_READY",
  preview: "PREVIEW_RENDERED",
  final: "FINAL_RENDERED",
  qc: "FINAL_RENDERED",
};

export function isAllowedForward(from: ProjectState, to: ProjectState): boolean {
  return FORWARD_TRANSITIONS.some((t) => t.from === from && t.to === to);
}

export function getForwardTargets(from: ProjectState): ProjectState[] {
  return FORWARD_TRANSITIONS.filter((t) => t.from === from).map((t) => t.to);
}
