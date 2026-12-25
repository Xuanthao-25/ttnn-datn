import { HttpContextToken, HttpRequest } from '@angular/common/http';
import { InjectionToken } from '@angular/core';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  factory: () => 'http://localhost:8080/api/v1',
});

/** Đánh dấu một yêu cầu là công khai, ví dụ khách gọi API-31 (API này nhận cả khách lẫn nhân viên). */
export const PUBLIC_REQUEST = new HttpContextToken<boolean>(() => false);

/** API công khai theo đặc tả: đăng nhập, nhóm /public, và xem danh mục (API-07). */
export function isPublicRequest(req: HttpRequest<unknown>, baseUrl: string): boolean {
  if (req.context.get(PUBLIC_REQUEST)) return true;
  const path = req.url.slice(baseUrl.length).split('?')[0];
  return (
    path === '/auth/login' ||
    path.startsWith('/public/') ||
    (req.method === 'GET' && /^\/(languages|programs|levels)$/.test(path))
  );
}
