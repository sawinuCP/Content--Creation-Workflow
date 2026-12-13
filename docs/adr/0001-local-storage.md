# ADR 0001 — Local folder storage, JSON state

- Status: Accepted
- Date: 2026-12-03

## Decision

All projects, skills, models, and outputs live under a configurable local root. State is JSON files plus append-only event logs. No PostgreSQL, S3, or multi-user auth.

## Consequences

- Paths inside artifacts are project-relative; the runtime resolves and contains them.
- Writes are atomic (temp file + rename) under a project lock.
- SQLite may be added later without changing the public workflow.
