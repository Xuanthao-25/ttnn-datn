import { page, setUpAdminTest } from '../../testing/admin-test';
import { Role } from '../core/models';

const course = (over = {}) => ({
  id: 7,
  programId: 1,
  levelId: 6,
  code: 'ZH-HSK1',
  name: 'Luyện thi HSK 1',
  tuitionFee: 3500000,
  totalSessions: 36,
  sessionMinutes: 90,
  description: 'Cơ bản',
  isActive: true,
  ...over,
});
const teacher = (over = {}) => ({
  id: 3,
  fullName: 'Lý Thu Trang',
  phone: '0912000004',
  email: 'trang@trungtam.local',
  bio: null,
  isActive: true,
  languageIds: [3],
  ...over,
});

const t = setUpAdminTest();
const { handlers, calls, settle, open, keys, body, text, button, click, field, fill, url } = t;
let role: Role;
const sent = (key: string) => calls.filter((c) => c.key === key).map((c) => c.body);
const headers = () => [...body().querySelectorAll('.data-table th')].map((th) => th.textContent);
const errorOf = (id: string) =>
  field(id).closest('mat-form-field')!.querySelector('mat-error')?.textContent?.trim();

beforeEach(() => {
  role = 'ADMIN';
  Object.assign(handlers, {
    'GET /api/auth/me': () => ({ id: 1, fullName: 'Quản trị', role }),
    'GET /api/languages': () => [
      { id: 2, code: 'KO', name: 'Tiếng Hàn' },
      { id: 3, code: 'ZH', name: 'Tiếng Trung' },
    ],
    'GET /api/programs': () => [
      { id: 1, languageId: 3, name: 'Luyện thi HSK', type: 'EXAM_PREP' },
      { id: 2, languageId: 2, name: 'Giao tiếp Hàn', type: 'COMMUNICATION' },
    ],
    'GET /api/levels': () => [
      { id: 6, languageId: 3, code: 'HSK1', name: 'HSK 1', rankOrder: 1 },
      { id: 8, languageId: 2, code: 'TOPIK1', name: 'TOPIK 1', rankOrder: 1 },
    ],
    'GET /api/courses': () => page([course(), course({ id: 9, code: 'AN', isActive: false })]),
    'GET /api/courses/7': () => course(),
    'GET /api/teachers': () =>
      page([teacher(), teacher({ id: 4, fullName: 'Đã nghỉ', phone: null, isActive: false })]),
  });
});

