# DECISIONS

Key technical decisions, the alternatives considered, and the trade-offs. The
guiding principle from the brief: *a simple, well-engineered solution is preferred
over an overly complex one.*

---

## 1. Language & framework — TypeScript + Express

**Chosen:** Node.js 22 + TypeScript (strict) + Express 4.

**Why:** Express is the smallest, most universally understood Node web framework;
strict TypeScript gives compile-time safety across the request → service → DB path
without ceremony. The combination is boring in the best way — easy to read, easy
to evaluate.

**Alternatives:** NestJS (more structure, but heavy DI/decorator overhead for a
service this size); Fastify (faster, slightly less ubiquitous). 

**Trade-off:** Express needs a little manual wiring (async error forwarding, a
typed response helper) that a batteries-included framework provides. I added thin,
explicit helpers (`asyncHandler`, `sendSuccess`/`sendError`) rather than adopting a
large framework — the wiring is a few files and stays legible.

---

## 2. Database — SQLite + Prisma

**Chosen:** SQLite as the datasource, Prisma as the ORM.

**Why:**
- **Zero external services.** The app boots and runs (and the test suite runs in
  CI) with no database server to provision — ideal for evaluation and free-tier
  deployment.
- **Prisma** gives a typed client, a declarative schema, real migrations, and a
  **one-line switch to Postgres** (`provider = "postgresql"`) if scale demands it.

**Alternatives:** Postgres (best for production concurrency, but adds a required
service); MongoDB (document model fits transcripts, but loses relational integrity
for action items/reminders); raw SQL (more control, more boilerplate).

**Trade-offs & how they're handled:**
- SQLite has **no native enum/array/JSON types**. Enum-like fields (`status`,
  `source`, `channel`) are `TEXT` constrained by Zod + TS string unions. Naturally
  document-shaped data (`transcript`, `citations`, `participants`) is stored as
  JSON strings — these are always read as a unit with their parent row, so the
  denormalisation is deliberate. **Everything that must be queried** (action items
  by status/assignee/meeting, reminders, meetings by owner/date) is a first-class,
  indexed column.
- SQLite write concurrency is single-writer. Fine for this workload; Postgres is
  the documented upgrade path.
- On ephemeral hosts the file resets on redeploy — `render.yaml` mounts a 1 GB
  persistent disk, and `docker-compose.yml` uses a named volume.

---

## 3. Authentication — JWT (stateless)

**Chosen:** JWT bearer tokens, `bcryptjs`-hashed passwords (10 rounds).

**Why:** Stateless tokens need no server-side session store, scale horizontally,
and are trivial for an evaluator to use (one header). The auth guard is a single
middleware (`requireAuth`) that verifies the token and populates `req.user`.

**Alternatives:** Server-side sessions (require a session store — Redis/DB — and
sticky considerations; more moving parts); OAuth/social (out of scope, needs a
provider). 

**Trade-offs:** JWTs can't be revoked before expiry without a denylist. Mitigated
with a short-ish default lifetime (`JWT_EXPIRES_IN=7d`, configurable) and the login
path runs a constant bcrypt compare even for unknown emails to reduce user-
enumeration timing signal. For a revocation requirement, a token-version column or
Redis denylist would be the next step.

---

## 4. AI integration — provider abstraction + grounded heuristic fallback

**Chosen:** A provider interface (`src/ai/providers.ts`) supporting Anthropic,
OpenAI, Groq, Gemini, and OpenRouter via native `fetch`, plus a deterministic
**heuristic** engine that is the default and the fallback.

**Why:**
- "Use any LLM provider" → don't lock into one; selectable by `LLM_PROVIDER`.
- The grading deployment may have **no API key**. The heuristic engine guarantees
  the `/analyze` endpoint always returns **grounded, cited** output with zero
  external dependencies, so the feature is always demonstrable and never flaky.
- Grounding is enforced in code regardless of engine (see `AI_APPROACH.md`).

**Alternatives:** A single hard-coded provider (simpler, but brittle without a key
and not "any provider"); LangChain (heavy abstraction, unnecessary for one
well-shaped call).

**Trade-off:** The heuristic engine is pattern-based, so its summaries are
extractive rather than abstractive. That's an explicit, documented limitation — and
the right default for correctness-over-cleverness, since it cannot hallucinate.

---

## 5. External integration — pluggable notification channel

**Chosen:** A `NotificationChannel` abstraction with **Slack**, **Discord**, and
**Telegram** implementations (real HTTP), defaulting to a console channel.

**Why:** Webhooks (Slack/Discord) are the lowest-friction real integrations — a URL
and a POST. Telegram is included because the brief's own evaluation example names
it. The channel is **actively used by the reminder workflow**, satisfying "must be
actively used … not simply configured." Console fallback keeps the pipeline
demonstrable when no channel is configured.

**Alternatives:** Email (Resend/SendGrid — needs a verified domain/API key);
Notion/Google Calendar (heavier OAuth). Webhooks win on setup-cost for a reviewer.

**Trade-off:** Webhooks are fire-and-forget with limited delivery guarantees. The
reminder service records every attempt (SENT/FAILED + provider detail) in an audit
table and applies a cooldown to avoid duplicate sends.

---

## 6. Project structure — feature modules

**Chosen:** Feature-first modules (`modules/<feature>/{routes,controller,service,
schemas}`), with cross-cutting concerns in `lib/` and `middleware/`, and the AI and
jobs layers isolated.

**Why:** Each feature is independently readable and testable; controllers stay thin
(HTTP only), services hold business logic, schemas own validation. The AI grounding
logic is a pure function, unit-tested in isolation.

**Alternative:** Layer-first (`controllers/`, `services/`, …) — fine at small size
but scatters a feature across folders as it grows.

**Trade-off:** Slightly more directories up front; pays off in locality and testability.

---

## 7. Cross-cutting: response envelope, trace id, logging, errors

- **Unified envelope** via `sendSuccess`/`sendError` so no handler hand-rolls a
  response shape. `/health` and `/api/evaluation` are intentionally raw to match the
  brief's literal contracts (they're consumed by infra/grading tooling).
- **Trace id** middleware runs **first** (before body parsing) so even malformed-JSON
  errors carry a trace id. It reuses an incoming `X-Trace-Id` or generates a UUID and
  echoes it in the response header.
- **Pino** structured logs; a request-scoped child logger carries
  `traceId/method/path` and logs status + duration on finish.
- **Centralized error handler** maps `AppError`, Zod, and Prisma errors to clean
  envelopes; anything unexpected becomes a 500 with the internals logged (never
  leaked). The app fails gracefully — bad input cannot crash it.
