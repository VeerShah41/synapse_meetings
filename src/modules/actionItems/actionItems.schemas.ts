import { z } from 'zod';
import { ACTION_ITEM_STATUSES } from '../../types/domain';

const citationSchema = z.object({
  timestamp: z.string().trim().min(1, 'citation timestamp is required'),
});

export const createActionItemSchema = z.object({
  task: z.string({ required_error: 'task is required' }).trim().min(1, 'task is required').max(1000),
  assignee: z.string().trim().min(1).max(200).optional(),
  meetingId: z.string().uuid('meetingId must be a valid uuid').optional(),
  dueDate: z.coerce
    .date({ errorMap: () => ({ message: 'dueDate must be a valid ISO date' }) })
    .optional(),
  status: z.enum(ACTION_ITEM_STATUSES as [string, ...string[]]).default('PENDING'),
  citations: z.array(citationSchema).max(50).optional(),
});

export const updateStatusSchema = z.object({
  status: z.enum(ACTION_ITEM_STATUSES as [string, ...string[]], {
    errorMap: () => ({ message: `status must be one of: ${ACTION_ITEM_STATUSES.join(', ')}` }),
  }),
});

export const actionItemIdParamSchema = z.object({
  id: z.string().uuid('action item id must be a valid uuid'),
});

export const listActionItemsQuerySchema = z.object({
  status: z.enum(ACTION_ITEM_STATUSES as [string, ...string[]]).optional(),
  assignee: z.string().trim().min(1).optional(),
  meetingId: z.string().uuid('meetingId must be a valid uuid').optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateActionItemInput = z.infer<typeof createActionItemSchema>;
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;
export type ListActionItemsQuery = z.infer<typeof listActionItemsQuerySchema>;
