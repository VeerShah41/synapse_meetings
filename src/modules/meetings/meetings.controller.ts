import type { Request, Response } from 'express';
import { sendSuccess } from '../../lib/response';
import * as service from './meetings.service';
import { analyzeAndPersist } from './analysis.service';

export async function create(req: Request, res: Response): Promise<void> {
  const meeting = await service.createMeeting(req.user!.sub, req.body);
  sendSuccess(res, meeting, 201);
}

export async function get(req: Request, res: Response): Promise<void> {
  const meeting = await service.getMeeting(req.user!.sub, req.params.id as string);
  sendSuccess(res, meeting);
}

export async function list(req: Request, res: Response): Promise<void> {
  const { items, pagination } = await service.listMeetings(req.user!.sub, req.query as never);
  sendSuccess(res, items, 200, { pagination });
}

export async function analyze(req: Request, res: Response): Promise<void> {
  const result = await analyzeAndPersist(req.user!.sub, req.params.id as string);
  sendSuccess(res, result, 200);
}
