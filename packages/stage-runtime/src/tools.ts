import { ClaudeError, type ClaudeToolCall, type ClaudeToolDefinition } from "@content-workflow/claude-client";
import type { ProjectState } from "@content-workflow/domain-schemas";

export const PRODUCE_SHORT_VIDEO: ClaudeToolDefinition = {
  name: "produce_short_video",
  description:
    "Create or validate a local short video from an already approved production manifest. Use only after the script, narration, storyboard, and assets are approved.",
  strict: true,
  input_schema: {
    type: "object",
    properties: {
      manifestPath: {
        type: "string",
        description: "A project-relative path to a validated production manifest. Absolute paths and parent traversal are forbidden.",
      },
      mode: { type: "string", enum: ["preview", "final", "validate-only"] },
    },
    required: ["manifestPath", "mode"],
    additionalProperties: false,
  },
};

const MEDIA_STATES = new Set<ProjectState>([
  "PRODUCTION_MANIFEST_READY",
  "PREVIEW_RENDERED",
  "PREVIEW_APPROVED",
  "FINAL_RENDERED",
]);

export function toolsForState(state: ProjectState): ClaudeToolDefinition[] {
  return MEDIA_STATES.has(state) ? [PRODUCE_SHORT_VIDEO] : [];
}

export function assertNoDisallowedToolCalls(state: ProjectState, calls: ClaudeToolCall[]): void {
  const allowed = new Set(toolsForState(state).map((t) => t.name));
  for (const call of calls) {
    if (!allowed.has(call.name)) {
      throw new ClaudeError(
        "tool_not_allowed",
        `Tool ${call.name} is not available in state ${state}. Nothing was executed locally.`,
        false,
      );
    }
  }
}
