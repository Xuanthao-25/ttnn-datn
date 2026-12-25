import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../common/validate.js';
import { requireAdmin, requireStaff } from '../../middlewares/auth.js';
import * as service from './settings.service.js';

export const settingsRouter = Router();

const SettingUpdate = z.object({ value: z.string().min(1).max(255) });

// Chỉ QTV: NV gọi thì 403
settingsRouter.use('/settings', requireStaff, requireAdmin);

settingsRouter.get('/settings', async (req, res) => res.json(await service.list()));

settingsRouter.put('/settings/:key', validateBody(SettingUpdate), async (req, res) =>
  res.json(await service.update(req.params.key, req.body.value)));
