// Mã lỗi nghiệp vụ (Tuần 3, mục 15) và định dạng lỗi {"error": {"code", "message"}}
export const ErrorCode = Object.freeze({
  CLASS_NOT_OPEN: 409,
  CLASS_FULL: 409,
  DUPLICATE_REGISTRATION: 409,
  CONFIRMATION_REQUIRED: 422,
  INVALID_STUDENT_INFO: 422,
  AUTH_FAILED: 403,
  TOO_MANY_ATTEMPTS: 429,
  REGISTRATION_EXPIRED: 409,
  INVALID_STATUS_TRANSITION: 409,
  TEACHER_SCHEDULE_CONFLICT: 409,
  TEACHER_LANGUAGE_MISMATCH: 422,
  MAX_STUDENTS_TOO_LOW: 409,
  VALIDATION_ERROR: 400,
  DUPLICATE_VALUE: 409,
  CLASS_NOT_FOUND: 404,
  CONVERSATION_NOT_FOUND: 404,
  IN_USE: 409,
  CONVERSATION_NOT_ACTIVE: 409,
  AGENT_UNAUTHORIZED: 401,
  LLM_UNAVAILABLE: 503,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
});

/** Ném ở tầng service khi vi phạm quy tắc nghiệp vụ: throw new BusinessError('CLASS_FULL', 'Lớp đã đủ sĩ số') */
export class BusinessError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    if (!(code in ErrorCode)) throw new Error(`Mã lỗi không tồn tại: ${code}`);
    this.code = code;
    this.status = ErrorCode[code];
    this.extra = extra;
  }
}

export const errorBody = (code, message, extra = {}) => ({ error: { code, message, ...extra } });

const toCamel = (s) => s.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());

/** Suy tên trường từ tên constraint của lỗi 23505, dạng <bảng>_<cột>_key. Không đưa giá trị hay câu SQL ra ngoài. */
function fieldsFromUniqueViolation(err) {
  let name = String(err.constraint ?? '');
  if (err.table && name.startsWith(`${err.table}_`)) name = name.slice(err.table.length + 1);
  name = name.replace(/_(key|idx|pkey)$/, '');
  return name ? [toCamel(name)] : [];
}

export function notFoundHandler(req, res) {
  res.status(404).json(errorBody('NOT_FOUND', `Không tìm thấy ${req.method} ${req.path}`));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof BusinessError) {
    return res.status(err.status).json(errorBody(err.code, err.message, err.extra));
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json(errorBody('VALIDATION_ERROR', 'JSON không hợp lệ'));
  }
  if (err?.code === '23505') {
    return res.status(409).json(errorBody('DUPLICATE_VALUE', 'Giá trị đã tồn tại', { fields: fieldsFromUniqueViolation(err) }));
  }
  if (err?.code === '23503') {
    return res.status(400).json(errorBody('VALIDATION_ERROR', 'Dữ liệu tham chiếu không tồn tại hoặc đang được sử dụng'));
  }
  if (err?.code === '22021') { // chuỗi chứa ký tự CSDL không lưu được, ví dụ NUL (%00)
    return res.status(400).json(errorBody('VALIDATION_ERROR', 'Dữ liệu chứa ký tự không hợp lệ'));
  }
  console.error(err);
  return res.status(500).json(errorBody('INTERNAL_ERROR', 'Lỗi hệ thống'));
}
