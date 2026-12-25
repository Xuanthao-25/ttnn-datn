import { Router } from 'express';
import { requireAdmin, requireStaff } from '../../middlewares/auth.js';
import * as service from './stats.service.js';

export const statsRouter = Router();

// Chỉ QTV: NV gọi thì 403
statsRouter.get('/stats/overview', requireStaff, requireAdmin, async (req, res) => res.json(await service.overview()));
