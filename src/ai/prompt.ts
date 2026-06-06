import type { TranscriptSegment } from '../types/domain';

/**
 * Builds the system + user prompt for transcript analysis. The transcript is
 * rendered with its EXACT timestamps so the model can only cite segments that
 * truly exist; the instructions hard-forbid invention. Grounding is then
 * re-checked in code (see grounding.ts) — the prompt is the first line of
 * defence, not the only one.
 */
export function buildAnalysisPrompt(input: {
  transcript: TranscriptSegment[];
  participants: string[];
}): { system: string; user: string } {
  const transcriptText = input.transcript
    .map((s) => `[${s.timestamp}] ${s.speaker}: ${s.text}`)
    .join('\n');

  const knownPeople = Array.from(
    new Set([
      ...input.participants,
      ...input.transcript.map((s) => s.speaker),
    ]),
  ).join(', ');

  const validTimestamps = input.transcript.map((s) => s.timestamp).join(', ');

  const system = [
    'You are a meeting intelligence analyst.',
    'You extract insights ONLY from the provided transcript.',
    'Strict grounding rules — you MUST follow all of them:',
    '1. Use ONLY information explicitly present in the transcript.',
    '2. Do NOT invent attendees, action items, decisions, outcomes, dates, or any fact not stated.',
    '3. Every single insight (summary point, action item, decision, follow-up) MUST include at least one citation.',
    '4. Each citation MUST be a "timestamp" that exactly matches a transcript segment timestamp.',
    `5. Valid timestamps are exactly: ${validTimestamps}. Never cite anything else.`,
    `6. An action item "assignee" MUST be one of these known people or null: ${knownPeople}.`,
    '7. If you are unsure whether something is supported by the transcript, omit it.',
    'Respond with ONLY a JSON object — no prose, no markdown fences.',
  ].join('\n');

  const schema = `Return JSON of this exact shape:
{
  "summary": [{ "text": string, "citations": [{ "timestamp": string }] }],
  "actionItems": [{ "task": string, "assignee": string | null, "citations": [{ "timestamp": string }] }],
  "decisions": [{ "text": string, "citations": [{ "timestamp": string }] }],
  "followUps": [{ "text": string, "citations": [{ "timestamp": string }] }]
}`;

  const user = [
    `Participants: ${input.participants.join(', ') || '(none listed)'}`,
    '',
    'Transcript:',
    transcriptText,
    '',
    schema,
  ].join('\n');

  return { system, user };
}
