import type { ModelRouteConfig } from "./routing.js";
import type { UsageTokens } from "./pricing.js";

export type ProviderCapabilities = {
  structuredOutputs: boolean;
  strictTools: boolean;
  tokenCounting: boolean;
};

export type ClaudeEndpointConfig = {
  provider: string;
  baseUrl: string;
  apiKeyEnv: string;
  anthropicVersion: string;
  timeoutMs: number;
  models: ModelRouteConfig;
  capabilities?: ProviderCapabilities;
};

export type ClaudeToolDefinition = {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
  strict?: boolean;
};

export type ClaudeToolCall = {
  name: string;
  arguments: Record<string, unknown>;
  id?: string;
};

export type ClaudeRequest = {
  model: string;
  system: string;
  user: string;
  maxTokens?: number;
  outputSchema?: Record<string, unknown>;
  tools?: ClaudeToolDefinition[];
  enablePromptCache?: boolean;
  signal?: AbortSignal;
};

export type ClaudeResponse = {
  id: string;
  model: string;
  text: string;
  stopReason: string;
  usage: UsageTokens;
  toolCalls: ClaudeToolCall[];
  cached: boolean;
};

export type CountTokensResult = {
  inputTokens: number;
};

export type ClaudeTransport = {
  messages(req: ClaudeRequest): Promise<ClaudeResponse>;
  countTokens?(req: Pick<ClaudeRequest, "model" | "system" | "user" | "tools">): Promise<CountTokensResult>;
};
