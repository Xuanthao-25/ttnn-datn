import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../app.routes';
import { API_BASE_URL } from '../core/api.config';
import { authInterceptor } from '../core/auth.interceptor';
import { TOKEN_KEY } from '../core/auth.service';
import { CENTER_INFO, contactItems } from '../core/center-info';
import { PublicClass } from '../core/models';
import { PageTitleStrategy } from '../core/page-title.strategy';

const cls = (id: number, startDate: string, availableSeats = 5): PublicClass => ({
  id,
  code: `LOP-${id}`,
  courseName: 'Luyện thi HSK 2',
  teacherName: 'Lý Thu Trang',
  mode: 'ONLINE',
  campus: null,
  startDate,
  tuitionFee: 4000000,
  availableSeats,
  schedules: [{ weekday: 2, startTime: '18:00', endTime: '19:30' }],
});
const page = (items: unknown[], total: number) => ({ items, meta: { page: 1, limit: 1, total } });

describe('Trang chủ', () => {
  const original = { ...CENTER_INFO };
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let el: HTMLElement;
  /** Địa chỉ kèm tham số; trả null là API lỗi 500. */
  let backend: Record<string, unknown>;
  let requested: string[];

  beforeEach(async () => {
    // 01:00 ngày 06/01 ở Việt Nam, vẫn là 05/01 theo UTC
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-05T18:00:00Z') });
    sessionStorage.setItem(TOKEN_KEY, 'jwt');
    requested = [];
    backend = {
      '/api/languages': [
        { id: 1, code: 'EN', name: 'Tiếng Anh' },
        { id: 3, code: 'ZH', name: 'Tiếng Trung' },
      ],
      '/api/public/courses?limit=1': page([], 14),
      '/api/public/courses?languageId=1&limit=1': page([], 9),
      '/api/public/courses?languageId=3&limit=1': page([], 0),
      '/api/public/classes?limit=1': page([], 27),
      '/api/public/classes?limit=100': page([cls(1, '2027-02-01')], 27),
    };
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
    vi.useRealTimers();
    http.verify();
    sessionStorage.clear();
    Object.assign(CENTER_INFO, original);
  });

  /** Trả lời mọi yêu cầu tới khi không còn yêu cầu mới. */
  async function serve() {
    for (let idle = 0; idle < 3; idle++) {
      await new Promise((resolve) => setTimeout(resolve));
      harness.detectChanges();
      for (const req of http.match(() => true)) {
        idle = -1;
        const url = req.request.urlWithParams;
        requested.push(url);
        expect(req.request.headers.has('Authorization'), url).toBe(false);
        expect(Object.keys(backend)).toContain(url);
        const body = backend[url];
        if (body === null) {
          req.flush(
            { error: { code: 'INTERNAL_ERROR', message: 'Lỗi hệ thống' } },
            { status: 500, statusText: 'Error' },
          );
        } else req.flush(body as object);
      }
    }
  }
  async function openHome() {
    await harness.navigateByUrl('/');
    el = harness.fixture.nativeElement;
    await serve();
  }
  const textOf = (selector: string) =>
    el.querySelector(selector)!.textContent!.replace(/\s+/g, ' ').trim();
  const codes = () =>
    [...el.querySelectorAll('app-class-card .code')].map((c) => c.textContent!.trim());
  const retryIn = (selector: string) =>
    [...el.querySelectorAll<HTMLButtonElement>(`${selector} button`)].find((b) =>
      b.textContent!.includes('Thử lại'),
    )!;

  it('mở ở "/", có giới thiệu, hai nút, menu đang chọn và không có đường dẫn', async () => {
    await openHome();
    expect(TestBed.inject(Router).url).toBe('/');
    expect(TestBed.inject(Title).getTitle()).toBe(CENTER_INFO.name);
    expect(textOf('h1')).toBe(CENTER_INFO.name);
    const links = [...el.querySelectorAll('app-hero a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/lop-dang-mo', '/khoa-hoc']);
    expect(textOf('nav.desktop a.active')).toBe('Trang chủ');
    expect(el.querySelector('.crumbs')).toBeNull();
  });

  it('menu "Trang chủ" không sáng ở trang khác', async () => {
    backend['/api/public/classes?limit=6'] = page([], 0);
    backend['/api/public/courses?limit=100'] = page([], 0);
    await harness.navigateByUrl('/lop-dang-mo');
    el = harness.fixture.nativeElement;
    await serve();
    expect([...el.querySelectorAll('nav.desktop a.active')].map((a) => a.textContent)).toEqual([
      'Lớp đang mở',
    ]);
    expect(el.querySelector('.crumbs')).not.toBeNull();
  });

  it('ba con số lấy từ số ngôn ngữ và meta.total', async () => {
    await openHome();
    const numbers = [...el.querySelectorAll('app-home-stats strong')].map((s) => s.textContent);
    expect(numbers).toEqual(['2', '14', '27']);
  });

  it('thẻ ngôn ngữ có số khóa và mở trang Khóa học đã lọc sẵn', async () => {
    await openHome();
    const cards = [...el.querySelectorAll('app-language-card a')];
    expect(cards.map((a) => a.getAttribute('href'))).toEqual([
      '/khoa-hoc?languageId=1',
      '/khoa-hoc?languageId=3',
    ]);
    expect(cards[0].textContent).toContain('9 khóa học');
    expect(cards[1].textContent).toContain('Chưa có khóa học');
  });

  it('lớp sắp khai giảng: từ hôm nay theo giờ Việt Nam, còn chỗ, gần nhất trước, tối đa 3', async () => {
    backend['/api/public/classes?limit=100'] = page(
      [
        cls(1, '2027-03-01'),
        cls(2, '2027-01-05'), // hôm qua
        cls(3, '2027-01-20'),
        cls(4, '2027-01-10', 0), // hết chỗ
        cls(5, '2027-01-06'), // hôm nay
        cls(6, '2027-02-01'),
      ],
      6,
    );
    await openHome();
    expect(codes()).toEqual(['LOP-5', 'LOP-3', 'LOP-6']);
  });

  it('không có lớp phù hợp thì hiện thông báo', async () => {
    backend['/api/public/classes?limit=100'] = page([cls(2, '2026-12-01')], 1);
    await openHome();
    expect(codes()).toEqual([]);
    expect(textOf('app-home-upcoming')).toContain('Chưa có lớp sắp khai giảng còn chỗ');
  });

  it('một API lỗi thì chỉ khối đó báo lỗi, và thử lại được', async () => {
    const upcoming = backend['/api/public/classes?limit=100'];
    backend['/api/public/classes?limit=100'] = null;
    backend['/api/public/courses?limit=1'] = null;
    backend['/api/public/courses?languageId=1&limit=1'] = null;
    await openHome();
    expect(textOf('app-home-upcoming')).toContain('Lỗi hệ thống');
    const numbers = [...el.querySelectorAll('app-home-stats strong')].map((s) => s.textContent);
    expect(numbers).toEqual(['2', '—', '27']);
    const cards = [...el.querySelectorAll('app-language-card')].map((c) => c.textContent);
    expect(cards[0]).toContain('Chưa tải được số khóa học');
    expect(cards[1]).toContain('Chưa có khóa học');

    backend['/api/public/classes?limit=100'] = upcoming;
    backend['/api/public/courses?limit=1'] = page([], 14);
    requested = [];
    retryIn('app-home-upcoming').click();
    retryIn('app-home-stats').click();
    await serve();
    expect(requested.sort()).toEqual([
      '/api/public/classes?limit=100',
      '/api/public/courses?limit=1',
    ]);
    expect(codes()).toEqual(['LOP-1']);
    expect(textOf('app-home-stats')).toContain('14');
  });

  it('API ngôn ngữ lỗi thì các khối khác vẫn hiện', async () => {
    backend['/api/languages'] = null;
    await openHome();
    expect(textOf('app-home-languages')).toContain('Không tải được danh sách ngôn ngữ');
    expect(codes()).toEqual(['LOP-1']);
  });

  it('có 4 bước đăng ký, liên kết tra cứu, không ghi cứng số giờ', async () => {
    await openHome();
    expect(el.querySelectorAll('ol > li')).toHaveLength(4);
    expect(el.querySelector('ol a')!.getAttribute('href')).toBe('/tra-cuu-phieu');
    expect(textOf('ol')).not.toMatch(/\d+\s*giờ/);
  });

  it('chỉ hiện thông tin liên hệ đã điền, ở cả trang chủ và chân trang', async () => {
    Object.assign(CENTER_INFO, {
      name: 'Tên mới',
      address: '',
      phone: '0900 000 000',
      email: ' ',
      workingHours: '',
    });
    await openHome();
    expect([...el.querySelectorAll('dl dt')].map((d) => d.textContent)).toEqual(['Điện thoại']);
    expect(el.querySelector('footer a')!.getAttribute('href')).toBe('tel:0900000000');
    expect(textOf('header app-brand .name')).toBe('Tên mới');
    expect(textOf('footer')).toContain('Tên mới');
  });

  it('chưa điền gì thì ẩn cả khối Liên hệ', async () => {
    Object.assign(CENTER_INFO, { address: '', phone: '', email: '', workingHours: '' });
    expect(contactItems(CENTER_INFO)).toEqual([]);
    await openHome();
    expect(el.querySelector('#contact-title')).toBeNull();
    expect(el.querySelector('footer ul')).toBeNull();
  });
});
