import type { AnalysisResult, GeneratedActionItem, Insight, TranscriptSegment } from '../types/domain';

/**
 * Deterministic, fully-grounded analyzer used when no LLM key is configured (or
 * as the fallback when an LLM call fails). It never invents anything: every
 * produced item is derived verbatim from a transcript segment and cites that
 * segment's own timestamp. This guarantees the service can always return a
 * grounded, cited analysis — even with zero external dependencies.
 */

const ACTION_PATTERNS = [
  /\bi'?ll\b/,
  /\bi will\b/,
  /\bi'?m going to\b/,
  /\bwe (should|need to|will|have to|must)\b/,
  /\b(should|need to|going to|have to|plan to|plans to)\b/,
  /\b(prepare|send|follow up|create|schedule|set up|draft|review|update|fix|complete|deliver|assign|handle)\b/,
];
const FIRST_PERSON = [/\bi'?ll\b/, /\bi will\b/, /\bi'?m going to\b/, /\bi'?ll be\b/];
const DECISION_PATTERNS = [
  /\b(decided|decision|agreed|approved|concluded|settled|finaliz)/,
  /\bwe'?ll go with\b/,
  /\bwe (will|are going to|have decided to) (launch|ship|release|use|adopt|go)\b/,
];
const FOLLOWUP_PATTERNS = [
  /\bfollow up\b/,
  /\bnext (meeting|week|time|sprint)\b/,
  /\bcircle back\b/,
  /\brevisit\b/,
  /\bcheck in\b/,
  /\b(tomorrow|deadline|by (mon|tue|wed|thu|fri|sat|sun))/,
  /\bremind\b/,
];

const matchesAny = (text: string, patterns: RegExp[]) => patterns.some((p) => p.test(text));

function cite(seg: TranscriptSegment) {
  return [{ timestamp: seg.timestamp }];
}

function clip(text: string, max = 280): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function heuristicAnalyze(input: {
  transcript: TranscriptSegment[];
  participants: string[];
}): AnalysisResult {
  const { transcript } = input;

  const actionItems: GeneratedActionItem[] = [];
  const decisions: Insight[] = [];
  const followUps: Insight[] = [];

  for (const seg of transcript) {
    const lower = seg.text.toLowerCase();

    if (matchesAny(lower, ACTION_PATTERNS) && actionItems.length < 25) {
      actionItems.push({
        task: clip(seg.text),
        // Only attribute when the speaker committed in first person — otherwise leave unassigned.
        assignee: matchesAny(lower, FIRST_PERSON) ? seg.speaker : null,
        citations: cite(seg),
      });
    }
    if (matchesAny(lower, DECISION_PATTERNS) && decisions.length < 15) {
      decisions.push({ text: clip(seg.text), citations: cite(seg) });
    }
    if (matchesAny(lower, FOLLOWUP_PATTERNS) && followUps.length < 15) {
      followUps.push({ text: clip(seg.text), citations: cite(seg) });
    }
  }

  // Summary: highest-signal segments (longer + keyword-bearing), in transcript order.
  const scored = transcript
    .map((seg, idx) => ({ seg, idx, score: scoreSegment(seg) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .sort((a, b) => a.idx - b.idx);

  const summary: Insight[] = scored.map(({ seg }) => ({
    text: clip(`${seg.speaker}: ${seg.text}`),
    citations: cite(seg),
  }));

  return { summary, actionItems, decisions, followUps };
}

function scoreSegment(seg: TranscriptSegment): number {
  const lower = seg.text.toLowerCase();
  let score = Math.min(seg.text.length, 200) / 40; // longer ≈ more substantive, capped
  if (matchesAny(lower, ACTION_PATTERNS)) score += 2;
  if (matchesAny(lower, DECISION_PATTERNS)) score += 2.5;
  if (matchesAny(lower, FOLLOWUP_PATTERNS)) score += 1;
  return score;
}
