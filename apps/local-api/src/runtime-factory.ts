import path from "node:path";
import {
  createClaudeClient,
  createFetchTransport,
  createMockTransport,
  createReplayTransport,
  loadEndpointConfig,
  replayDirFromEnv,
  resolveReplayMode,
} from "@content-workflow/claude-client";
import { loadAppConfig, repoRootFromHere } from "@content-workflow/local-storage";
import { createSkillCatalog } from "@content-workflow/skill-loader";
import { createStageRuntime, mockClaudeResponse, type StageRuntime } from "@content-workflow/stage-runtime";

export async function buildStageRuntime(mock: boolean): Promise<StageRuntime> {
  const repoRoot = repoRootFromHere();
  const app = await loadAppConfig();
  const endpoint = await loadEndpointConfig(repoRoot);
  const catalog = await createSkillCatalog(path.join(repoRoot, "skills"));
  if (mock) {
    const client = createClaudeClient(
      { ...endpoint, provider: "mock" },
      createMockTransport((req) => mockClaudeResponse(req)),
    );
    return createStageRuntime({ client, catalog, budgetUsd: app.budgetUsd });
  }
  const replayMode = resolveReplayMode();
  if (replayMode) {
    if (replayMode === "record" && !process.env[endpoint.apiKeyEnv]) {
      throw new Error(`${endpoint.apiKeyEnv} is not set. Record mode needs a live Claude call.`);
    }
    const client = createClaudeClient(
      { ...endpoint, provider: replayMode },
      createReplayTransport({
        mode: replayMode,
        dir: replayDirFromEnv(repoRoot),
        live: replayMode === "record" ? createFetchTransport(endpoint) : undefined,
      }),
    );
    return createStageRuntime({ client, catalog, budgetUsd: app.budgetUsd });
  }
  if (!process.env[endpoint.apiKeyEnv]) {
    throw new Error(`${endpoint.apiKeyEnv} is not set. Pass --mock to run without Claude, set LLM_MODE=replay, or set the key. No project files were changed.`);
  }
  const client = createClaudeClient(endpoint);
  return createStageRuntime({ client, catalog, budgetUsd: app.budgetUsd });
}
