import { describe, it, expect } from 'vitest';
import { groundAnalysis } from '../src/ai/grounding';
import { heuristicAnalyze } from '../src/ai/heuristic';
import type { AnalysisResult, TranscriptSegment } from '../src/types/domain';

const transcript: TranscriptSegment[] = [
  { timestamp: '00:10', speaker: 'John', text: 'We should launch next Friday.' },
  { timestamp: '00:20', speaker: 'Alice', text: 'I will prepare release notes.' },
  { timestamp: '00:35', speaker: 'Bob', text: 'We decided to ship the new dashboard.' },
];
const participants = ['alice@example.com', 'bob@example.com'];

describe('groundAnalysis (hallucination prevention)', () => {
  it('drops insights whose citation is not in the transcript', () => {
    const raw: AnalysisResult = {
      summary: [
        { text: 'real point', citations: [{ timestamp: '00:10' }] },
        { text: 'hallucinated point', citations: [{ timestamp: '99:99' }] },
        { text: 'no citation', citations: [] },
      ],
      actionItems: [],
      decisions: [],
      followUps: [],
    };
    const { analysis, report } = groundAnalysis(raw, transcript, participants);
    expect(analysis.summary).toHaveLength(1);
    expect(analysis.summary[0]!.text).toBe('real point');
    expect(report.droppedSummary).toBe(2);
  });

  it('nulls an invented assignee but keeps a grounded task', () => {
    const raw: AnalysisResult = {
      summary: [],
      actionItems: [
        { task: 'prepare notes', assignee: 'Alice', citations: [{ timestamp: '00:20' }] },
        { task: 'do thing', assignee: 'Mallory (not present)', citations: [{ timestamp: '00:10' }] },
      ],
      decisions: [],
      followUps: [],
    };
    const { analysis, report } = groundAnalysis(raw, transcript, participants);
    expect(analysis.actionItems).toHaveLength(2);
    expect(analysis.actionItems[0]!.assignee).toBe('Alice');
    expect(analysis.actionItems[1]!.assignee).toBeNull();
    expect(report.reassignedToNull).toBe(1);
  });

  it('matches assignee against participant email local-part', () => {
    const raw: AnalysisResult = {
      summary: [],
      actionItems: [{ task: 't', assignee: 'bob', citations: [{ timestamp: '00:35' }] }],
      decisions: [],
      followUps: [],
    };
    const { analysis } = groundAnalysis(raw, transcript, participants);
    expect(analysis.actionItems[0]!.assignee).toBe('bob');
  });

  it('de-duplicates repeated citations', () => {
    const raw: AnalysisResult = {
      summary: [{ text: 'x', citations: [{ timestamp: '00:10' }, { timestamp: '00:10' }] }],
      actionItems: [],
      decisions: [],
      followUps: [],
    };
    const { analysis } = groundAnalysis(raw, transcript, participants);
    expect(analysis.summary[0]!.citations).toHaveLength(1);
  });
});

describe('heuristicAnalyze', () => {
  it('extracts grounded, cited insights from a transcript', () => {
    const result = heuristicAnalyze({ transcript, participants });
    // every produced item must carry at least one citation that exists in the transcript
    const valid = new Set(transcript.map((s) => s.timestamp));
    const all = [...result.summary, ...result.decisions, ...result.followUps];
    for (const i of all) {
      expect(i.citations.length).toBeGreaterThan(0);
      for (const c of i.citations) expect(valid.has(c.timestamp)).toBe(true);
    }
    expect(result.actionItems.length).toBeGreaterThan(0);
    // "I will prepare release notes" → assigned to first-person speaker Alice
    const notes = result.actionItems.find((a) => /release notes/i.test(a.task));
    expect(notes?.assignee).toBe('Alice');
    // a decision should be detected
    expect(result.decisions.some((d) => /dashboard/i.test(d.text))).toBe(true);
  });
});
