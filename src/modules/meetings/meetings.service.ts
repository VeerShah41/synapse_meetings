import type { Meeting } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { NotFound } from '../../lib/errors';
import { parseJson, stringifyJson } from '../../lib/json';
import type { TranscriptSegment } from '../../types/domain';
import type { CreateMeetingInput, ListMeetingsQuery } from './meetings.schemas';

/** Shape returned to API clients (JSON columns parsed back into structures). */
export function serializeMeeting(m: Meeting) {
  return {
    id: m.id,
    title: m.title,
    participants: parseJson<string[]>(m.participants, []),
    meetingDate: m.meetingDate.toISOString(),
    transcript: parseJson<TranscriptSegment[]>(m.transcript, []),
    ownerId: m.ownerId,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

export async function createMeeting(ownerId: string, input: CreateMeetingInput) {
  const meeting = await prisma.meeting.create({
    data: {
      title: input.title,
      participants: stringifyJson(input.participants),
      meetingDate: input.meetingDate,
      transcript: stringifyJson(input.transcript),
      ownerId,
    },
  });
  return serializeMeeting(meeting);
}

/** Fetch a meeting the caller owns, or throw 404 (no ownership leak). */
export async function getOwnedMeetingOrThrow(ownerId: string, id: string): Promise<Meeting> {
  const meeting = await prisma.meeting.findFirst({ where: { id, ownerId } });
  if (!meeting) throw NotFound('Meeting not found');
  return meeting;
}

export async function getMeeting(ownerId: string, id: string) {
  const meeting = await getOwnedMeetingOrThrow(ownerId, id);
  const analysis = await prisma.analysis.findUnique({ where: { meetingId: id } });
  return {
    ...serializeMeeting(meeting),
    analysis: analysis
      ? {
          summary: parseJson(analysis.summary, []),
          decisions: parseJson(analysis.decisions, []),
          followUps: parseJson(analysis.followUps, []),
          provider: analysis.provider,
          model: analysis.model,
          createdAt: analysis.createdAt.toISOString(),
        }
      : null,
  };
}

export async function listMeetings(ownerId: string, query: ListMeetingsQuery) {
  const where = {
    ownerId,
    ...(query.search ? { title: { contains: query.search } } : {}),
    ...(query.from || query.to
      ? { meetingDate: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) } }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.meeting.count({ where }),
    prisma.meeting.findMany({
      where,
      orderBy: { meetingDate: 'desc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);

  return {
    items: rows.map(serializeMeeting),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
      hasNext: query.page * query.limit < total,
      hasPrev: query.page > 1,
    },
  };
}
