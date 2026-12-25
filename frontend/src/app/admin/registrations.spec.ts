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
import { routes } from '../app.routes';
import { API_BASE_URL } from '../core/api.config';
import { authInterceptor } from '../core/auth.interceptor';
import { TOKEN_KEY } from '../core/auth.service';
import { Role } from '../core/models';

const LIST = '/quan-tri/phieu-giu-cho';
const CREATE = `${LIST}/tao-moi`;
const CHECK = '/api/registrations/check-eligibility';

const registration = (over = {}) => ({
  id: 5,
  code: 'GC-261218-J9K0',
  studentId: 9,
  classId: 1,
  classCode: 'HSK1-T246-18',
  source: 'STAFF',
  status: 'HOLD',
  contactFullName: 'Vũ Minh Em',
  contactEmail: 'em@example.com',
  holdAt: '2026-12-29T18:30:00.000Z',
  expiresAt: '2026-12-31T18:30:00.000Z',
  confirmedAt: null,
  confirmedBy: null,
  cancelledAt: null,
  cancelReason: null,
  conversationId: null,
  note: null,
  ...over,
});
const classItem = (id: number, code: string, availableSeats: number) => ({
  id,
  code,
  availableSeats,
  isFull: availableSeats <= 0,
  status: 'OPEN',
});
const page = (items: unknown[], total = items.length, limit = 20) => ({
  items,
  meta: { page: 1, limit, total },
});
const COUNTS: Record<string, number> = { HOLD: 31, CONFIRMED: 12, CANCELLED: 7, EXPIRED: 4 };

/** Trả lời của Backend giả: dữ liệu, lỗi, hoặc null để giữ yêu cầu lại chưa trả lời. */
interface ApiFailure {
  status: number;
  code: string;
  message?: string;
}
type Reply = ApiFailure | object | null;

