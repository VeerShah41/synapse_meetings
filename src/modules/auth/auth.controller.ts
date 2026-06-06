import type { Request, Response } from 'express';
import { sendSuccess } from '../../lib/response';
import * as authService from './auth.service';

export async function register(req: Request, res: Response): Promise<void> {
  const result = await authService.register(req.body);
  sendSuccess(res, result, 201);
}

export async function login(req: Request, res: Response): Promise<void> {
  const result = await authService.login(req.body);
  sendSuccess(res, result, 200);
}

export async function me(req: Request, res: Response): Promise<void> {
  sendSuccess(res, { id: req.user?.sub, email: req.user?.email });
}
