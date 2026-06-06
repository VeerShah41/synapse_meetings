import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { requireAuth } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import * as controller from './actionItems.controller';
import {
  actionItemIdParamSchema,
  createActionItemSchema,
  listActionItemsQuerySchema,
  updateStatusSchema,
} from './actionItems.schemas';

export const actionItemsRouter = Router();

actionItemsRouter.use(requireAuth);

actionItemsRouter.post('/', validate({ body: createActionItemSchema }), asyncHandler(controller.create));

actionItemsRouter.get(
  '/',
  validate({ query: listActionItemsQuerySchema }),
  asyncHandler(controller.list),
);

// Static route declared before any param routes to avoid shadowing.
actionItemsRouter.get('/overdue', asyncHandler(controller.overdue));

actionItemsRouter.patch(
  '/:id/status',
  validate({ params: actionItemIdParamSchema, body: updateStatusSchema }),
  asyncHandler(controller.updateStatus),
);
