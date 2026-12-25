import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { API_BASE_URL } from '../core/api.config';
import { authInterceptor } from '../core/auth.interceptor';
import { TOKEN_KEY } from '../core/auth.service';
import { PageTitleStrategy } from '../core/page-title.strategy';

// Chạy route thật với Backend giả. Có sẵn token để chắc chắn trang công khai không gửi token.
const cls = (over = {}) => ({
  id: 2,
  code: 'HSK2-T246-18',
  courseName: 'Luyện thi HSK 2',
  teacherName: 'Lý Thu Trang',
  mode: 'OFFLINE',
  campus: 'Cơ sở 1',
  startDate: '2027-01-06',
  tuitionFee: 4000000,
  availableSeats: 3,
  schedules: [{ weekday: 2, startTime: '18:00', endTime: '19:30' }],
  ...over,
});
const course = {
  id: 7,
  programId: 3,
  levelId: 6,
  code: 'ZH-HSK1',
  name: 'Luyện thi HSK 1',
  tuitionFee: 3500000,
  totalSessions: 24,
  sessionMinutes: 90,
  description: 'Cho người mới',
  isActive: true,
};
const catalog: Record<string, unknown[]> = {
  '/api/languages': [
    { id: 1, code: 'EN', name: 'Tiếng Anh' },
    { id: 3, code: 'ZH', name: 'Tiếng Trung' },
  ],
  '/api/programs': [
    { id: 1, languageId: 1, name: 'Anh giao tiếp', type: 'COMMUNICATION' },
    { id: 3, languageId: 3, name: 'Luyện thi HSK', type: 'EXAM_PREP' },
  ],
  '/api/levels': [
    { id: 1, languageId: 1, code: 'A1', name: 'A1', rankOrder: 1 },
    { id: 6, languageId: 3, code: 'HSK1', name: 'HSK 1', rankOrder: 1 },
  ],
};
const page = (items: unknown[], total = items.length) => ({
  items,
  meta: { page: 1, limit: 6, total },
});
const fail = (code: string, message: string) => ({ error: { code, message } });

