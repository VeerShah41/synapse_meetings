# CHANGELOG

Implementation milestones for the Hintro Meeting Intelligence Service.
Format loosely follows [Keep a Changelog](https://keepachangelog.com/).

## [1.0.0]

### Milestone 1 — Foundation
- Project scaffold: TypeScript (strict), Express, Prisma, Vitest.
- Typed, fully-defaulted environment configuration (`config/env.ts`).
- Prisma schema: `User`, `Meeting`, `Analysis`, `ActionItem`, `Reminder` (SQLite)
  with indexes and a committed initial migration.

### Milestone 2 — Cross-cutting infrastructure
- Unified success/error response envelope.
- Request traceability (`X-Trace-Id` reuse-or-generate) wired before body parsing
  so even malformed-JSON errors carry a trace id.
- Pino structured logging with a request-scoped child logger (status + duration).
- Centralized error handler (AppError / Zod / Prisma → clean envelopes; unknown → 500).
- Zod validation middleware; rate limiting (bonus); Helmet + CORS.

### Milestone 3 — Domain features
- JWT authentication (register / login / me) with bcrypt hashing.
- Meeting management: create, get (with analysis), list with pagination + filtering;
  per-user tenancy isolation.
- Action items: create, status updates, filtering (status / assignee / meeting),
  overdue detection endpoint.

### Milestone 4 — AI analysis & grounding
- Prompt builder rendering transcripts with exact timestamps + hard grounding rules.
- Pluggable LLM provider layer (Anthropic / OpenAI / Groq / Gemini / OpenRouter) via `fetch`.
- Deterministic, fully-grounded heuristic engine (default + automatic fallback).
- `groundAnalysis()` validator: enforces citation existence, the ≥1-citation rule,
  no invented assignees, and de-duplication — regardless of engine.
- `POST /api/meetings/:id/analyze` persists analysis and materialises AI action items.

### Milestone 5 — Reminders & external integration
- Notification channels: Slack, Discord, Telegram (real HTTP) + console fallback.
- Reminder service: overdue detection → cooldown → send → audit history.
- `node-cron` scheduler with overlap guard; manual trigger + history endpoints.

### Milestone 6 — Surface & docs
- System endpoints: `/health`, `/api/evaluation`.
- OpenAPI 3.0 spec served at `/openapi.json` and Swagger UI at `/docs` (public).
- Polished single-page dashboard at `/` (auth, meetings, analysis with clickable
  citations, action-item tracker, reminder runner).

### Milestone 7 — Quality & delivery
- 34 tests (Vitest + Supertest): unit (grounding/heuristic) + integration (all routes).
- Dockerfile (multi-stage) + docker-compose (persistent volume).
- Render Blueprint (`render.yaml`) with persistent disk + health check.
- GitHub Actions CI: install → generate → build → test → docker build.
- Docs: README, DECISIONS, AI_APPROACH, TESTING, CHANGELOG, CHECKLIST.

### Fixed
- Tightened heuristic decision patterns to stop `launch`/`release` mentions being
  misclassified as decisions.
- Reordered trace-id middleware ahead of body parsing so malformed-JSON responses
  include a real trace id.
