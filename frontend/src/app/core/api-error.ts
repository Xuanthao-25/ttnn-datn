import { HttpErrorResponse } from '@angular/common/http';

/** Lỗi đã chuẩn hóa từ {"error":{"code","message","fields"}} của Backend. status 0: không kết nối được. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: string[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Cùng lỗi, đổi thông báo và tên trường cho hợp với form đang mở. */
  with(message: string, fields = this.fields): ApiError {
    return new ApiError(this.status, this.code, message, fields);
  }
}

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return new ApiError(0, 'NETWORK_ERROR', 'Không kết nối được máy chủ. Vui lòng thử lại.');
    }
    const body = err.error?.error;
    if (body?.code && body?.message) {
      return new ApiError(err.status, body.code, body.message, body.fields ?? []);
    }
    return new ApiError(err.status, 'UNKNOWN', 'Hệ thống đang gặp lỗi. Vui lòng thử lại sau.');
  }
  return new ApiError(-1, 'UNKNOWN', 'Đã có lỗi xảy ra. Vui lòng thử lại.');
}

/** Không có dữ liệu ứng với địa chỉ: id không tồn tại (404) hoặc id không phải số hợp lệ (400). */
export const isNotFound = (err: unknown): boolean =>
  err instanceof ApiError && (err.status === 404 || err.status === 400);
