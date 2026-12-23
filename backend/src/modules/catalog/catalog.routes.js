import { Router } from 'express';
import { z } from 'zod';
import { idParams, idSchema, validateBody, validateParams, validateQuery } from '../../common/validate.js';
import { requireAdmin, requireStaff } from '../../middlewares/auth.js';
import * as service from './catalog.service.js';

export const catalogRouter = Router();

const str = (max) => z.string().trim().min(1).max(max);
const LanguageCreate = z.object({ code: str(10), name: str(50) });
const ProgramType = z.enum(['COMMUNICATION', 'EXAM_PREP', 'BUSINESS', 'KIDS', 'INTERPRETING']);
const ProgramCreate = z.object({ languageId: z.number().int().min(1), name: str(100), type: ProgramType });
const LevelCreate = z.object({
  languageId: z.number().int().min(1), code: str(20), name: str(100), rankOrder: z.number().int().min(1),
});
const LanguageQuery = z.object({ languageId: idSchema.optional() });

const adminOnly = [requireStaff, requireAdmin];

// API-07: công khai, trả mảng
catalogRouter.get('/languages', async (req, res) => res.json(await service.listLanguages()));
catalogRouter.get('/programs', validateQuery(LanguageQuery), async (req, res) =>
  res.json(await service.listPrograms(req.validated.query.languageId)));
catalogRouter.get('/levels', validateQuery(LanguageQuery), async (req, res) =>
  res.json(await service.listLevels(req.validated.query.languageId)));

// API-08
catalogRouter.post('/languages', ...adminOnly, validateBody(LanguageCreate), async (req, res) =>
  res.status(201).json(await service.createLanguage(req.body)));
catalogRouter.post('/programs', ...adminOnly, validateBody(ProgramCreate), async (req, res) =>
  res.status(201).json(await service.createProgram(req.body)));
catalogRouter.post('/levels', ...adminOnly, validateBody(LevelCreate), async (req, res) =>
  res.status(201).json(await service.createLevel(req.body)));

// API-09: PATCH, trường không gửi thì giữ nguyên
catalogRouter.patch('/languages/:id', ...adminOnly, validateParams(idParams), validateBody(LanguageCreate.partial()), async (req, res) =>
  res.json(await service.updateLanguage(req.validated.params.id, req.body)));
catalogRouter.patch('/programs/:id', ...adminOnly, validateParams(idParams), validateBody(ProgramCreate.partial()), async (req, res) =>
  res.json(await service.updateProgram(req.validated.params.id, req.body)));
catalogRouter.patch('/levels/:id', ...adminOnly, validateParams(idParams), validateBody(LevelCreate.partial()), async (req, res) =>
  res.json(await service.updateLevel(req.validated.params.id, req.body)));
