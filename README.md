# Hintro — Meeting Intelligence Service

A production-minded backend that turns meeting transcripts into **grounded, cited
intelligence**: AI summaries, decisions, action items, and follow-ups — every
insight traceable to the exact transcript moment it came from. It tracks action
items, detects overdue work, and sends reminders through a **real third-party
integration** on a background schedule.

It ships with a polished single-page dashboard (served at `/`), interactive API
docs (`/docs`), full test coverage, Docker, and CI.

> **TL;DR for evaluators**
> ```bash
> npm install && npm run db:push && npm run dev   # → http://localhost:4000
> ```
> Open `/` for the dashboard, `/docs` for Swagger, `/api/evaluation` for metadata.
> No API keys required — the AI analyzer falls back to a deterministic, fully
> grounded engine out of the box.

---

## Contents
- [Highlights](#highlights)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Quick start (local)](#quick-start-local)
- [Environment variables](#environment-variables)
- [API reference](#api-reference)
- [How the AI grounding works](#how-the-ai-grounding-works)
- [Reminders & external integration](#reminders--external-integration)
- [Deployment](#deployment)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Companion docs](#companion-docs)

---

## Highlights

| Requirement | Where |
|---|---|
| JWT authentication | `src/modules/auth`, `src/middleware/auth.ts` |
| Meetings + transcripts, pagination & filtering | `src/modules/meetings` |
| AI analysis → summary / action items / decisions / follow-ups | `src/ai`, `POST /api/meetings/:id/analyze` |
| **Grounding & citations** (enforced in code) | `src/ai/grounding.ts` |
| Action items + status + filtering | `src/modules/actionItems` |
| Overdue detection (`status != COMPLETED AND dueDate < now`) | `GET /api/action-items/overdue` |
| Scheduled reminder job | `src/jobs/scheduler.ts`, `src/jobs/reminderService.ts` |
| Real third-party integration, used by reminders | `src/notifications` (Slack / Discord / Telegram) |
| Unified response envelope + trace id on every response | `src/lib/response.ts`, `src/middleware/traceId.ts` |
| Structured logging (timestamp, traceId, method, path, status) | `src/middleware/requestLogger.ts`, `src/lib/logger.ts` |
| Validation + centralized error handling | `src/middleware/validate.ts`, `src/middleware/errorHandler.ts` |
| OpenAPI / Swagger (public) | `/docs`, `/openapi.json`, `src/docs/openapi.ts` |
| Health + Evaluation endpoints | `/health`, `/api/evaluation` |
| Bonus: Docker, CI, rate limiting, tests | `Dockerfile`, `.github/workflows/ci.yml`, `src/middleware/rateLimit.ts`, `tests/` |

---

## Architecture

```
            ┌──────────────────────── Express app ────────────────────────┐
 request ─▶ │ traceId → requestLogger → json → cors/helmet → rateLimit     │
            │   → routes (auth | meetings | action-items | reminders)      │
            │   → controller → service → Prisma → SQLite                   │
            │   → unified response envelope                                │
            │ (any throw) → centralized errorHandler → error envelope      │
            └──────────────────────────────────────────────────────────────┘
                          │                              ▲
              analyze ────┘                              │ reminders
                          ▼                              │
           AI analyzer (LLM provider | heuristic) ──▶ grounding validator
                                                         │
            node-cron ──▶ reminderService ──▶ NotificationChannel (Slack/Discord/Telegram/console)
                                  └────────────▶ Reminder history (audit log)
```

Each domain is a self-contained module (`routes → controller → service → schema`)
so responsibilities stay separated and testable. The AI layer is decoupled behind
a provider interface, and grounding is a standalone, unit-tested pure function.

---

## Tech stack

- **Runtime:** Node.js 22, TypeScript (strict)
- **Web:** Express 4
- **DB / ORM:** SQLite + Prisma (one-line swap to Postgres — see `DECISIONS.md`)
- **Auth:** JWT (`jsonwebtoken`) + `bcryptjs`
- **Validation:** Zod
- **Logging:** Pino (structured JSON)
- **Scheduling:** `node-cron`
- **Docs:** OpenAPI 3.0 + `swagger-ui-express`
- **Tests:** Vitest + Supertest
- **AI:** pluggable provider (Anthropic / OpenAI / Groq / Gemini / OpenRouter) with a deterministic grounded fallback — all via native `fetch`, no SDKs

---

## Quick start (local)

Requirements: Node 22+ (works on 20+).

```bash
# 1. install
npm install

# 2. create the database schema (SQLite file at prisma/dev.db)
npm run db:push          # or: npm run db:migrate   (applies committed migrations)

# 3. (optional) seed a demo account + sample meeting + overdue item
npm run db:seed          # login: demo@hintro.dev / password123

# 4. run
npm run dev              # dev (watch) → http://localhost:4000
# or
npm run build && npm start   # production build
```

Then:
- **Dashboard:** http://localhost:4000/
- **Swagger UI:** http://localhost:4000/docs
- **Health:** http://localhost:4000/health
- **Evaluation:** http://localhost:4000/api/evaluation

No `.env` is required — every variable has a safe default. Copy `.env.example`
to `.env` to customise.

---

## Environment variables

Full list in [`.env.example`](.env.example). The important ones:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | HTTP port |
| `CORS_ORIGIN` | `*` | Allowed origins (comma-separated or `*`) |
| `JWT_SECRET` | dev default | **Set in production** |
| `DATABASE_URL` | `file:./dev.db` | Prisma datasource (path is relative to `prisma/`) |
| `LLM_PROVIDER` | `heuristic` | `anthropic` \| `openai` \| `groq` \| `gemini` \| `openrouter` \| `heuristic` |
| `<PROVIDER>_API_KEY` | — | Key for the chosen provider (else auto-falls back to heuristic) |
| `NOTIFICATION_CHANNEL` | `console` | `slack` \| `discord` \| `telegram` \| `console` |
| `SLACK_WEBHOOK_URL` / `DISCORD_WEBHOOK_URL` | — | Incoming webhook URL |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | — | Telegram bot creds |
| `REMINDER_CRON` | `* * * * *` | Scheduler cadence |
| `REMINDER_COOLDOWN_MINUTES` | `1440` | Anti-spam window per item |
| `CANDIDATE_NAME` / `CANDIDATE_EMAIL` / `REPOSITORY_URL` / `DEPLOYED_URL` | placeholders | Shown by `/api/evaluation` |

---

## API reference

All business endpoints return the **unified envelope** and require a Bearer token
(except `register` / `login`). `/health` and `/api/evaluation` return raw bodies
to match the brief's literal contracts.

**Success**
```json
{ "traceId": "…", "success": true, "data": { }, "meta": { } }
```
**Error**
```json
{ "traceId": "…", "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [ ] } }
```

### Auth
| Method | Path | Body |
|---|---|---|
| POST | `/api/auth/register` | `{ email, password, name? }` |
| POST | `/api/auth/login` | `{ email, password }` |
| GET | `/api/auth/me` | — (Bearer) |

### Meetings
| Method | Path | Notes |
|---|---|---|
| POST | `/api/meetings` | `{ title, participants[], meetingDate, transcript[] }` |
| GET | `/api/meetings` | `?page&limit&search&from&to` |
| GET | `/api/meetings/:id` | includes `analysis` if present |
| POST | `/api/meetings/:id/analyze` | grounded AI analysis |

### Action items
| Method | Path | Notes |
|---|---|---|
| POST | `/api/action-items` | `{ task, assignee?, meetingId?, dueDate?, status?, citations? }` |
| GET | `/api/action-items` | `?status&assignee&meetingId&page&limit` |
| GET | `/api/action-items/overdue` | overdue list |
| PATCH | `/api/action-items/:id/status` | `{ status }` |

### Reminders
| Method | Path | Notes |
|---|---|---|
| POST | `/api/reminders/run` | trigger one reminder pass now |
| GET | `/api/reminders` | reminder history (your items) |

### Example flow (curl)

```bash
BASE=http://localhost:4000

# register → grab token
TOKEN=$(curl -s -X POST $BASE/api/auth/register \
  -H 'content-type: application/json' \
  -d '{"email":"me@example.com","password":"password123","name":"Me"}' \
  | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["token"])')

# create a meeting
MID=$(curl -s -X POST $BASE/api/meetings \
  -H "authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{
    "title":"Sprint Planning",
    "participants":["alice@example.com","bob@example.com"],
    "meetingDate":"2026-05-20T10:00:00Z",
    "transcript":[
      {"timestamp":"00:10","speaker":"John","text":"We should launch next Friday."},
      {"timestamp":"00:20","speaker":"Alice","text":"I will prepare release notes."}
    ]}' | python3 -c 'import sys,json;print(json.load(sys.stdin)["data"]["id"])')

# analyze (grounded, cited)
curl -s -X POST $BASE/api/meetings/$MID/analyze -H "authorization: Bearer $TOKEN"

# create an overdue action item and fire reminders
curl -s -X POST $BASE/api/action-items -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"task":"Prepare release notes","assignee":"Alice","dueDate":"2020-01-01T00:00:00Z"}'
curl -s -X POST $BASE/api/reminders/run -H "authorization: Bearer $TOKEN"
```

---

## How the AI grounding works

The brief's most important rule — **no hallucinations, every insight cited** — is
enforced as a *system property*, not a hope about the model:

1. **Prompt** (`src/ai/prompt.ts`) renders the transcript with exact timestamps and
   hard-forbids inventing attendees, decisions, or facts.
2. **Engine** (`src/ai/analyzer.ts`) calls the configured LLM provider, or uses the
   deterministic heuristic extractor when no key is set / the call fails.
3. **Grounding validator** (`src/ai/grounding.ts`) post-processes *every* result:
   - citations whose timestamp isn't in the transcript are removed;
   - any insight left with **zero** valid citations is **dropped** (≥1 citation guaranteed);
   - an assignee that isn't a known participant/speaker is set to `null` (never invented);
   - citations are de-duplicated.

See [`AI_APPROACH.md`](AI_APPROACH.md) for the full strategy and known limitations.

---

## Reminders & external integration

A `node-cron` job (`REMINDER_CRON`, default every minute) runs `runReminderPass()`,
which:
1. finds overdue items (`status != COMPLETED AND dueDate < now`),
2. skips any reminded within `REMINDER_COOLDOWN_MINUTES`,
3. **sends a reminder through the configured external channel** (Slack / Discord /
   Telegram — real HTTP calls), and
4. records every attempt in the `Reminder` audit table.

The integration is actively driven by the workflow (not merely configured). With no
channel set it logs to console so the pipeline is always demonstrable. Trigger a pass
on demand with `POST /api/reminders/run`.

Reminder format matches the brief:
```
Reminder: Prepare release notes
Assigned To: Alice
Due Date: 2026-05-25
```

---

## Deployment

The app is stateless apart from SQLite, exposes `/health`, and enables CORS.

### Docker
```bash
docker build -t hintro .
docker run -p 4000:4000 -e JWT_SECRET=prod-secret hintro
```

### Docker Compose (persistent SQLite volume)
```bash
docker compose up --build      # → http://localhost:4000
```

### Render (Blueprint)
Push to GitHub, then **New + → Blueprint** and select the repo. `render.yaml`
provisions the web service, a 1 GB persistent disk for SQLite, a generated
`JWT_SECRET`, and a `/health` check. Set `CANDIDATE_*` / `DEPLOYED_URL` and any
LLM/notification secrets in the dashboard.

Works equally on Railway / Fly.io / any Node host — set `DATABASE_URL`,
`JWT_SECRET`, run `npx prisma migrate deploy`, then `npm start`.

---

## Testing

```bash
npm test
```

34 tests across 6 suites (Vitest + Supertest) cover auth, validation, tenancy
isolation, meetings, the grounding validator + heuristic engine, analysis
persistence, overdue detection, the reminder workflow, and system endpoints.
See [`TESTING.md`](TESTING.md).

---

## Project structure

```
src/
  app.ts                 # express app factory (middleware order, route mounting)
  index.ts               # entrypoint (db connect, listen, scheduler, graceful shutdown)
  config/env.ts          # typed, defaulted environment config
  lib/                   # logger, prisma, jwt, errors, response envelope, json helpers
  middleware/            # traceId, requestLogger, auth, validate, errorHandler, rateLimit
  modules/
    auth/                # register / login / me
    meetings/            # CRUD + analyze (+ analysis.service.ts)
    actionItems/         # CRUD + status + overdue
    reminders/           # manual trigger + history
    system/              # health + evaluation
  ai/                    # prompt, providers, heuristic, grounding, analyzer
  notifications/         # external integration channels
  jobs/                  # reminderService + cron scheduler
  docs/openapi.ts        # OpenAPI 3.0 spec
prisma/                  # schema, migrations, seed
public/index.html        # dashboard UI
tests/                   # vitest + supertest
```

## Companion docs
- [`DECISIONS.md`](DECISIONS.md) — technical decisions, alternatives, trade-offs
- [`AI_APPROACH.md`](AI_APPROACH.md) — prompt design, citation & hallucination-prevention strategy, limitations
- [`TESTING.md`](TESTING.md) — scenarios, edge cases, limitations
- [`CHANGELOG.md`](CHANGELOG.md) — milestones
- [`CHECKLIST.md`](CHECKLIST.md) — submission checklist
