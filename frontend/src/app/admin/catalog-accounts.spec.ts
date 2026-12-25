import { page, setUpAdminTest } from '../../testing/admin-test';
import { Role } from '../core/models';

const account = (over = {}) => ({
  id: 1,
  email: 'admin@trungtam.local',
  fullName: 'Quản trị',
  role: 'ADMIN',
  isActive: true,
  createdAt: '2026-12-24T18:30:00.000Z',
  ...over,
});

const { handlers, calls, settle, open, keys, body, text, click, field, fill, url } =
  setUpAdminTest();
let role: Role;
const sent = (key: string) => calls.filter((c) => c.key === key).map((c) => c.body);
const errorOf = (id: string) =>
  field(id).closest('mat-form-field')!.querySelector('mat-error')?.textContent?.trim();

beforeEach(() => {
  role = 'ADMIN';
  Object.assign(handlers, {
    'GET /api/auth/me': () => account({ role }),
    'GET /api/registrations': () => page([]),
    'GET /api/classes': () => page([]),
    'GET /api/languages': () => [
      { id: 2, code: 'KO', name: 'Tiếng Hàn' },
      { id: 3, code: 'ZH', name: 'Tiếng Trung' },
    ],
    'GET /api/programs': () => [{ id: 1, languageId: 3, name: 'Luyện thi HSK', type: 'EXAM_PREP' }],
    'GET /api/levels': () => [{ id: 6, languageId: 3, code: 'HSK1', name: 'HSK 1', rankOrder: 1 }],
    'GET /api/accounts': () =>
      page([
        account(),
        account({ id: 2, email: 'staff@trungtam.local', fullName: 'Tư vấn', role: 'STAFF' }),
        account({ id: 5, email: 'khoa@trungtam.local', role: 'STAFF', isActive: false }),
      ]),
  });
});

for (const [path, api] of [
  ['/quan-tri/danh-muc', 'GET /api/languages'],
  ['/quan-tri/tai-khoan', 'GET /api/accounts?page=1&limit=20'],
]) {
  it(`NV không vào được ${path} và không gọi API`, async () => {
    role = 'STAFF';
    await open(path);
    expect(url()).toBe('/quan-tri/khong-co-quyen');
    expect(keys()).not.toContain(api);
  });
}

describe('Danh mục', () => {
  const PAGE = '/quan-tri/danh-muc';
  const save = () => click('Lưu', 'app-catalog-form');
  const row = () => text('.data-table tbody tr');

  it('ba tab hiện đúng cột và dữ liệu', async () => {
    await open(PAGE);
    expect(row()).toContain('KO');
    await click('Chương trình', 'nav');
    for (const part of ['Luyện thi HSK', 'Tiếng Trung', 'Luyện thi']) expect(row()).toContain(part);
    await click('Trình độ', 'nav');
    expect([...body().querySelectorAll('.data-table th')].map((th) => th.textContent)).toEqual([
      'Mã',
      'Tên',
      'Ngôn ngữ',
      'Thứ tự',
      'Thao tác',
    ]);
    expect(row()).toContain('HSK1');
  });

  it('thêm từng loại chỉ gửi trường của loại đó', async () => {
    for (const kind of ['languages', 'programs', 'levels']) {
      handlers[`POST /api/${kind}`] = () => ({ id: 99, name: 'x' });
    }
    await open(PAGE);
    await click('Thêm ngôn ngữ');
    expect(field('language')).toBeNull();
    fill('code', ' ja ');
    fill('name', 'Tiếng Nhật');
    await save();
    expect(sent('POST /api/languages')).toEqual([{ code: 'JA', name: 'Tiếng Nhật' }]);

    await click('Chương trình', 'nav');
    await click('Thêm chương trình');
    expect(field('code')).toBeNull();
    fill('language', '2');
    fill('name', 'Hàn thiếu nhi');
    fill('type', 'KIDS');
    await save();
    expect(sent('POST /api/programs')).toEqual([
      { languageId: 2, name: 'Hàn thiếu nhi', type: 'KIDS' },
    ]);

    await click('Trình độ', 'nav');
    await click('Thêm trình độ');
    await save();
    expect(body().querySelectorAll('app-catalog-form mat-error')).toHaveLength(4);
    fill('language', '3');
    fill('code', 'hsk2');
    fill('name', 'HSK 2');
    fill('rank-order', '2');
    calls.length = 0;
    await save();
    expect(sent('POST /api/levels')).toEqual([
      { languageId: 3, code: 'HSK2', name: 'HSK 2', rankOrder: 2 },
    ]);
    expect(keys()).toContain('GET /api/levels'); // tải lại danh mục
  });

  it('đang được khóa học dùng: lỗi hiện ở ô ngôn ngữ', async () => {
    handlers['PATCH /api/programs/1'] = () => ({
      status: 409,
      code: 'IN_USE',
      message: 'Chương trình đang được khóa học sử dụng, không thể đổi ngôn ngữ',
      fields: ['languageId'],
    });
    await open(PAGE);
    await click('Chương trình', 'nav');
    await click('Sửa Luyện thi HSK');
    fill('language', '2');
    await save();
    expect(errorOf('language')).toContain('đang được khóa học sử dụng');
    expect(sent('PATCH /api/programs/1')).toEqual([{ languageId: 2 }]);
  });

  // Tên trường Backend suy ra từ ràng buộc UNIQUE của CSDL
  for (const [tab, api, item, reported, id, message] of [
    ['Ngôn ngữ', 'languages/2', 'Sửa Tiếng Hàn', 'code', 'code', 'Mã đã tồn tại.'],
    ['Chương trình', 'programs/1', 'Sửa Luyện thi HSK', 'languageIdName', 'name', 'cùng tên'],
    ['Trình độ', 'levels/6', 'Sửa HSK 1', 'languageIdCode', 'code', 'cùng mã'],
    ['Trình độ', 'levels/6', 'Sửa HSK 1', 'languageIdRankOrder', 'rank-order', 'cùng thứ tự'],
  ]) {
    it(`trùng ${reported} của ${tab} hiện đúng ô`, async () => {
      handlers[`PATCH /api/${api}`] = () => ({
        status: 409,
        code: 'DUPLICATE_VALUE',
        message: 'Giá trị đã tồn tại',
        fields: [reported],
      });
      await open(PAGE);
      await click(tab, 'nav');
      await click(item);
      await save();
      expect(errorOf(id)).toContain(message);
      expect(body().querySelectorAll('app-catalog-form mat-error')).toHaveLength(1);
    });
  }
});

