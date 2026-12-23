import { Router } from 'express';
import { z } from 'zod';
import { hasInternalOverlap, isValidDate } from '../../common/schedule.js';
import {
  idParams, idSchema, paginationQuery, validateBody, validateParams, validateQuery,
} from '../../common/validate.js';
import { requireStaff } from '../../middlewares/auth.js';
import * as service from './classes.service.js';

export const classesRouter = Router();

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ phải dạng HH:mm');
const ScheduleSchema = z.object({
  weekday: z.number().int().min(2).max(8), // 8 = Chủ nhật
  startTime: time,
  endTime: time,
}).refine((s) => s.endTime > s.startTime, { path: ['endTime'], message: 'endTime phải sau startTime' });

const SchedulesSchema = z.array(ScheduleSchema).min(1).max(14)
  .refine((a) => !hasInternalOverlap(a), 'Các buổi trong lớp không được chồng nhau');

const ClassBase = z.object({
  courseId: z.number().int().min(1).max(2147483647),
  teacherId: z.number().int().min(1).max(2147483647).nullable().optional(),
  code: z.string().trim().min(1).max(30),
  mode: z.enum(['OFFLINE', 'ONLINE']),
  campus: z.string().trim().min(1).max(100).nullable().optional(),
  startDate: z.string().refine(isValidDate, 'Ngày phải dạng YYYY-MM-DD hợp lệ'),
  maxStudents: z.number().int().min(1).max(2147483647),
  schedules: SchedulesSchema,
});
export const ClassCreate = ClassBase.refine((c) => c.mode === 'ONLINE' || !!c.campus, { path: ['campus'], message: 'Lớp OFFLINE phải có campus' });
// PATCH: mọi trường tùy chọn; quy tắc campus kiểm tra ở service trên giá trị sau khi gộp
const ClassUpdate = ClassBase.partial();
const StatusUpdate = z.object({ status: z.enum(['UPCOMING', 'OPEN', 'CLOSED']) });
const RegistrationQuery = paginationQuery.extend({ status: z.enum(['HOLD', 'CONFIRMED', 'CANCELLED', 'EXPIRED']).optional() });

const ClassQuery = paginationQuery.extend({
  courseId: idSchema.optional(),
  status: z.enum(['UPCOMING', 'OPEN', 'CLOSED']).optional(),
});

classesRouter.use('/classes', requireStaff);

classesRouter.get('/classes', validateQuery(ClassQuery), async (req, res) =>
  res.json(await service.list(req.validated.query)));

classesRouter.post('/classes', validateBody(ClassCreate), async (req, res) =>
  res.status(201).json(await service.create(req.body)));

classesRouter.get('/classes/:id', validateParams(idParams), async (req, res) =>
  res.json(await service.get(req.validated.params.id)));

classesRouter.patch('/classes/:id', validateParams(idParams), validateBody(ClassUpdate), async (req, res) =>
  res.json(await service.update(req.validated.params.id, req.body)));

classesRouter.patch('/classes/:id/status', validateParams(idParams), validateBody(StatusUpdate), async (req, res) =>
  res.json(await service.changeStatus(req.validated.params.id, req.body.status)));

classesRouter.get('/classes/:id/registrations', validateParams(idParams), validateQuery(RegistrationQuery), async (req, res) =>
  res.json(await service.listRegistrations(req.validated.params.id, req.validated.query)));
