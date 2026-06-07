# CHECKLIST

## Core Requirements

```
[x] Public GitHub repository submitted          (code ready — push steps below)
[~] Application deployed and accessible publicly (deploy config ready: render.yaml / Docker — deploy step below)
[x] README contains setup and run instructions

[x] Authentication implemented
[x] Database models designed and documented
[x] Global error handling implemented
[x] Unified API response format implemented
[x] Request trace ID implemented and included in logs

[x] Meeting analysis endpoint implemented
[x] AI-generated insights include transcript citations
[x] Hallucination prevention / grounding strategy implemented

[x] Action item management implemented
[x] Overdue action item detection implemented
[x] Scheduled reminder job implemented

[x] One real third-party integration implemented
[x] Reminder notifications delivered through integration

[x] Unit tests implemented
[x] Input validation implemented
```

## Bonus Milestones (Optional)

```
[x] Docker support          (Dockerfile multi-stage + docker-compose)
[x] CI/CD pipeline          (GitHub Actions: build + test + docker build)
[ ] Redis caching           (out of scope — SQLite read path is already cheap)
[x] Rate limiting           (express-rate-limit, unified error envelope)
[x] Integration tests       (Supertest across all routes)
```

> Legend: `[x]` done · `[~]` implemented & ready, needs the candidate's account to
> finalize · `[ ]` not implemented.

---

## Finalizing the two account-dependent items

The code, deployment manifests, and docs are complete. These two require your
GitHub / hosting accounts:

**1. Public GitHub repository**
```bash
git init && git add -A && git commit -m "Hintro Meeting Intelligence Service"
gh repo create hintro-meeting-intelligence --public --source=. --push
# (or create the repo in the UI and `git remote add origin … && git push -u origin main`)
```

**2. Live deployment** (Render shown; Railway/Fly/Docker host all work)
- Push to GitHub, then on Render: **New + → Blueprint → select the repo**
  (`render.yaml` provisions the service, disk, health check, and a JWT secret).
- Set `CANDIDATE_NAME`, `CANDIDATE_EMAIL`, `REPOSITORY_URL`, `DEPLOYED_URL`, and any
  LLM / notification secrets in the dashboard.
- Update those same values via env so `GET /api/evaluation` reflects your submission.

After deploying, your three submission URLs are:
- Repository: the GitHub URL
- Live deployment: `https://<your-app>.onrender.com`
- Swagger/OpenAPI: `https://<your-app>.onrender.com/docs`