describe('Phiếu giữ chỗ', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let role: Role;
  let handlers: Record<string, (req: TestRequest) => Reply>;
  let calls: { key: string; body: unknown; auth: string | null }[];
  let held: TestRequest[];

  beforeEach(async () => {
    sessionStorage.setItem(TOKEN_KEY, 'jwt');
    role = 'STAFF';
    calls = [];
    held = [];
    handlers = {
      'GET /api/auth/me': () => ({ id: 1, fullName: 'Nguyễn Minh Tâm', role }),
      'GET /api/registrations': (req) => {
        const status = req.request.params.get('status');
        if (req.request.params.get('limit') === '1') return page([], COUNTS[status!], 1);
        return page([registration(), registration({ id: 6, code: 'GC-6', status: 'CONFIRMED' })]);
      },
      'GET /api/registrations/5': () => registration(),
      'GET /api/students/9': () => ({ id: 9, phone: '0901000005' }),
      'GET /api/classes': () => page([classItem(1, 'HSK1-T246-18', 20), classItem(2, 'HSK2', 0)]),
      'GET /api/students': () => page([]),
    };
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
      const { status, code, message = 'Lỗi' } = reply as ApiFailure;
      if (status === 0) req.error(new ProgressEvent('error'));
      else req.flush({ error: { code, message } }, { status, statusText: String(status) });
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
  const main = () => text('main');
  const dialog = () => text('app-registration-dialog');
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
  function fill(id: string, value: string) {
    const input = body().querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
  }
  const url = () => TestBed.inject(Router).url;

  describe('Danh sách', () => {
    for (const r of ['STAFF', 'ADMIN'] as const) {
      it(`${r} xem được, số đếm lấy từ meta.total, hạn giữ có ngày và giờ Việt Nam`, async () => {
        role = r;
        await open(LIST);
        expect(url()).toBe(LIST);
        const counts = [...body().querySelectorAll('app-status-counts strong')];
        expect(counts.map((c) => c.textContent)).toEqual(['31', '12', '7', '4']);
        const rows = [...body().querySelectorAll('.data-table tbody tr')];
        expect(rows).toHaveLength(2);
        for (const part of ['GC-261218-J9K0', 'Vũ Minh Em', 'HSK1-T246-18', 'Nhân viên']) {
          expect(rows[0].textContent).toContain(part);
        }
        expect(rows[0].textContent).toContain('01/01/2027 01:30');
        // Chỉ phiếu đang giữ chỗ mới có nút xác nhận và hủy
        expect(rows[0].querySelectorAll('.confirm, .cancel')).toHaveLength(2);
        expect(rows[1].querySelectorAll('.confirm, .cancel')).toHaveLength(0);
      });
    }

    it('lọc theo ô đếm, lớp, nguồn: ghi lên địa chỉ, về trang 1; bấm lại ô đếm thì bỏ lọc', async () => {
      await open(`${LIST}?page=2`);
      const selects = () => [...body().querySelectorAll<HTMLSelectElement>('.filters select')];
      body().querySelector<HTMLElement>('app-status-counts button')!.click();
      await settle();
      expect(url()).toBe(`${LIST}?status=HOLD`);
      expect(selects()[0].value).toBe('HOLD');

      for (const [index, value] of [
        [1, '2'],
        [2, 'AGENT'],
      ] as const) {
        selects()[index].value = value;
        selects()[index].dispatchEvent(new Event('change'));
        await settle();
      }
      expect(keys().at(-1)).toBe(
        'GET /api/registrations?status=HOLD&classId=2&source=AGENT&limit=20',
      );

      body().querySelector<HTMLElement>('app-status-counts button')!.click();
      await settle();
      expect(url()).toBe(`${LIST}?classId=2&source=AGENT`);
      await click('Đặt lại');
      expect(url()).toBe(LIST);
    });

    it('ô chọn lớp lấy đủ các trang khi có hơn 100 lớp', async () => {
      handlers['GET /api/classes'] = (req) =>
        req.request.params.get('page') === '1'
          ? page([classItem(1, 'A', 1)], 150, 100)
          : page([classItem(2, 'B', 1)], 150, 100);
      await open(LIST);
      const options = body().querySelectorAll('.filters app-filter-select:nth-child(2) option');
      expect([...options].map((o) => o.textContent!.trim())).toEqual(['Tất cả lớp', 'A', 'B']);
    });

    it('trang hiện tại hết phiếu thì lùi về trang cuối còn phiếu', async () => {
      const original = handlers['GET /api/registrations'];
      handlers['GET /api/registrations'] = (req) =>
        req.request.params.get('page') === '3' ? page([], 40) : original(req);
      await open(`${LIST}?page=3`);
      expect(url()).toBe(`${LIST}?page=2`);
    });

    it('danh sách rỗng và lỗi', async () => {
      const original = handlers['GET /api/registrations'];
      handlers['GET /api/registrations'] = (req) =>
        req.request.params.get('limit') === '1' ? original(req) : page([]);
      await open(LIST);
      expect(main()).toContain('Không tìm thấy phiếu phù hợp');

      handlers['GET /api/registrations'] = () => ({
        status: 500,
        code: 'INTERNAL_ERROR',
        message: 'Lỗi hệ thống',
      });
      await open(`${LIST}?status=HOLD`);
      expect(main()).toContain('Lỗi hệ thống');
      handlers['GET /api/registrations'] = original;
      await click('Thử lại');
      expect(body().querySelectorAll('.data-table tbody tr')).toHaveLength(2);
    });
  });

  describe('Chi tiết, xác nhận, hủy', () => {
    /** Số lần tải lại danh sách và bốn số đếm kể từ lúc bắt đầu theo dõi. */
    const reloads = () => ({
      list: keys().filter((k) => k === 'GET /api/registrations?limit=20').length,
      counts: keys().filter((k) => k.endsWith('&limit=1')).length,
    });

    it('chi tiết hiện SĐT từ hồ sơ học viên; SĐT lỗi thì phần còn lại vẫn hiện', async () => {
      await open(LIST);
      await click('GC-261218-J9K0');
      expect(dialog()).toContain('0901000005');
      expect(dialog()).toContain('30/12/2026 01:30');
      expect(dialog()).toContain('em@example.com');
      await click('Đóng hộp thoại');

      handlers['GET /api/students/9'] = () => ({ status: 500, code: 'INTERNAL_ERROR' });
      await click('GC-261218-J9K0');
      expect(dialog()).toContain('Không tải được');
      expect(dialog()).toContain('em@example.com');
    });

    it('phiếu đã hủy: có lý do, không có hai nút', async () => {
      handlers['GET /api/registrations/5'] = () =>
        registration({
          status: 'CANCELLED',
          cancelledAt: '2026-12-30T00:00:00.000Z',
          cancelReason: 'Đổi lịch',
        });
      await open(LIST);
      await click('Xác nhận phiếu GC-261218-J9K0'); // danh sách cũ vẫn hiện nút
      expect(dialog()).toContain('Chi tiết phiếu giữ chỗ');
      expect(dialog()).toContain('Đổi lịch');
      expect(body().querySelector('app-registration-dialog textarea')).toBeNull();
      expect(button('Hủy phiếu', 'app-registration-dialog')).toBeUndefined();
      expect(button('Xác nhận', 'app-registration-dialog')).toBeUndefined();
    });

    it('xác nhận không cần ghi chú; xong thì đóng và tải lại danh sách, số đếm', async () => {
      handlers['POST /api/registrations/5/confirm'] = () => registration({ status: 'CONFIRMED' });
      await open(LIST);
      await click('GC-261218-J9K0');
      await click('Xác nhận', 'app-registration-dialog');
      calls = [];
      await click('Xác nhận', 'app-registration-dialog');
      expect(calls[0]).toMatchObject({
        key: 'POST /api/registrations/5/confirm',
        body: { note: null },
      });
      expect(reloads()).toEqual({ list: 1, counts: 4 });
      await vi.waitFor(() => expect(body().querySelector('app-registration-dialog')).toBeNull());
    });

    it('hủy bắt buộc có lý do; bấm hai lần chỉ gửi một yêu cầu', async () => {
      handlers['POST /api/registrations/5/cancel'] = () => null;
      await open(LIST);
      await click('Hủy phiếu GC-261218-J9K0');
      fill('note', '   ');
      await click('Hủy phiếu', 'app-registration-dialog form');
      expect(dialog()).toContain('Vui lòng nhập lý do hủy');
      expect(keys().some((k) => k.startsWith('POST'))).toBe(false);

      fill('note', ' Học viên đổi ý ');
      const form = body().querySelector('app-registration-dialog form')!;
      form.dispatchEvent(new Event('submit'));
      form.dispatchEvent(new Event('submit'));
      await settle();
      form.dispatchEvent(new Event('submit'));
      await settle();
      expect(calls.filter((c) => c.key.startsWith('POST')).map((c) => c.body)).toEqual([
        { reason: 'Học viên đổi ý' },
      ]);
    });

    it('409 vì phiếu vừa hết hạn: báo rõ, hiện trạng thái mới và tải lại danh sách', async () => {
      handlers['POST /api/registrations/5/confirm'] = () => ({
        status: 409,
        code: 'REGISTRATION_EXPIRED',
        message: 'Phiếu giữ chỗ đã hết hạn',
      });
      await open(LIST);
      await click('Xác nhận phiếu GC-261218-J9K0');
      handlers['GET /api/registrations/5'] = () => registration({ status: 'EXPIRED' });
      calls = [];
      await click('Xác nhận', 'app-registration-dialog');
      expect(dialog()).toContain('Phiếu giữ chỗ đã hết hạn');
      expect(dialog()).toContain('Hết hạn');
      expect(button('Xác nhận', 'app-registration-dialog')).toBeUndefined();
      expect(reloads()).toEqual({ list: 1, counts: 4 });
    });
  });

  describe('Tạo phiếu tại quầy', () => {
    const ELIGIBLE = { eligible: true, availableSeats: 20, holdHours: 24 };
    beforeEach(() => {
      handlers[`POST ${CHECK}`] = () => ELIGIBLE;
    });
    const toStep2 = async (classId = '1', phone = '+84 901.000-005') => {
      await open(CREATE);
      fill('class', classId);
      fill('phone', phone);
      await click('Kiểm tra điều kiện');
    };
    const toStep3 = async () => {
      await toStep2();
      await click('Tiếp tục');
    };
    const submit = async () => {
      body().querySelector('main form')!.dispatchEvent(new Event('submit'));
      await settle();
    };
    const tick = () => body().querySelector<HTMLElement>('mat-checkbox input')!.click();
    const posts = () => calls.filter((c) => c.key === 'POST /api/registrations');

    it('bước 1: chỉ lấy lớp đang mở, chặn khi thiếu lớp hoặc SĐT sai', async () => {
      await open(CREATE);
      expect(keys()).toContain('GET /api/classes?status=OPEN&page=1&limit=100');
      expect(text('#class')).toContain('HSK1-T246-18 · Còn 20 chỗ');
      expect(text('#class')).toContain('HSK2 · Đủ chỗ');
      fill('phone', '123');
      await click('Kiểm tra điều kiện');
      expect(body().querySelectorAll('mat-error')).toHaveLength(2);
      expect(keys()).not.toContain(`POST ${CHECK}`);
    });

    it('bước 2: gửi token và SĐT đã chuẩn hóa, hiện số giờ do API trả', async () => {
      await toStep2();
      expect(calls.find((c) => c.key === `POST ${CHECK}`)).toMatchObject({
        body: { classId: 1, studentPhone: '0901000005' },
        auth: 'Bearer jwt',
      });
      expect(main()).toContain('còn 20 chỗ, phiếu được giữ 24 giờ');
    });

    it('đăng ký trùng và lớp không mở thì không đi tiếp được', async () => {
      handlers[`POST ${CHECK}`] = () => ({
        eligible: false,
        reasonCode: 'DUPLICATE_REGISTRATION',
      });
      await toStep2();
      expect(main()).toContain('Học viên đã có phiếu còn hiệu lực ở lớp này');
      expect(button('Tiếp tục')).toBeUndefined();
      handlers[`POST ${CHECK}`] = () => ({ eligible: false, reasonCode: 'CLASS_NOT_OPEN' });
      await click('Quay lại', 'main .body');
      await click('Kiểm tra điều kiện');
      expect(main()).toContain('Lớp hiện không nhận đăng ký');
    });

    it('lớp đầy: chọn lớp thay thế thì kiểm tra lại với lớp đó', async () => {
      handlers[`POST ${CHECK}`] = (req) =>
        req.request.body.classId === 2
          ? {
              eligible: false,
              reasonCode: 'CLASS_FULL',
              availableSeats: 0,
              alternatives: [{ id: 1, code: 'HSK1-T246-18', availableSeats: 20 }],
            }
          : ELIGIBLE;
      await toStep2('2');
      expect(main()).toContain('Lớp đã đủ chỗ');
      await click('Chọn lớp HSK1-T246-18');
      expect(calls.filter((c) => c.key === `POST ${CHECK}`).at(-1)!.body).toEqual({
        classId: 1,
        studentPhone: '0901000005',
      });
      expect(main()).toContain('Đủ điều kiện');
    });

    it('kiểm tra lỗi mạng thì thử lại được', async () => {
      handlers[`POST ${CHECK}`] = () => ({ status: 0, code: '' });
      await toStep2();
      expect(main()).toContain('Không kết nối được máy chủ');
      handlers[`POST ${CHECK}`] = () => ELIGIBLE;
      await click('Thử lại');
      expect(main()).toContain('Đủ điều kiện');
    });

    it('bước 3: bắt buộc họ tên, email đúng và tích xác nhận', async () => {
      await toStep3();
      fill('full-name', 'A');
      fill('email', 'a@b');
      await submit();
      expect(body().querySelectorAll('mat-error')).toHaveLength(2);
      expect(main()).toContain('Vui lòng xác nhận thông tin với học viên');
      fill('full-name', 'Vũ Minh Em');
      fill('email', 'em@example.com');
      await submit();
      expect(posts()).toHaveLength(0); // vẫn chưa tích
    });

    it('SĐT đã có hồ sơ thì điền sẵn; tìm hồ sơ lỗi thì vẫn nhập tay được', async () => {
      handlers['GET /api/students'] = () =>
        page([
          { id: 1, phone: '0999999999', fullName: 'Người khác', email: null },
          { id: 9, phone: '0901000005', fullName: 'Vũ Minh Em', email: 'em@example.com' },
        ]);
      await toStep3();
      expect(body().querySelector<HTMLInputElement>('#full-name')!.value).toBe('Vũ Minh Em');
      expect(main()).toContain('đã có hồ sơ');

      handlers['GET /api/students'] = () => ({ status: 500, code: 'INTERNAL_ERROR' });
      await click('Quay lại', 'main form');
      await click('Quay lại', 'main .body');
      fill('phone', '0901000006');
      await click('Kiểm tra điều kiện');
      await click('Tiếp tục');
      expect(body().querySelector<HTMLInputElement>('#full-name')!.value).toBe('');
    });

    it('tạo thành công: gửi đúng một lần, hiện mã phiếu và hạn giữ', async () => {
      handlers['POST /api/registrations'] = () => null;
      await toStep3();
      fill('full-name', ' Vũ Minh Em ');
      fill('email', ' em@example.com ');
      tick();
      const form = body().querySelector('main form')!;
      form.dispatchEvent(new Event('submit'));
      form.dispatchEvent(new Event('submit'));
      await settle();
      await submit();
      expect(posts().map((c) => c.body)).toEqual([
        {
          classId: 1,
          student: { fullName: 'Vũ Minh Em', phone: '0901000005', email: 'em@example.com' },
        },
      ]);
      held[0].flush(registration({ code: 'GC-261225-MOI1' }));
      await settle();
      expect(main()).toContain('Tạo phiếu giữ chỗ thành công');
      expect(main()).toContain('GC-261225-MOI1');
      expect(main()).toContain('01/01/2027 01:30');
      expect(button('Sao chép mã')).toBeDefined();

      await click('Tạo phiếu khác');
      expect(body().querySelector<HTMLInputElement>('#phone')!.value).toBe('');
    });

    it('409 khi tạo: báo rõ, kiểm tra lại được và giữ nội dung đã nhập', async () => {
      handlers['POST /api/registrations'] = () => ({
        status: 409,
        code: 'CLASS_FULL',
        message: 'Lớp đã đủ sĩ số',
      });
      await toStep3();
      fill('full-name', 'Vũ Minh Em');
      fill('email', 'em@example.com');
      tick();
      await submit();
      expect(main()).toContain('Chưa tạo được phiếu. Lớp đã đủ sĩ số');
      calls = [];
      await click('Kiểm tra lại điều kiện');
      expect(keys()).toContain(`POST ${CHECK}`);
      expect(main()).toContain('Kết quả kiểm tra');
      await click('Tiếp tục');
      expect(body().querySelector<HTMLInputElement>('#full-name')!.value).toBe('Vũ Minh Em');
      expect(body().querySelector<HTMLInputElement>('mat-checkbox input')!.checked).toBe(false);
    });

    it('mất mạng khi tạo: nhắc phiếu có thể đã được tạo', async () => {
      handlers['POST /api/registrations'] = () => ({ status: 0, code: '' });
      await toStep3();
      fill('full-name', 'Vũ Minh Em');
      fill('email', 'em@example.com');
      tick();
      await submit();
      expect(main()).toContain('Phiếu có thể đã được tạo');
      expect(button('Kiểm tra lại điều kiện')).toBeDefined();
    });
  });
});
