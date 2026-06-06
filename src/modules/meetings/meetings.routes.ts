import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as controller from './meetings.controller';
import {
  createMeetingSchema,
  listMeetingsQuerySchema,
  meetingIdParamSchema,
} from './meetings.schemas';

export const meetingsRouter = Router();

// All meeting routes are protected.
meetingsRouter.use(requireAuth);

meetingsRouter.post('/', validate({ body: createMeetingSchema }), asyncHandler(controller.create));

meetingsRouter.get('/', validate({ query: listMeetingsQuerySchema }), asyncHandler(controller.list));

meetingsRouter.get('/:id', validate({ params: meetingIdParamSchema }), asyncHandler(controller.get));

meetingsRouter.post(
  '/:id/analyze',
  validate({ params: meetingIdParamSchema }),
  asyncHandler(controller.analyze),
);
