# INSTRUCTION — get Hintro fully working & submitted

Follow top to bottom. Every command is copy-paste. Nothing here is optional unless
it says **(optional)**. Estimated time: ~20–30 min including deploy.

Project root in all commands:
```bash
cd /Users/ritikgotbusy/hintro
```

---

## 0. Prerequisites (one-time)

| Tool | Check | If missing |
|---|---|---|
| Node 20+ | `node -v` | install from nodejs.org (you have v22 ✓) |
| npm | `npm -v` | comes with Node |
| Git | `git --version` | comes with macOS / xcode-cli |
| GitHub CLI **(for push)** | `gh --version` | `brew install gh` |

You do **not** need a database server, Docker, or any API key to run it — see Step 1.

---

## 1. Run it locally (zero config — works immediately)

```bash
npm install                # install deps (~1 min)
npm run db:push            # create the SQLite database (prisma/dev.db)
npm run db:seed            # (optional) demo data: demo@hintro.dev / password123
npm run dev                # start → http://localhost:4000
```

Open these to confirm it's alive:
- Dashboard → http://localhost:4000
- Swagger docs → http://localhost:4000/docs
- Health → http://localhost:4000/health  (should show `{"status":"UP"}`)

> In this mode AI uses the built-in **heuristic** engine (no key) and reminders log
> to the **console**. Everything is fully functional. Steps 3–4 wire up the *real*
> Groq + Slack integrations.

Stop the server anytime with **Ctrl-C**.

---

## 2. Create your `.env` file

```bash
cp .env.example .env
```

Open `.env` and fill these. **Bold = you must change for a real/graded submission.**

| Variable | Enter this | Notes |
|---|---|---|
| `PORT` | `4000` | local port |
| `CORS_ORIGIN` | `*` | allow all (required for evaluation) |
| **`JWT_SECRET`** | any long random string | e.g. run `openssl rand -hex 32` and paste it |
| `JWT_EXPIRES_IN` | `7d` | token lifetime |
| `DATABASE_URL` | `file:./dev.db` | leave as-is locally |
| `LLM_PROVIDER` | `heuristic` **or** `groq` | `groq` needs Step 3 |
| `GROQ_API_KEY` | *(empty, or key from Step 3)* | only if `LLM_PROVIDER=groq` |
| `NOTIFICATION_CHANNEL` | `console` **or** `slack` | `slack` needs Step 4 |
| `SLACK_WEBHOOK_URL` | *(empty, or URL from Step 4)* | only if channel = `slack` |
| `REMINDER_CRON` | `* * * * *` | runs every minute |
| `REMINDER_COOLDOWN_MINUTES` | `1440` | don't re-nag same item within 24h |
| **`CANDIDATE_NAME`** | your full name | shown on `/api/evaluation` |
| **`CANDIDATE_EMAIL`** | your email | shown on `/api/evaluation` |
| **`REPOSITORY_URL`** | your GitHub repo URL (Step 6) | fill after pushing |
| **`DEPLOYED_URL`** | your live URL (Step 7) | fill after deploying |

> After editing `.env`, restart the server (Ctrl-C, then `npm run dev`) for changes
> to take effect.

---

## 3. (optional but recommended) Turn on real Groq AI

Free, ~1 minute.

1. Go to **https://console.groq.com/keys** → sign in → **Create API Key** → copy it
   (starts with `gsk_...`).
2. In `.env` set:
   ```env
   LLM_PROVIDER=groq
   GROQ_API_KEY=gsk_your_key_here
   ```
3. Restart the server. Now `POST /api/meetings/:id/analyze` uses Groq (Llama 3.3 70B).
   If the key is wrong/missing, it automatically falls back to the heuristic engine —
   it never crashes.

(Leave `LLM_PROVIDER=heuristic` if you'd rather not use a key — it still produces
grounded, cited output.)

---

## 4. (optional but recommended) Turn on real Slack reminders

Free, ~3 minutes.

1. Go to **https://api.slack.com/apps** → **Create New App** → **From scratch** →
   name it, pick your workspace.
2. Left sidebar → **Incoming Webhooks** → toggle **On**.
3. **Add New Webhook to Workspace** → choose a channel → **Allow** → copy the
   **Webhook URL** (looks like `https://hooks.slack.com/services/T.../B.../xxxx`).
4. In `.env` set:
   ```env
   NOTIFICATION_CHANNEL=slack
   SLACK_WEBHOOK_URL=https://hooks.slack.com/services/your/webhook/url
   ```
5. Restart the server. Overdue reminders now post to your Slack channel.

(Leave `NOTIFICATION_CHANNEL=console` to skip — reminders just log to the terminal.)

---

## 5. Verify the whole flow works

