import { z } from 'zod';
import { BusinessError } from './errors.js';

function fail(issues) {
  const fields = [...new Set(issues.map((i) => i.path.join('.')))];
  throw new BusinessError('VALIDATION_ERROR', 'Dữ liệu đầu vào không hợp lệ', { fields });
}

// ---- Schema dùng chung ----
/** id trong đường dẫn: số nguyên dương, vừa kiểu INTEGER của PostgreSQL. "abc", "1.5", "-1", "0" đều bị từ chối. */
export const idSchema = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(2147483647));
export const idParams = z.object({ id: idSchema });

export const pageSchema = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1)).default(1);
export const limitSchema = z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).default(20);
/** Phân trang chung: page mặc định 1, limit mặc định 20, tối đa 100. */
export const paginationQuery = z.object({ page: pageSchema, limit: limitSchema });

/** Boolean trên query chỉ nhận đúng chuỗi true/false (không dùng z.coerce.boolean vì "false" sẽ thành true). */
export const booleanSchema = z.enum(['true', 'false']).transform((v) => v === 'true');

// ---- Middleware ----
/** Kiểm tra req.body; kết quả thay req.body. */
export const validateBody = (schema) => (req, res, next) => {
  const r = schema.safeParse(req.body ?? {});
  if (!r.success) fail(r.error.issues);
  req.body = r.data;
  next();
};

/** Kiểm tra req.params; kết quả ở req.validated.params. */
export const validateParams = (schema) => (req, res, next) => {
  const r = schema.safeParse(req.params);
  if (!r.success) fail(r.error.issues);
  req.validated = { ...req.validated, params: r.data };
  next();
};

/** Kiểm tra req.query; Express 5 không cho gán lại req.query nên kết quả ở req.validated.query. */
export const validateQuery = (schema) => (req, res, next) => {
  const r = schema.safeParse(req.query);
  if (!r.success) fail(r.error.issues);
  req.validated = { ...req.validated, query: r.data };
  next();
};
