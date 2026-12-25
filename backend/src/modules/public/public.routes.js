import { Router } from 'express';
import { z } from 'zod';
import { idParams, idSchema, paginationQuery, validateParams, validateQuery } from '../../common/validate.js';
import * as service from './public.service.js';

// API-27..30: công khai, không cần đăng nhập
export const publicRouter = Router();

const PublicCourseQuery = paginationQuery.extend({
  languageId: idSchema.optional(),
  levelId: idSchema.optional(),
  programType: z.string().optional(), // đặc tả không giới hạn giá trị: loại không có thì danh sách rỗng
});
const PublicClassQuery = paginationQuery.extend({
  courseId: idSchema.optional(),
  weekday: z.string().regex(/^[2-8]$/).transform(Number).optional(), // 8 = Chủ nhật
  mode: z.enum(['OFFLINE', 'ONLINE']).optional(),
});

publicRouter.get('/public/courses', validateQuery(PublicCourseQuery), async (req, res) =>
  res.json(await service.listCourses(req.validated.query)));

publicRouter.get('/public/courses/:id', validateParams(idParams), async (req, res) =>
  res.json(await service.getCourse(req.validated.params.id)));

publicRouter.get('/public/classes', validateQuery(PublicClassQuery), async (req, res) =>
  res.json(await service.listClasses(req.validated.query)));

publicRouter.get('/public/classes/:id', validateParams(idParams), async (req, res) =>
  res.json(await service.getClass(req.validated.params.id)));
