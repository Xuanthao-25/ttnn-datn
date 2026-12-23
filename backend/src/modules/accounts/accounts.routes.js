import { Router } from 'express';
import { z } from 'zod';
import {
  booleanSchema, idParams, paginationQuery, validateBody, validateParams, validateQuery,
} from '../../common/validate.js';
import { requireAdmin, requireStaff } from '../../middlewares/auth.js';
import * as service from './accounts.service.js';

export const accountsRouter = Router();

const Role = z.enum(['ADMIN', 'STAFF']);
const Password = z.string().min(8);
export const AccountCreate = z.object({
  email: z.email().max(150),
  password: Password,
  fullName: z.string().trim().min(1).max(100),
  role: Role,
});
const AccountUpdate = z.object({ fullName: z.string().trim().min(1).max(100), role: Role, isActive: z.boolean() }).partial();
const AccountQuery = paginationQuery.extend({ role: Role.optional(), isActive: booleanSchema.optional() });

// Chỉ QTV: NV gọi thì 403
accountsRouter.use('/accounts', requireStaff, requireAdmin);

accountsRouter.get('/accounts', validateQuery(AccountQuery), async (req, res) =>
  res.json(await service.list(req.validated.query)));

accountsRouter.post('/accounts', validateBody(AccountCreate), async (req, res) =>
  res.status(201).json(await service.create(req.body)));

accountsRouter.patch('/accounts/:id', validateParams(idParams), validateBody(AccountUpdate), async (req, res) =>
  res.json(await service.update(req.validated.params.id, req.body, req.user.id)));
