export type StageName =
  | "brief"
  | "research"
  | "script"
  | "narrationPlan"
  | "storyboard"
  | "visionQc"
  | "workflowHelp";

export type ModelRouteConfig = {
  brief: string;
  research: string;
  script: string;
  narrationPlan: string;
  storyboard: string;
  visionQc: string;
  escalation: string;
  economical: string;
  creative: string;
};

export function modelForStage(
  stage: StageName,
  models: ModelRouteConfig,
  opts?: { escalate?: boolean; storyboardHaiku?: boolean },
): string {
  if (opts?.escalate) return models.escalation;
  if (stage === "workflowHelp") return models.economical;
  if (stage === "storyboard" && (opts?.storyboardHaiku || process.env.CONTENT_WORKFLOW_STORYBOARD_HAIKU === "1")) {
    return models.economical;
  }
  return models[stage];
}
