import { Router } from 'express';
import { z } from 'zod';
import {
  idParams, idSchema, paginationQuery, validateBody, validateParams, validateQuery,
} from '../../common/validate.js';
import { optionalStaff, requireStaff } from '../../middlewares/auth.js';
import * as service from './registrations.service.js';

export const registrationsRouter = Router();
export const publicRegistrationsRouter = Router();

const classId = z.number().int().min(1).max(2147483647);
const Status = z.enum(['HOLD', 'CONFIRMED', 'CANCELLED', 'EXPIRED']);

// SĐT chỉ kiểm tra là chuỗi ở đây; service chuẩn hóa và báo lỗi định dạng đúng mã
export const EligibilityRequest = z.object({ classId, studentPhone: z.string().max(30).nullable().optional() });
export const StaffRegistrationCreate = z.object({
  classId,
  student: z.object({
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().max(30),
    email: z.email().max(150),
  }),
});
export const ConfirmRequest = z.object({ note: z.string().max(255).nullable().optional() });
export const CancelRequest = z.object({ reason: z.string().trim().min(1).max(255) });
export const LookupRequest = z.object({
  code: z.string().regex(/^GC-[0-9]{6}-[A-Z0-9]{4}$/),
  phone: z.string().regex(/^(0|\+84)\d{9}$/),
});
const RegistrationQuery = paginationQuery.extend({
  status: Status.optional(),
  classId: idSchema.optional(),
  source: z.enum(['AGENT', 'STAFF']).optional(),
});

// API-31: công khai; có đăng nhập thì mới dùng studentPhone
registrationsRouter.post('/registrations/check-eligibility', optionalStaff, validateBody(EligibilityRequest), async (req, res) =>
  res.json(await service.checkEligibility(req.body, req.user ?? null)));

// API-33, 35
registrationsRouter.get('/registrations', requireStaff, validateQuery(RegistrationQuery), async (req, res) =>
  res.json(await service.list(req.validated.query)));
registrationsRouter.post('/registrations', requireStaff, validateBody(StaffRegistrationCreate), async (req, res) =>
  res.status(201).json(await service.createByStaff(req.body)));

// API-34, 36, 37
registrationsRouter.get('/registrations/:id', requireStaff, validateParams(idParams), async (req, res) =>
  res.json(await service.get(req.validated.params.id)));
registrationsRouter.post('/registrations/:id/confirm', requireStaff, validateParams(idParams), validateBody(ConfirmRequest), async (req, res) =>
  res.json(await service.confirm(req.validated.params.id, req.user.id, req.body.note)));
registrationsRouter.post('/registrations/:id/cancel', requireStaff, validateParams(idParams), validateBody(CancelRequest), async (req, res) =>
  res.json(await service.cancel(req.validated.params.id, req.user.id, req.body.reason)));

// API-32: công khai
publicRegistrationsRouter.post('/public/registrations/lookup', validateBody(LookupRequest), async (req, res) =>
  res.json(await service.lookup(req.body, req.ip)));
