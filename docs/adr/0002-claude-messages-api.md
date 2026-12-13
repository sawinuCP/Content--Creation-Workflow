# ADR 0002 — Direct Anthropic Messages API (Option A)

- Status: Accepted
- Date: 2026-12-03

## Decision

Call Claude through our own `ClaudeClient` and skill loader (blueprint Option A), not the Claude Agent SDK and not MCP.

Default routing: Haiku 5.5 except Sonnet 5.5 for script and storyboard. Opus only on explicit escalation.

## Consequences

- Routing, approvals, and tool allow-lists stay in application code.
- `ANTHROPIC_API_KEY` never enters git; missing key must fail closed with no project mutation.
- Provider base URL is configurable for compatible endpoints after contract tests.
