import { prisma } from '../../lib/prisma';
import { parseJson, stringifyJson } from '../../lib/json';
import type { TranscriptSegment } from '../../types/domain';
import { analyzeTranscript } from '../../ai/analyzer';
import { getOwnedMeetingOrThrow } from './meetings.service';

/**
 * Orchestrates a full analysis run for a meeting:
 *   1. load + authorize the meeting
 *   2. run the grounded analyzer over its transcript
 *   3. persist the analysis (upsert — re-running overwrites)
 *   4. materialise the generated action items as first-class, trackable rows
 *      (source = AI). Previous AI items for this meeting are replaced; manually
 *      created items are never touched.
 */
export async function analyzeAndPersist(ownerId: string, meetingId: string) {
  const meeting = await getOwnedMeetingOrThrow(ownerId, meetingId);
  const transcript = parseJson<TranscriptSegment[]>(meeting.transcript, []);
  const participants = parseJson<string[]>(meeting.participants, []);

  const result = await analyzeTranscript({ transcript, participants });

  await prisma.$transaction(async (tx) => {
    await tx.analysis.upsert({
      where: { meetingId },
      create: {
        meetingId,
        summary: stringifyJson(result.analysis.summary),
        decisions: stringifyJson(result.analysis.decisions),
        followUps: stringifyJson(result.analysis.followUps),
        provider: result.provider,
        model: result.model ?? null,
      },
      update: {
        summary: stringifyJson(result.analysis.summary),
        decisions: stringifyJson(result.analysis.decisions),
        followUps: stringifyJson(result.analysis.followUps),
        provider: result.provider,
        model: result.model ?? null,
      },
    });

    // Replace prior AI-generated action items only.
    await tx.actionItem.deleteMany({ where: { meetingId, source: 'AI' } });
    if (result.analysis.actionItems.length > 0) {
      await tx.actionItem.createMany({
        data: result.analysis.actionItems.map((ai) => ({
          ownerId,
          meetingId,
          task: ai.task,
          assignee: ai.assignee,
          status: 'PENDING',
          citations: stringifyJson(ai.citations),
          source: 'AI',
        })),
      });
    }
  });

  return { provider: result.provider, model: result.model, ...result.analysis };
}
