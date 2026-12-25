import { page, setUpAdminTest } from '../../testing/admin-test';
import { Role } from '../core/models';

const LIST = '/quan-tri/hoc-vien';
const student = (over = {}) => ({
  id: 9,
  fullName: 'Vũ Minh Em',
  phone: '0901000005',
  email: null,
  declaredLevelId: 6,
  goal: 'Du học',
  availabilityNote: null,
  createdAt: '2026-12-24T18:30:00.000Z',
  ...over,
});
const registration = {
  id: 5,
  code: 'GC-261218-J9K0',
  classCode: 'HSK1-T246-18',
  contactFullName: 'Vũ Minh Em',
  status: 'CONFIRMED',
  expiresAt: '2026-12-31T18:30:00.000Z',
};

describe('Học viên', () => {
  const { handlers, calls, settle, open, keys, body, text, click, field, fill, url } =
    setUpAdminTest();
  let role: Role;
  const sent = (key: string) => calls.filter((c) => c.key === key).map((c) => c.body);
  const errors = () =>
    [...body().querySelectorAll('app-student-form mat-error')].map((e) => e.textContent!.trim());
  const save = () => click('Lưu', 'app-student-form');

  beforeEach(() => {
    role = 'STAFF';
    Object.assign(handlers, {
      'GET /api/auth/me': () => ({ id: 1, fullName: 'Nguyễn Minh Tâm', role }),
      'GET /api/languages': () => [{ id: 3, name: 'Tiếng Trung' }],
      'GET /api/programs': () => [],
      'GET /api/levels': () => [{ id: 6, languageId: 3, name: 'HSK 1' }],
      'GET /api/students': () => page([student()], 45),
      'GET /api/students/9': () => ({ ...student(), registrations: [registration] }),
    });
  });

  for (const r of ['STAFF', 'ADMIN'] as const) {
    it(`${r} xem được danh sách, có trình độ và ngày tạo theo giờ Việt Nam`, async () => {
      role = r;
      await open(LIST);
      for (const part of ['Vũ Minh Em', '0901000005', 'HSK 1', '25/12/2026', '45 học viên']) {
        expect(text('main')).toContain(part);
      }
    });
  }

  it('tìm sau khi ngừng gõ, về trang 1, không đưa SĐT lên địa chỉ', async () => {
    await open(LIST);
    await click('Trang 2');
    expect(keys().at(-1)).toBe('GET /api/students?page=2&limit=20');
    const box = body().querySelector<HTMLInputElement>('input[type=search]')!;
    calls.length = 0;
    for (const value of ['09', '0901', ' 0901000005 ']) {
      box.value = value;
      box.dispatchEvent(new Event('input'));
    }
    handlers['GET /api/students'] = () => page([]);
    await vi.waitFor(async () => {
      await settle();
      expect(keys()).toEqual(['GET /api/students?q=0901000005&page=1&limit=20']);
    });
    expect(url()).toBe(LIST);
    expect(text('main')).toContain('Không tìm thấy học viên phù hợp');
  });

  it('danh mục trình độ lỗi thì danh sách vẫn hiện', async () => {
    handlers['GET /api/levels'] = () => ({ status: 500, code: 'X' });
    await open(LIST);
    expect(text('main')).toContain('Vũ Minh Em');
    await click('Thêm học viên');
    expect(text('app-student-form')).toContain('Không tải được danh sách trình độ');
  });

  it('hồ sơ có lịch sử phiếu, mở được chi tiết phiếu', async () => {
    handlers['GET /api/registrations/5'] = () => ({
      ...registration,
      studentId: 9,
      source: 'STAFF',
      holdAt: registration.expiresAt,
    });
    await open(LIST);
    await click('Vũ Minh Em');
    const profile = text('app-student-dialog');
    for (const part of ['HSK 1', 'Du học', 'Lịch sử phiếu (1)', 'HSK1-T246-18', 'Đã xác nhận']) {
      expect(profile).toContain(part);
    }
    await click('GC-261218-J9K0', 'app-student-dialog');
    expect(text('app-registration-dialog')).toContain('Chi tiết phiếu giữ chỗ');
  });

  it('học viên chưa có phiếu', async () => {
    handlers['GET /api/students/9'] = () => ({ ...student(), registrations: [] });
    await open(LIST);
    await click('Vũ Minh Em');
    expect(text('app-student-dialog')).toContain('Học viên chưa có phiếu nào');
  });

  it('thêm: kiểm tra dữ liệu, chuẩn hóa SĐT, ô trống gửi null', async () => {
    handlers['POST /api/students'] = () => student();
    await open(LIST);
    await click('Thêm học viên');
    fill('email', 'a@b');
    await save();
    expect(errors()).toHaveLength(3);
    expect(sent('POST /api/students')).toEqual([]);

    fill('full-name', ' Vũ Minh Em ');
    fill('phone', '+84 901.000-005');
    fill('email', '');
    fill('level', '6');
    calls.length = 0;
    await save();
    expect(sent('POST /api/students')).toEqual([
      {
        fullName: 'Vũ Minh Em',
        phone: '0901000005',
        email: null,
        declaredLevelId: 6,
        goal: null,
        availabilityNote: null,
      },
    ]);
    expect(keys()).toContain('GET /api/students?page=1&limit=20');
    expect(body().querySelector('app-student-form')).toBeNull();
  });

  it('trùng SĐT hiện ngay dưới ô SĐT; sửa SĐT thì hết lỗi', async () => {
    handlers['POST /api/students'] = () => ({
      status: 409,
      code: 'DUPLICATE_VALUE',
      message: 'Giá trị đã tồn tại',
      fields: ['phone'],
    });
    await open(LIST);
    await click('Thêm học viên');
    fill('full-name', 'Vũ Minh Em');
    fill('phone', '0901000005');
    await save();
    const error = field('phone').closest('mat-form-field')!.querySelector('mat-error');
    expect(error!.textContent).toContain('Số điện thoại này đã có hồ sơ học viên khác.');
    fill('phone', '0901000006');
    await settle();
    expect(errors()).toEqual([]);
  });

  it('sửa: điền sẵn, lưu xong tải lại hồ sơ và danh sách', async () => {
    handlers['PATCH /api/students/9'] = () => student();
    await open(LIST);
    await click('Vũ Minh Em');
    await click('Sửa hồ sơ');
    expect(field('phone').value).toBe('0901000005');
    expect(field('level').value).toBe('6');
    fill('goal', '');
    calls.length = 0;
    await save();
    expect(sent('PATCH /api/students/9')[0]).toMatchObject({ goal: null, declaredLevelId: 6 });
    expect(keys()).toContain('GET /api/students/9');
    expect(keys()).toContain('GET /api/students?page=1&limit=20');
  });
});
