import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import { API_BASE_URL, PUBLIC_REQUEST } from './api.config';
import { toApiError } from './api-error';
import { Page } from './models';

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

  /** Lấy hết các trang của một danh sách, dùng cho ô chọn. Mỗi trang 100 dòng, mức tối đa của API. */
  getAll<T>(path: string, params: QueryParams = {}): Observable<T[]> {
    const limit = 100;
    const load = (page: number) => this.get<Page<T>>(path, { params: { ...params, page, limit } });
    return load(1).pipe(
      switchMap((first) => {
        const rest = Array.from(
          { length: Math.ceil(first.meta.total / limit) - 1 },
          (_, i) => i + 2,
        );
        if (!rest.length) return of(first.items);
        return forkJoin(rest.map(load)).pipe(
          map((pages) => [first, ...pages].flatMap((page) => page.items)),
        );
      }),
    );
  }

  post<T>(path: string, body: unknown, options?: ApiOptions): Observable<T> {
    return this.request<T>('POST', path, body, options);
  }

  put<T>(path: string, body: unknown, options?: ApiOptions): Observable<T> {
    return this.request<T>('PUT', path, body, options);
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