In the **dashboard** (http://localhost:4000):
1. Click **⚡ Issue a demo press pass** (or sign in with `demo@hintro.dev` / `password123`).
2. In **File a Meeting** → click **Load sample copy** → **File it**.
3. Open the meeting → click **✦ Analyze** → you get Summary / Action Items / Decisions
   / Follow-ups, each with `¶ timestamp` citation chips (click one → jumps to the
   transcript line).
4. In **The Action Ledger** add a task with a **past** due date → it shows **OVERDUE**.
5. Click **▶ Run wire** → reminder is sent (Slack if configured, else console) and
   appears in **The Wire** log.

Or verify by API:
```bash
curl -s http://localhost:4000/health
curl -s http://localhost:4000/api/evaluation
```

Run the test suite (should print **34 passed**):
```bash
npm test
```

---

## 6. Push to a public GitHub repo

```bash
gh auth login          # one-time: pick GitHub.com → HTTPS → login via browser
git add -A
git commit -m "Hintro Meeting Intelligence Service"
gh repo create hintro-meeting-intelligence --public --source=. --push
```

Copy the resulting repo URL (e.g. `https://github.com/<you>/hintro-meeting-intelligence`)
→ put it in `.env` as `REPOSITORY_URL`.

> No `gh`? Create an empty public repo on github.com, then:
> ```bash
> git remote add origin https://github.com/<you>/hintro-meeting-intelligence.git
> git branch -M main && git push -u origin main
> ```

---

## 7. Deploy publicly (Render — free, ~5 min)

`render.yaml` is already in the repo, so this is mostly clicking.

1. Go to **https://render.com** → sign up / log in with GitHub.
2. **New +** → **Blueprint** → select your `hintro-meeting-intelligence` repo → **Apply**.
3. Render reads `render.yaml` and creates the web service + a 1 GB disk + a generated
   `JWT_SECRET` + a `/health` check automatically.
4. In the service's **Environment** tab, set these (the ones marked `sync: false`):
   | Key | Value |
   |---|---|
   | `CANDIDATE_NAME` | your name |
   | `CANDIDATE_EMAIL` | your email |
   | `REPOSITORY_URL` | your GitHub URL |
   | `DEPLOYED_URL` | your Render URL (see next step) |
   | `LLM_PROVIDER` | `groq` (and add `GROQ_API_KEY`) — or leave `heuristic` |
   | `NOTIFICATION_CHANNEL` | `slack` (and add `SLACK_WEBHOOK_URL`) — or leave `console` |
5. After the first deploy, Render gives you a URL like
   `https://hintro-meeting-intelligence.onrender.com`. Put it in the `DEPLOYED_URL`
   env var (step 4) and **Save** → it redeploys.
6. Confirm:
   - `https://<your-app>.onrender.com/health` → `{"status":"UP"}`
   - `https://<your-app>.onrender.com/docs` → Swagger
   - `https://<your-app>.onrender.com/api/evaluation` → your details

> Free Render instances sleep after inactivity; the first request after idle takes
> ~30s to wake. That's normal.

**Alternative hosts:** Railway / Fly.io / any Node host — set `DATABASE_URL`,
`JWT_SECRET`, build with `npm install && npm run build`, start with
`npx prisma migrate deploy && npm start`. Docker: `docker compose up --build`.

---

## 8. What to submit

| # | Item | Value |
|---|---|---|
| 1 | Public GitHub repo | `https://github.com/<you>/hintro-meeting-intelligence` |
| 2 | Live deployment URL | `https://<your-app>.onrender.com` |
| 3 | Swagger / OpenAPI URL | `https://<your-app>.onrender.com/docs` |

Everything else the brief asks for (README, DECISIONS, AI_APPROACH, TESTING,
CHANGELOG, CHECKLIST) is already in the repo.

---

## 9. Quick command reference

```bash
npm run dev        # local dev with auto-reload
npm run build      # compile TypeScript → dist/
npm start          # run the built app
npm test           # run the 34 tests
npm run db:push    # create/update the SQLite schema
npm run db:seed    # load demo account + sample meeting
npm run db:migrate # apply committed migrations (used in production)
```

---

## 10. Troubleshooting

| Symptom | Fix |
|---|---|
| `PrismaClientInitializationError` / no table | run `npm run db:push` |
| Port 4000 in use | `lsof -ti tcp:4000 \| xargs kill -9` then restart |
| `.env` changes not taking effect | restart the server (Ctrl-C → `npm run dev`) |
| `401 Unauthorized` on API calls | log in first; send `Authorization: Bearer <token>` |
| Analyze returns `provider: "heuristic (fallback…)"` | your `GROQ_API_KEY` is wrong/expired — fix it or set `LLM_PROVIDER=heuristic` |
| Slack reminder not arriving | check `SLACK_WEBHOOK_URL`; the reminder history `detail` shows the HTTP error |
| `/api/evaluation` shows placeholder name | set `CANDIDATE_NAME`/`CANDIDATE_EMAIL` etc. and restart/redeploy |
| Render deploy fails on migrate | ensure `DATABASE_URL=file:/data/prod.db` and the disk is mounted at `/data` (the blueprint sets both) |
