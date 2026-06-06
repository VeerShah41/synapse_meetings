import { z } from 'zod';

export const transcriptSegmentSchema = z.object({
  timestamp: z.string({ required_error: 'timestamp is required' }).trim().min(1, 'timestamp is required'),
  speaker: z.string({ required_error: 'speaker is required' }).trim().min(1, 'speaker is required'),
  text: z.string({ required_error: 'text is required' }).trim().min(1, 'text is required'),
});

export const createMeetingSchema = z.object({
  title: z.string({ required_error: 'title is required' }).trim().min(1, 'title is required').max(300),
  participants: z
    .array(z.string().trim().toLowerCase().email('participant must be a valid email address'))
    .min(1, 'at least one participant is required')
    .max(100, 'too many participants'),
  // Accepts any value parseable as a date; rejects invalid dates explicitly.
  meetingDate: z.coerce.date({
    errorMap: () => ({ message: 'meetingDate must be a valid ISO date' }),
  }),
  transcript: z
    .array(transcriptSegmentSchema)
    .min(1, 'transcript must contain at least one segment')
    .max(5000, 'transcript is too large'),
});

export const meetingIdParamSchema = z.object({
  id: z.string().uuid('meeting id must be a valid uuid'),
});

export const listMeetingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).optional(), // matches meeting title
  from: z.coerce.date().optional(), // meetingDate >= from
  to: z.coerce.date().optional(), // meetingDate <= to
});

export type CreateMeetingInput = z.infer<typeof createMeetingSchema>;
export type ListMeetingsQuery = z.infer<typeof listMeetingsQuerySchema>;
