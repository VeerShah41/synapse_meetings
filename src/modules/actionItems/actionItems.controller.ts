import type { Request, Response } from 'express';
import { sendSuccess } from '../../lib/response';
import * as service from './actionItems.service';

export async function create(req: Request, res: Response): Promise<void> {
  const item = await service.createActionItem(req.user!.sub, req.body);
  sendSuccess(res, item, 201);
}

export async function updateStatus(req: Request, res: Response): Promise<void> {
  const item = await service.updateStatus(req.user!.sub, req.params.id as string, req.body);
  sendSuccess(res, item);
}

export async function list(req: Request, res: Response): Promise<void> {
  const { items, pagination } = await service.listActionItems(req.user!.sub, req.query as never);
  sendSuccess(res, items, 200, { pagination });
}

export async function overdue(req: Request, res: Response): Promise<void> {
  const items = await service.listOverdue(req.user!.sub);
  sendSuccess(res, items, 200, { count: items.length });
}