describe('Khóa học', () => {
  const LIST = '/quan-tri/khoa-hoc';
  const save = () => click('Lưu', 'app-course-form');

  it('NV chỉ xem: không có nút Thêm, Sửa, Ẩn ở danh sách và chi tiết', async () => {
    role = 'STAFF';
    await open(LIST);
    expect(text('.data-table')).toContain('Luyện thi HSK 1');
    expect(headers()).not.toContain('Thao tác');
    expect(button('Thêm khóa học')).toBeUndefined();
    expect(button('Sửa Luyện thi HSK 1')).toBeUndefined();
    await click('ZH-HSK1');
    expect(text('app-course-dialog')).toContain('3.500.000 đ');
    expect(button('Sửa khóa học')).toBeUndefined();
    expect(button('Ẩn khóa học')).toBeUndefined();
  });

  it('QTV thấy cả khóa ẩn, tên chương trình và trình độ', async () => {
    await open(LIST);
    for (const part of ['Luyện thi HSK', 'HSK 1', '3.500.000 đ', 'Đang hiện', 'Đang ẩn']) {
      expect(text('.data-table')).toContain(part);
    }
    expect(headers()).toContain('Thao tác');
  });

  it('lọc theo ngôn ngữ, trình độ, trạng thái; đổi ngôn ngữ thì bỏ trình độ cũ', async () => {
    await open(`${LIST}?levelId=6&page=2`);
    const choose = async (index: number, value: string) => {
      const select = body().querySelectorAll<HTMLSelectElement>('.filters select')[index];
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await settle();
    };
    await choose(0, '2');
    expect(url()).toBe(`${LIST}?languageId=2`);
    expect(body().querySelectorAll('.filters select')[1].textContent).not.toContain('HSK 1');
    await choose(1, '8');
    await choose(2, 'false');
    expect(keys().at(-1)).toBe('GET /api/courses?languageId=2&levelId=8&isActive=false&limit=20');
    await click('Đặt lại');
    expect(url()).toBe(LIST);
  });

  it('thêm: kiểm tra từng ô rồi gửi đủ dữ liệu, tải lại danh sách', async () => {
    handlers['POST /api/courses'] = () => course();
    await open(LIST);
    await click('Thêm khóa học');
    fill('total-sessions', '0');
    fill('session-minutes', '1.5');
    await save();
    expect(body().querySelectorAll('app-course-form mat-error')).toHaveLength(7);
    expect(sent('POST /api/courses')).toEqual([]);

    fill('program', '1');
    fill('level', '6');
    fill('code', ' zh-moi ');
    fill('name', ' Khóa mới ');
    fill('tuition-fee', '0');
    fill('total-sessions', '10');
    fill('session-minutes', '60');
    calls.length = 0;
    await save();
    expect(sent('POST /api/courses')).toEqual([
      {
        programId: 1,
        levelId: 6,
        code: 'ZH-MOI',
        name: 'Khóa mới',
        tuitionFee: 0,
        totalSessions: 10,
        sessionMinutes: 60,
        description: null,
      },
    ]);
    expect(keys()).toContain('GET /api/courses?limit=20');
    expect(body().querySelector('app-course-form')).toBeNull();
  });

  it('khác ngôn ngữ, đang được sử dụng: hiện ở chương trình và trình độ, sửa thì hết', async () => {
    await open(LIST);
    await click('Sửa Luyện thi HSK 1');
    expect(field('code').readOnly).toBe(true);
    for (const [status, code, message] of [
      [400, 'VALIDATION_ERROR', 'Chương trình và trình độ phải cùng ngôn ngữ'],
      [409, 'IN_USE', 'Khóa học đã có lớp, không thể đổi sang ngôn ngữ khác'],
    ] as const) {
      handlers['PATCH /api/courses/7'] = () => ({
        status,
        code,
        message,
        fields: ['programId', 'levelId'],
      });
      fill('program', '2');
      await save();
      expect(errorOf('program')).toBe(message);
      expect(errorOf('level')).toBe(message);
    }
    fill('level', '8');
    await settle();
    expect(errorOf('program')).toBeUndefined();
    // Chỉ gửi trường đã sửa
    expect(sent('PATCH /api/courses/7')).toEqual([{ programId: 2 }, { programId: 2 }]);
  });

  it('trùng mã hiện ở ô mã; trùng lịch vì đổi số buổi hiện ở ô số buổi', async () => {
    handlers['POST /api/courses'] = () => ({
      status: 409,
      code: 'DUPLICATE_VALUE',
      fields: ['code'],
    });
    await open(LIST);
    await click('Thêm khóa học');
    for (const [id, value] of [
      ['program', '1'],
      ['level', '6'],
      ['code', 'ZH-HSK1'],
      ['name', 'A'],
      ['tuition-fee', '1'],
    ]) {
      fill(id, value);
    }
    await save();
    expect(errorOf('code')).toBe('Mã khóa đã tồn tại.');
    await click('Hủy');

    handlers['PATCH /api/courses/7'] = () => ({
      status: 409,
      code: 'TEACHER_SCHEDULE_CONFLICT',
      message: 'Giáo viên đã có lớp X trùng lịch',
      fields: ['totalSessions'],
    });
    await click('Sửa Luyện thi HSK 1');
    fill('total-sessions', '99');
    await save();
    expect(errorOf('total-sessions')).toBe('Giáo viên đã có lớp X trùng lịch');
  });

  it('ẩn khóa từ chi tiết: tải lại chi tiết và danh sách; lỗi thì hiện lý do', async () => {
    await open(LIST);
    await click('ZH-HSK1');
    handlers['PATCH /api/courses/7'] = () => ({ status: 500, code: 'X', message: 'Lỗi hệ thống' });
    await click('Ẩn khóa học');
    expect(text('app-course-dialog .alert')).toContain('Lỗi hệ thống');
    handlers['PATCH /api/courses/7'] = () => course({ isActive: false });
    handlers['GET /api/courses/7'] = () => course({ isActive: false });
    calls.length = 0;
    await click('Ẩn khóa học');
    expect(sent('PATCH /api/courses/7')).toEqual([{ isActive: false }]);
    expect(keys()).toContain('GET /api/courses?limit=20');
    expect(button('Hiện khóa học')).toBeDefined();
  });

  it('không tải được danh sách thì thử lại', async () => {
    const original = handlers['GET /api/courses'];
    handlers['GET /api/courses'] = () => ({ status: 500, code: 'X', message: 'Lỗi hệ thống' });
    await open(LIST);
    expect(text('main')).toContain('Lỗi hệ thống');
    handlers['GET /api/courses'] = original;
    await click('Thử lại');
    expect(text('.data-table')).toContain('ZH-HSK1');
  });
});

