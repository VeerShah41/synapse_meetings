# TESTING

## How to run

```bash
npm test          # run once (CI mode)
npm run test:watch
```

Stack: **Vitest** + **Supertest**. A `globalSetup` force-resets a dedicated SQLite
file (`prisma/test.db`) and applies the schema before the suite; each test file
resets the tables in `beforeEach` for isolation. Tests run with `LLM_PROVIDER=heuristic`
and `NOTIFICATION_CHANNEL=console` so they are deterministic and make no network calls.

**Current status: 34 tests across 6 files, all passing.**

| File | Focus |
|---|---|
| `tests/auth.test.ts` | register/login, validation, duplicates, route protection, trace id |
| `tests/meetings.test.ts` | create/read, pagination, validation, tenant isolation, 404/400 |
| `tests/actionItems.test.ts` | create, status updates, filtering, citation grounding, overdue |
| `tests/analyze.test.ts` | grounded analysis, persistence, AI-item materialisation |
| `tests/grounding.unit.test.ts` | pure unit tests for the grounding validator + heuristic engine |
| `tests/reminders.test.ts` | reminder workflow, cooldown, history, system endpoints, malformed JSON |

---

## Test scenarios executed

### Authentication
- Register returns a token inside the unified envelope (with `traceId`).
- Invalid email → `400 VALIDATION_ERROR` with per-field `details`.
- Password shorter than 8 chars → `400`.
- Duplicate email → `409 CONFLICT`.
- Login: correct creds → token; wrong password → `401 UNAUTHORIZED`.
- Protected route without a token → `401`.
- An incoming `X-Trace-Id` is echoed in the body and response header.

### Meetings
- Create + read-back; participants and transcript round-trip correctly.
- Participants must be valid emails; invalid `meetingDate` rejected.
- Pagination metadata (`total`, `totalPages`, `hasNext`) is correct.
- **Tenant isolation:** user B gets `404` (not `403`) for user A's meeting.
- Non-existent id → `404`; malformed (non-UUID) id → `400`.

### AI analysis & grounding
- Analyze returns insights where **every** summary/decision/follow-up/action item
  has ≥1 citation and **all** citation timestamps exist in the transcript.
- A real decision ("ship the new dashboard") is grounded at its timestamp.
- Analysis is persisted on the meeting; AI action items are materialised with citations.
- Re-analysis replaces AI items but **preserves** manually-created ones.
- **Grounding unit tests:** hallucinated citations dropped; insights with no valid
  citation dropped; invented assignee → `null`; participant email local-part matches
  a first-name assignee; duplicate citations collapsed.

### Action items & overdue
- Create standalone item; update status PENDING → IN_PROGRESS.
- Invalid status value → `400 VALIDATION_ERROR`.
- Citations not in the linked meeting's transcript → `422 UNPROCESSABLE`; valid ones accepted.
- Filter by `status` and `assignee`.
- Overdue detection: only `status != COMPLETED AND dueDate < now` is returned; a
  completed past-due item and a future-due item are excluded.

### Reminders & system
- A reminder pass over an overdue item sends (console) and records a `SENT` row whose
  message matches the brief's format (`Reminder / Assigned To / Due Date`).
- Cooldown: a second immediate pass `skips` instead of re-sending.
- Reminder history is exposed and scoped to the caller's items.
- `GET /health` → raw `{ status: "UP" }`; `GET /api/evaluation` → metadata;
  `GET /openapi.json` → public spec.
- Malformed JSON body → `400 BAD_REQUEST` **with** a real trace id (regression test
  for middleware ordering).

---

## Edge cases considered

- Malformed JSON request bodies (don't crash; trace id preserved).
- Unknown routes → unified `404` envelope.
- Missing/!Bearer Authorization header → clear `401` message.
- Empty transcript / empty participants → validation errors.
- LLM provider configured without a key → automatic, logged fallback to heuristic.
- LLM returns prose-wrapped or fenced JSON → tolerant parsing; total garbage →
  empty-but-valid analysis rather than an exception.
- Duplicate / out-of-transcript citations from the model → stripped.
- Reminder re-runs → cooldown prevents spam; every attempt audited.

---

## Limitations discovered / not covered

- **No live-network tests** for the real LLM providers or Slack/Discord/Telegram
  delivery — these need secrets and would be flaky in CI. The provider/notifier
  code paths are exercised manually; the abstractions are unit-tested up to the
  `fetch` boundary. Adding `nock`-style HTTP mocks is the natural next step.
- **Rate limiting** is disabled under `NODE_ENV=test` (so the suite isn't throttled),
  so its behaviour is verified manually rather than in automated tests.
- **The cron scheduler** is tested via `runReminderPass()` directly rather than by
  advancing time through `node-cron`; the scheduling wrapper is thin.
- **Load/concurrency** testing is out of scope for this assignment.
