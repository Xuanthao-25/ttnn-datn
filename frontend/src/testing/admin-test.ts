import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, expect } from 'vitest';
import { routes } from '../app/app.routes';
import { API_BASE_URL } from '../app/core/api.config';
import { authInterceptor } from '../app/core/auth.interceptor';
import { TOKEN_KEY } from '../app/core/auth.service';

export interface ApiFailure {
  status: number;
  code: string;
  message?: string;
  fields?: string[];
}
/** Trả lời của Backend giả: dữ liệu, lỗi (status 0 là mất mạng), hoặc null để giữ yêu cầu lại. */
export type Reply = ApiFailure | object | null;

export const page = (items: unknown[], total = items.length, limit = 20) => ({
  items,
  meta: { page: 1, limit, total },
});

/**
 * Chạy trang quản trị với route thật và Backend giả. Gọi trong describe, trước beforeEach của nơi gọi;
 * beforeEach đó điền handlers theo dạng 'GET /api/classes'. Yêu cầu không có handler làm test lỗi.
 */
export function setUpAdminTest() {
  const handlers: Record<string, (req: TestRequest) => Reply> = {};
  const calls: { key: string; body: unknown; auth: string | null }[] = [];
  const held: TestRequest[] = [];
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    sessionStorage.setItem(TOKEN_KEY, 'jwt');
    for (const key of Object.keys(handlers)) delete handlers[key];
    calls.length = 0;
    held.length = 0;
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api' },
        // Không có hiệu ứng thì hộp thoại đóng ngay, kết quả test không phụ thuộc tốc độ máy
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    sessionStorage.clear();
  });

  function answer(req: TestRequest, reply: Reply) {
    if (req.cancelled) return;
    if (reply === null) held.push(req);
    else if ('status' in reply && typeof reply.status === 'number') {
      const { status, code, message = 'Lỗi', fields } = reply as ApiFailure;
      if (status === 0) req.error(new ProgressEvent('error'));
      else {
        req.flush({ error: { code, message, fields } }, { status, statusText: String(status) });
      }
    } else req.flush(reply);
  }
  /** Trả lời mọi yêu cầu tới khi không còn yêu cầu mới. */
  async function settle() {
    for (let idle = 0; idle < 4; idle++) {
      await new Promise((resolve) => setTimeout(resolve));
      harness.detectChanges();
      for (const req of http.match(() => true)) {
        idle = -1;
        const key = `${req.request.method} ${req.request.url}`;
        const query = req.request.params.toString();
        calls.push({
          key: query ? `${key}?${query}` : key,
          body: req.request.body,
          auth: req.request.headers.get('Authorization'),
        });
        expect(Object.keys(handlers), key).toContain(key);
        answer(req, handlers[key](req));
      }
    }
  }
  async function open(url: string) {
    const done = harness.navigateByUrl(url);
    await settle();
    await done;
    await settle();
  }
  const keys = () => calls.map((c) => c.key);
  const body = () => document.body;
  const text = (selector: string) =>
    body().querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const button = (label: string, scope = 'body') =>
    [...body().querySelectorAll<HTMLElement>(`${scope} button, ${scope} a`)].find(
      (b) => b.getAttribute('aria-label') === label || b.textContent!.trim().endsWith(label),
    );
  async function click(label: string, scope?: string) {
    const target = button(label, scope);
    expect(target, label).toBeDefined();
    target!.click();
    await settle();
  }
  const field = (id: string) => body().querySelector<HTMLInputElement>(`#${id}`)!;
  function fill(id: string, value: string) {
    field(id).value = value;
    field(id).dispatchEvent(new Event(field(id).tagName === 'SELECT' ? 'change' : 'input'));
  }
  const url = () => TestBed.inject(Router).url;

  return {
    ...{ handlers, calls, held, settle, open, keys, body },
    ...{ text, button, click, field, fill, url },
  };
}
