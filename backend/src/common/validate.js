import { BusinessError } from './errors.js';

/** Middleware kiểm tra req.body bằng schema zod; lỗi trả VALIDATION_ERROR kèm danh sách trường sai. */
export const validateBody = (schema) => (req, res, next) => {
  const r = schema.safeParse(req.body ?? {});
  if (!r.success) {
    const fields = r.error.issues.map((i) => i.path.join('.'));
    throw new BusinessError('VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ', { fields });
  }
  req.body = r.data;
  next();
};