describe('Tài khoản', () => {
  const PAGE = '/quan-tri/tai-khoan';
  const save = () => click('Lưu', 'app-account-form');

  it('hiện vai trò, trạng thái, ngày tạo theo giờ Việt Nam', async () => {
    await open(PAGE);
    for (const part of ['Quản trị viên', 'Nhân viên', 'Hoạt động', 'Đã khóa', '25/12/2026']) {
      expect(text('.data-table')).toContain(part);
    }
  });

  it('thêm: kiểm tra dữ liệu, trùng email hiện ở ô email', async () => {
    await open(PAGE);
    await click('Thêm tài khoản');
    fill('email', 'sai');
    fill('password', '1234567');
    await save();
    expect(body().querySelectorAll('app-account-form mat-error')).toHaveLength(3);

    handlers['POST /api/accounts'] = () => ({
      status: 409,
      code: 'DUPLICATE_VALUE',
      fields: ['email'],
    });
    fill('full-name', 'Người mới');
    fill('email', ' Moi@TrungTam.local ');
    fill('password', 'Matkhau@1');
    await save();
    expect(errorOf('email')).toBe('Email đã có tài khoản khác sử dụng.');
    expect(sent('POST /api/accounts')).toEqual([
      {
        fullName: 'Người mới',
        email: 'moi@trungtam.local',
        password: 'Matkhau@1',
        role: 'STAFF',
      },
    ]);
  });

  it('sửa họ tên và vai trò; không có ô mật khẩu, email chỉ đọc', async () => {
    handlers['PATCH /api/accounts/2'] = () => account({ id: 2, role: 'ADMIN' });
    await open(PAGE);
    await click('Sửa staff@trungtam.local');
    expect(field('email').readOnly).toBe(true);
    expect(field('password')).toBeNull();
    fill('role', 'ADMIN');
    calls.length = 0;
    await save();
    expect(sent('PATCH /api/accounts/2')).toEqual([{ role: 'ADMIN' }]);
    expect(keys()).toContain('GET /api/accounts?page=1&limit=20');
    expect(url()).toBe(PAGE);
  });

  it('hạ quyền QTV cuối cùng: lỗi hiện ở ô vai trò', async () => {
    handlers['PATCH /api/accounts/1'] = () => ({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Không thể hạ quyền hoặc khóa quản trị viên đang hoạt động cuối cùng',
      fields: ['role'],
    });
    await open(PAGE);
    await click('Sửa admin@trungtam.local');
    fill('role', 'STAFF');
    await save();
    expect(errorOf('role')).toContain('quản trị viên đang hoạt động cuối cùng');
  });

  it('tự khóa chính mình: lý do hiện trong hộp thoại', async () => {
    handlers['PATCH /api/accounts/1'] = () => ({
      status: 403,
      code: 'FORBIDDEN',
      message: 'Không thể tự khóa tài khoản của chính mình',
      fields: ['isActive'],
    });
    await open(PAGE);
    await click('Khóa admin@trungtam.local');
    await click('Khóa', 'app-account-status-dialog');
    expect(text('app-account-status-dialog .alert')).toContain('Không thể tự khóa');
  });

  it('khóa và mở khóa phải xác nhận; bấm hai lần chỉ gửi một lần', async () => {
    handlers['PATCH /api/accounts/5'] = () => account({ id: 5 });
    await open(PAGE);
    await click('Mở khóa khoa@trungtam.local');
    expect(sent('PATCH /api/accounts/5')).toEqual([]);
    const form = body().querySelector('app-account-status-dialog form')!;
    form.dispatchEvent(new Event('submit'));
    form.dispatchEvent(new Event('submit'));
    await settle();
    expect(sent('PATCH /api/accounts/5')).toEqual([{ isActive: true }]);
    expect(body().querySelector('app-account-status-dialog')).toBeNull();
  });

  it('sửa chính mình: tên trên đầu trang đổi theo; tự hạ quyền thì rời trang', async () => {
    handlers['PATCH /api/accounts/1'] = () => account({ fullName: 'Tên Mới' });
    await open(PAGE);
    await click('Sửa admin@trungtam.local');
    fill('full-name', 'Tên Mới');
    await save();
    expect(text('app-admin-layout')).toContain('Tên Mới');
    expect(url()).toBe(PAGE);

    handlers['PATCH /api/accounts/1'] = () => account({ role: 'STAFF' });
    await click('Sửa admin@trungtam.local');
    fill('role', 'STAFF');
    await save();
    await vi.waitFor(async () => {
      await settle(); // chờ tải mã của trang mới
      expect(url()).toBe('/quan-tri/phieu-giu-cho');
    });
    expect(text('mat-sidenav')).not.toContain('Tài khoản');
  });
});
