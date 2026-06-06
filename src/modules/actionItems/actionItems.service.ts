import type { ActionItem, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { NotFound, Unprocessable } from '../../lib/errors';
import { parseJson, stringifyJson } from '../../lib/json';
import type { Citation, TranscriptSegment } from '../../types/domain';
import type {
  CreateActionItemInput,
  ListActionItemsQuery,
  UpdateStatusInput,
} from './actionItems.schemas';

/** Build the canonical "overdue" filter: not completed AND past its due date. */
export function overdueWhere(now: Date): Prisma.ActionItemWhereInput {
  return {
    status: { not: 'COMPLETED' },
    dueDate: { not: null, lt: now },
  };
}

export function serializeActionItem(item: ActionItem, now: Date = new Date()) {
  const isOverdue =
    item.status !== 'COMPLETED' && item.dueDate != null && item.dueDate.getTime() < now.getTime();
  return {
    id: item.id,
    meetingId: item.meetingId,
    task: item.task,
    assignee: item.assignee,
    status: item.status,
    dueDate: item.dueDate ? item.dueDate.toISOString() : null,
    citations: parseJson<Citation[]>(item.citations, []),
    source: item.source,
    isOverdue,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

export async function createActionItem(ownerId: string, input: CreateActionItemInput) {
  // If linked to a meeting, the caller must own it and any citations must be grounded.
  if (input.meetingId) {
    const meeting = await prisma.meeting.findFirst({
      where: { id: input.meetingId, ownerId },
    });
    if (!meeting) throw NotFound('Linked meeting not found');

    if (input.citations?.length) {
      const transcript = parseJson<TranscriptSegment[]>(meeting.transcript, []);
      const validTimestamps = new Set(transcript.map((s) => s.timestamp));
      const invalid = input.citations.filter((c) => !validTimestamps.has(c.timestamp));
      if (invalid.length) {
        throw Unprocessable('One or more citations do not reference a real transcript segment', {
          invalidTimestamps: invalid.map((c) => c.timestamp),
        });
      }
    }
  }

  const item = await prisma.actionItem.create({
    data: {
      ownerId,
      meetingId: input.meetingId ?? null,
      task: input.task,
      assignee: input.assignee ?? null,
      status: input.status,
      dueDate: input.dueDate ?? null,
      citations: stringifyJson(input.citations ?? []),
      source: 'MANUAL',
    },
  });
  return serializeActionItem(item);
}

async function getOwnedOrThrow(ownerId: string, id: string): Promise<ActionItem> {
  const item = await prisma.actionItem.findFirst({ where: { id, ownerId } });
  if (!item) throw NotFound('Action item not found');
  return item;
}

export async function updateStatus(ownerId: string, id: string, input: UpdateStatusInput) {
  await getOwnedOrThrow(ownerId, id);
  const item = await prisma.actionItem.update({
    where: { id },
    data: { status: input.status },
  });
  return serializeActionItem(item);
}

export async function listActionItems(ownerId: string, query: ListActionItemsQuery) {
  const where: Prisma.ActionItemWhereInput = {
    ownerId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.assignee ? { assignee: query.assignee } : {}),
    ...(query.meetingId ? { meetingId: query.meetingId } : {}),
  };

  const now = new Date();
  const [total, rows] = await Promise.all([
    prisma.actionItem.count({ where }),
    prisma.actionItem.findMany({
      where,
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
  ]);

  return {
    items: rows.map((r) => serializeActionItem(r, now)),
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

export async function listOverdue(ownerId: string) {
  const now = new Date();
  const rows = await prisma.actionItem.findMany({
    where: { ownerId, ...overdueWhere(now) },
    orderBy: { dueDate: 'asc' },
  });
  return rows.map((r) => serializeActionItem(r, now));
}
