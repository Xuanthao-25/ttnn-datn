import { Router } from 'express';
import { z } from 'zod';
import { idParams, idSchema, paginationQuery, validateBody, validateParams, validateQuery } from '../../common/validate.js';
import { requireAdmin, requireStaff } from '../../middlewares/auth.js';
import * as service from './teachers.service.js';

export const teachersRouter = Router();

const TeacherCreate = z.object({
  fullName: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(1).max(15).nullable().optional(),
  email: z.email().max(150).nullable().optional(),
  bio: z.string().max(5000).nullable().optional(),
  isActive: z.boolean().optional(),
  languageIds: z.array(z.number().int().min(1).max(2147483647)),
});
const TeacherQuery = paginationQuery.extend({ languageId: idSchema.optional() });

teachersRouter.get('/teachers', requireStaff, validateQuery(TeacherQuery), async (req, res) =>
  res.json(await service.list(req.validated.query)));

teachersRouter.post('/teachers', requireStaff, requireAdmin, validateBody(TeacherCreate), async (req, res) =>
  res.status(201).json(await service.create(req.body)));

teachersRouter.patch('/teachers/:id', requireStaff, requireAdmin, validateParams(idParams), validateBody(TeacherCreate.partial()), async (req, res) =>
  res.json(await service.update(req.validated.params.id, req.body)));
