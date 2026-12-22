import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../../common/validate.js';
import { requireStaff } from '../../middlewares/auth.js';
import * as service from './auth.service.js';

// Mẫu cho các module khác: routes (kiểm tra quyền, dữ liệu vào) -> service (quy tắc) -> repository (SQL)
export const authRouter = Router();

const LoginSchema = z.object({ email: z.email(), password: z.string().min(1) });
const ChangePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8) });

authRouter.post('/auth/login', validateBody(LoginSchema), async (req, res) => {
  res.json(await service.login(req.body.email, req.body.password));
});

authRouter.get('/auth/me', requireStaff, async (req, res) => {
  res.json(await service.me(req.user.id));
});

authRouter.patch('/auth/password', requireStaff, validateBody(ChangePasswordSchema), async (req, res) => {
  await service.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword);
  res.status(204).end();
});
