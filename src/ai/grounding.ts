import type {
  AnalysisResult,
  Citation,
  GeneratedActionItem,
  Insight,
  TranscriptSegment,
} from '../types/domain';

export interface GroundingReport {
  droppedSummary: number;
  droppedDecisions: number;
  droppedFollowUps: number;
  droppedActionItems: number;
  reassignedToNull: number;
}

/**
 * Code-level enforcement of the grounding & citation requirement. Regardless of
 * what the LLM returned, this guarantees the persisted/returned analysis:
 *   - contains ONLY citations whose timestamp exists in the transcript,
 *   - drops any insight left with zero valid citations (every insight needs ≥1),
 *   - never keeps an invented attendee as an assignee (unknown → null),
 *   - de-duplicates citations and trims text.
 *
 * This is what makes hallucination prevention a property of the system, not a
 * hope about the model.
 */
export function groundAnalysis(
  raw: AnalysisResult,
  transcript: TranscriptSegment[],
  participants: string[],
): { analysis: AnalysisResult; report: GroundingReport } {
  const validTimestamps = new Set(transcript.map((s) => s.timestamp));

  // Known people = participants (full email + local part) ∪ transcript speakers.
  const knownPeople = new Set<string>();
  for (const s of transcript) knownPeople.add(norm(s.speaker));
  for (const p of participants) {
    knownPeople.add(norm(p));
    const local = p.includes('@') ? p.split('@')[0] : p;
    if (local) knownPeople.add(norm(local));
  }

  const report: GroundingReport = {
    droppedSummary: 0,
    droppedDecisions: 0,
    droppedFollowUps: 0,
    droppedActionItems: 0,
    reassignedToNull: 0,
  };

  const groundInsights = (items: Insight[] | undefined, key: keyof GroundingReport): Insight[] => {
    const out: Insight[] = [];
    for (const item of items ?? []) {
      const text = typeof item?.text === 'string' ? item.text.trim() : '';
      const citations = validCitations(item?.citations, validTimestamps);
      if (text && citations.length > 0) out.push({ text, citations });
      else (report[key] as number)++;
    }
    return out;
  };

  const summary = groundInsights(raw.summary, 'droppedSummary');
  const decisions = groundInsights(raw.decisions, 'droppedDecisions');
  const followUps = groundInsights(raw.followUps, 'droppedFollowUps');

  const actionItems: GeneratedActionItem[] = [];
  for (const item of raw.actionItems ?? []) {
    const task = typeof item?.task === 'string' ? item.task.trim() : '';
    const citations = validCitations(item?.citations, validTimestamps);
    if (!task || citations.length === 0) {
      report.droppedActionItems++;
      continue;
    }
    let assignee: string | null = null;
    if (item.assignee && typeof item.assignee === 'string') {
      if (knownPeople.has(norm(item.assignee))) assignee = item.assignee.trim();
      else report.reassignedToNull++;
    }
    actionItems.push({ task, assignee, citations });
  }

  return { analysis: { summary, actionItems, decisions, followUps }, report };
}

function norm(s: string): string {
  return s.trim().toLowerCase();
}

/** Keep only citations whose timestamp exists; de-duplicate. */
function validCitations(citations: Citation[] | undefined, valid: Set<string>): Citation[] {
  const seen = new Set<string>();
  const out: Citation[] = [];
  for (const c of citations ?? []) {
    const ts = typeof c?.timestamp === 'string' ? c.timestamp.trim() : '';
    if (ts && valid.has(ts) && !seen.has(ts)) {
      seen.add(ts);
      out.push({ timestamp: ts });
    }
  }
  return out;
}