describe('Trang công khai', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let el: HTMLElement;

  beforeEach(async () => {
    sessionStorage.setItem(TOKEN_KEY, 'jwt');
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api' },
        { provide: TitleStrategy, useExisting: PageTitleStrategy },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });
  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  /** Chờ đúng một yêu cầu tới đường dẫn và kiểm tra không kèm token. */
  async function request(url: string): Promise<TestRequest> {
    let found: TestRequest | undefined;
    await vi.waitFor(() => {
      harness.detectChanges();
      found = http.expectOne((r) => r.url === url);
    });
    expect(found!.request.headers.has('Authorization'), url).toBe(false);
    return found!;
  }
  // Không dùng whenStable: nó chờ cả những yêu cầu mà test chưa trả lời
  const settle = async () => {
    await new Promise((resolve) => setTimeout(resolve));
    harness.detectChanges();
  };
  async function reply(url: string, body: object, status = 200) {
    const req = await request(url);
    req.flush(body, { status, statusText: String(status) });
    await settle();
    return req.request;
  }
  async function open(url: string) {
    await harness.navigateByUrl(url);
    el = harness.fixture.nativeElement;
  }
  const replyCatalog = async () => {
    for (const [url, body] of Object.entries(catalog)) await reply(url, body);
  };
  const text = () => el.textContent!.replace(/\s+/g, ' ');
  const button = (label: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent!.includes(label))!;
  const selectOf = (label: string) =>
    [...el.querySelectorAll('app-filter-select')]
      .find((f) => f.querySelector('label')!.textContent === label)!
      .querySelector('select')!;
  const optionsOf = (label: string) =>
    [...selectOf(label).options].slice(1).map((o) => o.text.trim());
  const choose = (label: string, value: string) => {
    selectOf(label).value = value;
    selectOf(label).dispatchEvent(new Event('change'));
  };

  describe('Lớp đang mở', () => {
    it('trang chủ mở danh sách lớp, hiện đúng thông tin và nhãn "Đủ chỗ"', async () => {
      await open('/');
      expect(TestBed.inject(Router).url).toBe('/lop-dang-mo');
      const req = await reply(
        '/api/public/classes',
        page([cls(), cls({ id: 3, availableSeats: 0 })], 8),
      );
      expect(req.params.toString()).toBe('limit=6');
      await reply('/api/public/courses', page([course]));

      const cards = el.querySelectorAll('app-class-card');
      expect(cards[0].textContent).toContain('Đang mở');
      expect(cards[0].textContent).toContain('Còn 3 chỗ');
      expect(cards[0].textContent).toContain('06/01/2027');
      expect(cards[0].textContent).toContain('4.000.000 đ');
      expect(cards[0].textContent).toContain('Tại trung tâm · Cơ sở 1');
      expect(cards[1].textContent).toContain('Đủ chỗ');
      expect(cards[1].textContent).toContain('Hết chỗ');
      expect(text()).toContain('Tìm thấy 8 lớp');
    });

    it('đổi bộ lọc thì gọi lại API, về trang 1 và ghi lên địa chỉ', async () => {
      await open('/lop-dang-mo?courseId=7&page=2');
      const first = await reply('/api/public/classes', page([cls()]));
      expect(first.params.toString()).toBe('courseId=7&page=2&limit=6');
      await reply('/api/public/courses', page([course]));
      expect(selectOf('Khóa học').value).toBe('7'); // danh sách khóa tải sau vẫn chọn đúng

      choose('Thứ', '8');
      const second = await reply('/api/public/classes', page([]));
      expect(second.params.toString()).toBe('courseId=7&weekday=8&limit=6');
      expect(TestBed.inject(Router).url).toBe('/lop-dang-mo?courseId=7&weekday=8');
      expect(text()).toContain('Không tìm thấy lớp phù hợp');

      button('Xóa bộ lọc').click();
      const third = await reply('/api/public/classes', page([cls()]));
      expect(third.params.toString()).toBe('limit=6');
      expect(selectOf('Khóa học').value).toBe('');
    });

    it('lỗi thì hiện thông báo và thử lại được', async () => {
      await open('/lop-dang-mo');
      await reply('/api/public/classes', fail('INTERNAL_ERROR', 'Lỗi hệ thống'), 500);
      await reply('/api/public/courses', page([]));
      expect(text()).toContain('Lỗi hệ thống');
      button('Thử lại').click();
      await reply('/api/public/classes', page([cls()]));
      expect(el.querySelectorAll('app-class-card')).toHaveLength(1);
    });
  });

  describe('Chi tiết lớp', () => {
    const CHECK = '/api/registrations/check-eligibility';
    const openClass = async () => {
      await open('/lop-dang-mo/2');
      await reply('/api/public/classes/2', cls());
    };

    it('đủ điều kiện: hiện số chỗ và số giờ giữ chỗ do API trả', async () => {
      await openClass();
      expect(text()).toContain('Lý Thu Trang');
      button('Kiểm tra điều kiện').click();
      const req = await reply(CHECK, { eligible: true, availableSeats: 3, holdHours: 24 });
      expect(req.body).toEqual({ classId: 2 });
      expect(text()).toContain('Lớp còn 3 chỗ. Phiếu giữ chỗ có hiệu lực 24 giờ.');
    });

    it('hết chỗ: gợi ý lớp thay thế; mở lớp đó thì kết quả cũ biến mất', async () => {
      await openClass();
      button('Kiểm tra điều kiện').click();
      await reply(CHECK, {
        eligible: false,
        reasonCode: 'CLASS_FULL',
        availableSeats: 0,
        alternatives: [{ id: 3, code: 'HSK2-T357-20', availableSeats: 15 }],
      });
      expect(text()).toContain('Lớp đã đủ chỗ');
      const link = el.querySelector<HTMLAnchorElement>('app-registration-check li a')!;
      expect(link.getAttribute('href')).toBe('/lop-dang-mo/3');

      link.click();
      await reply('/api/public/classes/3', cls({ id: 3, code: 'HSK2-T357-20' }));
      expect(text()).toContain('HSK2-T357-20');
      expect(text()).not.toContain('Lớp đã đủ chỗ');
    });

    it('hết chỗ và không có lớp thay thế; lớp không nhận đăng ký; lỗi mạng', async () => {
      await openClass();
      button('Kiểm tra điều kiện').click();
      await reply(CHECK, { eligible: false, reasonCode: 'CLASS_FULL', alternatives: [] });
      expect(text()).toContain('Hiện chưa có lớp khác cùng khóa còn chỗ.');

      button('Kiểm tra điều kiện').click();
      await reply(CHECK, { eligible: false, reasonCode: 'CLASS_NOT_OPEN' });
      expect(text()).toContain('Lớp hiện không nhận đăng ký');

      button('Kiểm tra điều kiện').click();
      (await request(CHECK)).error(new ProgressEvent('error'));
      await settle();
      expect(text()).toContain('Không kết nối được máy chủ');
    });

    it('lớp không tồn tại hoặc id sai thì báo không tìm thấy', async () => {
      await open('/lop-dang-mo/99');
      await reply('/api/public/classes/99', fail('CLASS_NOT_FOUND', 'x'), 404);
      expect(text()).toContain('Không tìm thấy lớp học');
      await open('/lop-dang-mo/abc');
      await reply('/api/public/classes/abc', fail('VALIDATION_ERROR', 'x'), 400);
      expect(text()).toContain('Không tìm thấy lớp học');
    });
  });

  describe('Khóa học', () => {
    it('bộ lọc lấy từ API-07; đổi ngôn ngữ thì thu hẹp và bỏ trình độ cũ', async () => {
      await open('/khoa-hoc?levelId=1');
      await reply('/api/public/courses', page([course]));
      await replyCatalog();
      expect(optionsOf('Ngôn ngữ')).toEqual(['Tiếng Anh', 'Tiếng Trung']);
      expect(optionsOf('Trình độ')).toEqual(['A1', 'HSK 1']);
      expect(optionsOf('Chương trình')).toEqual(['Giao tiếp', 'Luyện thi']);
      const card = el.querySelector('app-course-card')!.textContent;
      for (const part of ['Tiếng Trung', 'Luyện thi', 'HSK 1', '24 buổi', '3.500.000 đ']) {
        expect(card).toContain(part);
      }

      choose('Ngôn ngữ', '3');
      const byLanguage = await reply('/api/public/courses', page([course]));
      expect(byLanguage.params.toString()).toBe('languageId=3&limit=6');
      expect(optionsOf('Trình độ')).toEqual(['HSK 1']);

      choose('Chương trình', 'EXAM_PREP');
      const byType = await reply('/api/public/courses', page([]));
      expect(byType.params.toString()).toBe('languageId=3&programType=EXAM_PREP&limit=6');
      expect(text()).toContain('Không tìm thấy khóa học phù hợp');
    });

    it('chi tiết khóa hiện các lớp đang mở của khóa', async () => {
      await open('/khoa-hoc/7');
      await replyCatalog();
      await reply('/api/public/courses/7', course);
      const req = await reply('/api/public/classes', page([cls()]));
      expect(req.params.get('courseId')).toBe('7');
      expect(text()).toContain('Cho người mới');
      expect(text()).toContain('1 lớp đang mở');
      expect(el.querySelectorAll('app-class-card')).toHaveLength(1);
    });

    it('khóa chưa có lớp, và khóa không tồn tại', async () => {
      await open('/khoa-hoc/7');
      await replyCatalog();
      await reply('/api/public/courses/7', course);
      await reply('/api/public/classes', page([]));
      expect(text()).toContain('Khóa này chưa có lớp nào đang mở');

      await open('/khoa-hoc/99');
      await reply('/api/public/courses/99', fail('NOT_FOUND', 'x'), 404);
      expect(text()).toContain('Không tìm thấy khóa học');
    });
  });

  describe('Tra cứu phiếu', () => {
    const LOOKUP = '/api/public/registrations/lookup';
    const search = (code: string, phone: string) => {
      for (const [id, value] of Object.entries({ code, phone })) {
        const input = el.querySelector<HTMLInputElement>(`#${id}`)!;
        input.value = value;
        input.dispatchEvent(new Event('input'));
      }
      button('Tra cứu').click();
    };

    it('chuẩn hóa dữ liệu gửi đi; hạn giữ chỗ có ngày và giờ Việt Nam', async () => {
      await open('/tra-cuu-phieu');
      search(' gc-261218-j9k0 ', '0905 123.456');
      const req = await reply(LOOKUP, {
        code: 'GC-261218-J9K0',
        status: 'HOLD',
        className: 'HSK1-T246-18',
        expiresAt: '2026-12-31T18:30:00.000Z',
        maskedPhone: '0905***456',
      });
      expect(req.body).toEqual({ code: 'GC-261218-J9K0', phone: '0905123456' });
      expect(text()).toContain('Đang giữ chỗ');
      expect(text()).toContain('01/01/2027 01:30 (giờ Việt Nam)');
      expect(text()).toContain('0905***456');
    });

    it('sai định dạng thì báo ngay dưới ô, không gọi API', async () => {
      await open('/tra-cuu-phieu');
      search('ABC', '123');
      await settle();
      http.expectNone(LOOKUP);
      expect(el.querySelectorAll('mat-error')).toHaveLength(2);
    });

    it('sai thông tin và bị chặn thì hiện thông báo của API', async () => {
      await open('/tra-cuu-phieu');
      search('GC-261218-J9K0', '0905123456');
      await reply(LOOKUP, fail('AUTH_FAILED', 'Mã phiếu hoặc số điện thoại không đúng'), 403);
      expect(text()).toContain('Mã phiếu hoặc số điện thoại không đúng');
      search('GC-261218-J9K0', '0905123457');
      await reply(LOOKUP, fail('TOO_MANY_ATTEMPTS', 'Bạn đã thử sai quá nhiều lần'), 429);
      expect(text()).toContain('Bạn đã thử sai quá nhiều lần');
    });
  });
});
