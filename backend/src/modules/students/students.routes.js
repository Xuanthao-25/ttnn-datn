import { Router } from 'express';
import { z } from 'zod';
import { idParams, paginationQuery, validateBody, validateParams, validateQuery } from '../../common/validate.js';
import { requireStaff } from '../../middlewares/auth.js';
import * as service from './students.service.js';

export const studentsRouter = Router();

// SĐT chỉ kiểm tra là chuỗi ở đây; service chuẩn hóa và trả INVALID_STUDENT_INFO (422) nếu sai định dạng.
const StudentCreate = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().max(30),
  email: z.email().max(150).nullable().optional(),
  declaredLevelId: z.number().int().min(1).max(2147483647).nullable().optional(),
  goal: z.string().max(255).nullable().optional(),
  availabilityNote: z.string().max(255).nullable().optional(),
});
const StudentQuery = paginationQuery.extend({ q: z.string().max(100).optional() });

studentsRouter.use('/students', requireStaff);

studentsRouter.get('/students', validateQuery(StudentQuery), async (req, res) =>
  res.json(await service.list(req.validated.query)));

studentsRouter.post('/students', validateBody(StudentCreate), async (req, res) =>
  res.status(201).json(await service.create(req.body)));

studentsRouter.get('/students/:id', validateParams(idParams), async (req, res) =>
  res.json(await service.get(req.validated.params.id)));

studentsRouter.patch('/students/:id', validateParams(idParams), validateBody(StudentCreate.partial()), async (req, res) =>
  res.json(await service.update(req.validated.params.id, req.body)));
