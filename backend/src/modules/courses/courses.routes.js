import { Router } from 'express';
import { z } from 'zod';
import {
  booleanSchema, idParams, idSchema, paginationQuery, validateBody, validateParams, validateQuery,
} from '../../common/validate.js';
import { requireAdmin, requireStaff } from '../../middlewares/auth.js';
import * as service from './courses.service.js';

export const coursesRouter = Router();

const int = z.number().int();
const CourseCreate = z.object({
  programId: int.min(1),
  levelId: int.min(1),
  code: z.string().trim().min(1).max(30),
  name: z.string().trim().min(1).max(150),
  tuitionFee: int.min(0).max(9_999_999_999_999), // NUMERIC(12,0)
  totalSessions: int.min(1).max(2147483647),
  sessionMinutes: int.min(1).max(2147483647),
  description: z.string().max(5000).nullable().optional(),
  isActive: z.boolean().optional(),
});
const CourseQuery = paginationQuery.extend({
  languageId: idSchema.optional(),
  levelId: idSchema.optional(),
  isActive: booleanSchema.optional(),
});

coursesRouter.get('/courses', requireStaff, validateQuery(CourseQuery), async (req, res) =>
  res.json(await service.list(req.validated.query)));

coursesRouter.get('/courses/:id', requireStaff, validateParams(idParams), async (req, res) =>
  res.json(await service.get(req.validated.params.id)));

coursesRouter.post('/courses', requireStaff, requireAdmin, validateBody(CourseCreate), async (req, res) =>
  res.status(201).json(await service.create(req.body)));

coursesRouter.patch('/courses/:id', requireStaff, requireAdmin, validateParams(idParams), validateBody(CourseCreate.partial()), async (req, res) =>
  res.json(await service.update(req.validated.params.id, req.body)));
