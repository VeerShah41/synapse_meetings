# AI_APPROACH

How the Meeting Intelligence Service generates insights and — most importantly —
how it **guarantees grounding and citations** rather than hoping the model behaves.

---

## Goal

For a given transcript, produce four kinds of insight:
- **Summary** — key points
- **Action items** — task + assignee
- **Decisions** — what was agreed
- **Follow-up suggestions** — what to revisit

…where **every insight carries ≥1 citation** to the transcript segment(s) it came
from, and **nothing is invented** (no attendees, decisions, outcomes, or facts not
present in the transcript).

---

## Pipeline

```
transcript ─▶ buildAnalysisPrompt ─▶ LLM provider ─┐
                                                     ├─▶ parseModelJson ─▶ groundAnalysis ─▶ result
heuristicAnalyze (default / fallback) ──────────────┘
```

1. **Prompt design** — `src/ai/prompt.ts`
2. **Engine** — `src/ai/analyzer.ts` (+ `providers.ts` / `heuristic.ts`)
3. **Grounding & validation** — `src/ai/grounding.ts`

---

## 1. Prompt design

The prompt does three things deliberately:

- **Renders the transcript with exact timestamps**: `"[00:10] John: We should launch…"`.
  The model can only cite timestamps it can see, and they are listed explicitly as
  the *only* valid citation values.
- **States the grounding rules as hard constraints** — use only what's present;
  never invent attendees/decisions/outcomes/dates; every insight needs ≥1 citation;
  an assignee must be a known participant/speaker or `null`; when unsure, omit.
- **Pins the output contract** — a single JSON object with `summary`, `actionItems`,
  `decisions`, `followUps`, each item shaped `{ text|task, [assignee], citations:[{timestamp}] }`,
  and "respond with ONLY JSON." OpenAI-compatible providers are additionally asked for
  `response_format: json_object`; Gemini for `responseMimeType: application/json`.

Low temperature (0.2) keeps extraction faithful rather than creative.

## 2. Engine selection

`LLM_PROVIDER` chooses the engine. Supported: `anthropic`, `openai`, `groq`,
`gemini`, `openrouter`, and `heuristic` (default). All real providers are called
over native `fetch` with a 30 s timeout — no vendor SDKs.

- If a real provider is configured **and** has credentials → call it.
- If it lacks credentials, or the call/JSON-parse fails → **fall back to the
  heuristic engine** and tag the provider accordingly. `/analyze` never hard-fails.

### The heuristic engine (`heuristic.ts`)

A deterministic, dependency-free extractor used as the default and the safety net.
It scans each transcript segment and classifies it with curated regex patterns:

- **Action items** — intent/commitment language (`I'll`, `we should`, `need to`,
  `prepare`, `send`, `review`…). Assignee is set to the speaker **only** when they
  committed in the first person (`I'll …`); otherwise `null`.
- **Decisions** — explicit decision language (`decided`, `agreed`, `approved`,
  `we'll go with`, `we will ship/launch/release`).
- **Follow-ups** — `follow up`, `next meeting`, `revisit`, `circle back`, deadlines.
- **Summary** — the highest-signal segments (length + keyword score), in order.

Because every produced item is derived verbatim from a real segment and cites that
segment's own timestamp, the heuristic output is **grounded by construction** — it
literally cannot hallucinate. This is why it's a safe default for evaluation.

## 3. Grounding & validation (the guarantee)

`groundAnalysis()` post-processes **whatever** the engine returned, so the
guarantees hold for LLM and heuristic output alike:

1. **Citation existence** — build the set of valid timestamps from the transcript;
   drop any citation not in it.
2. **≥1 citation rule** — any insight (summary/decision/follow-up/action item) left
   with zero valid citations is **dropped entirely**.
3. **No invented attendees** — an action item's `assignee` is kept only if it matches
   a known participant or speaker (case-insensitive; participant email local-parts
   are matched too, so `alice@example.com` ↔ `Alice`). Unknown → `null`, never invented.
4. **De-duplication** — repeated citations are collapsed.
5. **Trimming / type-guards** — non-string text, malformed items, and stray fields
   are discarded defensively.

The function also returns a `GroundingReport` (how many items were dropped /
reassigned), which is logged with the trace id for observability.

This is the core idea: **grounding is a property of the system, enforced in code**,
not a behaviour we merely request from the model.

## Output validation strategy

- Model output is parsed tolerantly (`parseModelJson`): strips markdown fences,
  extracts the outermost `{…}`, and falls back to an empty-but-valid structure on any
  parse failure — a bad completion degrades to "no insights," never a crash.
- The grounding validator is the schema-and-truth gate described above.
- Manually-created action items that reference a meeting are validated too: their
  citations must exist in that meeting's transcript, else `422 UNPROCESSABLE`.

## Persistence

`analyzeAndPersist()` upserts the analysis (re-running overwrites) and materialises
the generated action items as first-class, trackable rows (`source = AI`). A
re-analysis replaces only the AI-sourced items; manually created items are never
touched.

## Known limitations

- **Heuristic summaries are extractive**, not abstractive — they surface the most
  salient lines rather than composing prose. The trade-off is zero hallucination
  risk and full determinism. Configure a real `LLM_PROVIDER` for richer summaries.
- **Pattern coverage is English- and keyword-oriented.** Unusual phrasings may be
  missed by the heuristic engine (favouring precision over recall — better to omit
  than to invent).
- **Timestamp citations are segment-level**, not character spans.
- **No semantic dedup across insight types** — a single strong line can legitimately
  appear as both a decision and an action item if it carries both signals.
- **LLM calls are single-shot** (no self-consistency / multi-sample voting). The
  in-code grounding pass is what protects correctness, so this is acceptable; a
  voting layer would be the next quality step.