describe('Giáo viên', () => {
  const LIST = '/quan-tri/giao-vien';
  const save = () => click('Lưu', 'app-teacher-form');
  const check = async (label: string) => {
    const box = [...body().querySelectorAll('mat-checkbox')].find((b) =>
      b.textContent!.includes(label),
    )!;
    box.querySelector('input')!.click();
    await settle();
  };
  const errors = () =>
    [...body().querySelectorAll('app-teacher-form mat-error, app-teacher-form .error')].map((e) =>
      e.textContent!.trim(),
    );

  it('NV chỉ xem: không có nút Thêm, Sửa ở danh sách và chi tiết', async () => {
    role = 'STAFF';
    await open(LIST);
    expect(text('.data-table')).toContain('Tiếng Trung');
    expect(text('.data-table')).toContain('Ngừng hoạt động');
    expect(headers()).not.toContain('Thao tác');
    expect(button('Thêm giáo viên')).toBeUndefined();
    await click('Lý Thu Trang');
    expect(text('app-teacher-dialog')).toContain('trang@trungtam.local');
    expect(button('Sửa giáo viên')).toBeUndefined();
  });

  it('thêm: cần họ tên và ngôn ngữ; SĐT, email để trống được', async () => {
    handlers['POST /api/teachers'] = () => teacher();
    await open(LIST);
    await click('Thêm giáo viên');
    fill('phone', '123');
    await save();
    expect(errors()).toHaveLength(3);
    expect(errors()).toContain('Vui lòng chọn ít nhất một ngôn ngữ.');
    fill('full-name', ' Kim Min-ji ');
    fill('phone', '');
    await check('Tiếng Hàn');
    await check('Tiếng Trung');
    await check('Tiếng Hàn');
    calls.length = 0;
    await save();
    expect(sent('POST /api/teachers')).toEqual([
      {
        fullName: 'Kim Min-ji',
        phone: null,
        email: null,
        bio: null,
        languageIds: [3],
        isActive: true,
      },
    ]);
    expect(keys()).toContain('GET /api/teachers?page=1&limit=20');
  });

  it('đang được phân công: lỗi hiện ở ô hoạt động hoặc ô ngôn ngữ, bỏ sửa thì hết', async () => {
    await open(LIST);
    await click('Sửa Lý Thu Trang');
    handlers['PATCH /api/teachers/3'] = () => ({
      status: 409,
      code: 'IN_USE',
      message: 'Không thể ngừng hoạt động',
      fields: ['isActive'],
    });
    await check('Đang hoạt động');
    await save();
    expect(errors()).toEqual(['Không thể ngừng hoạt động']);
    expect(sent('PATCH /api/teachers/3')).toEqual([{ isActive: false }]);
    await check('Đang hoạt động');
    expect(errors()).toEqual([]);

    handlers['PATCH /api/teachers/3'] = () => ({
      status: 409,
      code: 'IN_USE',
      message: 'Ngôn ngữ đang được dùng',
      fields: ['languageIds'],
    });
    await check('Tiếng Hàn');
    await check('Tiếng Trung');
    await save();
    expect(errors()).toEqual(['Ngôn ngữ đang được dùng']);
  });

  it('sửa từ chi tiết: chi tiết hiện dữ liệu vừa lưu, danh sách tải lại', async () => {
    handlers['PATCH /api/teachers/3'] = () => teacher({ bio: 'Mười năm kinh nghiệm' });
    await open(LIST);
    await click('Lý Thu Trang');
    await click('Sửa giáo viên');
    fill('bio', 'Mười năm kinh nghiệm');
    calls.length = 0;
    await save();
    expect(text('app-teacher-dialog')).toContain('Mười năm kinh nghiệm');
    expect(keys()).toContain('GET /api/teachers?page=1&limit=20');
  });
});
