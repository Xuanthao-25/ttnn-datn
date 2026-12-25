import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, throwError } from 'rxjs';
import { API_BASE_URL, PUBLIC_REQUEST } from './api.config';
import { toApiError } from './api-error';

export type QueryParams = Record<string, string | number | boolean | null | undefined>;

export interface ApiOptions {
  params?: QueryParams;
  /** Không gửi token. Các API luôn công khai đã được nhận biết sẵn, không cần đặt. */
  isPublic?: boolean;
}

/** Cửa duy nhất gọi Backend. Mọi lỗi trả về đều là ApiError. */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  get<T>(path: string, options?: ApiOptions): Observable<T> {
    return this.request<T>('GET', path, undefined, options);
  }

  post<T>(path: string, body: unknown, options?: ApiOptions): Observable<T> {
    return this.request<T>('POST', path, body, options);
  }

  patch<T>(path: string, body: unknown, options?: ApiOptions): Observable<T> {
    return this.request<T>('PATCH', path, body, options);
  }

  private request<T>(method: string, path: string, body: unknown, options: ApiOptions = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(options.params ?? {})) {
      // Bỏ bộ lọc để trống; vẫn giữ false và 0
      if (value !== null && value !== undefined && value !== '') params = params.set(key, value);
    }
    return this.http
      .request<T>(method, this.baseUrl + path, {
        body,
        params,
        context: new HttpContext().set(PUBLIC_REQUEST, options.isPublic ?? false),
      })
      .pipe(catchError((err) => throwError(() => toApiError(err))));
  }
}
