import { TestRequest } from '@angular/common/http/testing';
import { page, setUpAdminTest } from '../../testing/admin-test';
import { Role } from '../core/models';

const LIST = '/quan-tri/lop-hoc';
const item = (over = {}) => ({
  id: 2,
  courseId: 7,
  teacherId: 3,
  code: 'HSK2-T246-18',
  mode: 'OFFLINE',
  campus: 'Cơ sở 1',
  startDate: '2027-01-06',
  maxStudents: 20,
  status: 'UPCOMING',
  isFull: false,
  occupiedSeats: 5,
  availableSeats: 15,
  schedules: [
    { weekday: 2, startTime: '18:00', endTime: '19:30' },
    { weekday: 4, startTime: '18:00', endTime: '19:30' },
  ],
  ...over,
});
const registration = {
  id: 5,
  code: 'GC-261218-J9K0',
  studentId: 9,
  classId: 2,
  classCode: 'HSK2-T246-18',
  source: 'STAFF',
  status: 'HOLD',
  contactFullName: 'Vũ Minh Em',
  holdAt: '2026-12-29T18:30:00.000Z',
  expiresAt: '2026-12-31T18:30:00.000Z',
};

describe('Lớp học', () => {
  const t = setUpAdminTest();
  const { handlers, calls, settle, open, keys, body, text, button, click, field, fill, url } = t;
  let role: Role;
  let current: ReturnType<typeof item>;
  const list = () => text('main');
  const detail = () => text('app-class-dialog');
  const form = () => text('app-class-form');
  const sent = (key: string) => calls.filter((c) => c.key === key).map((c) => c.body);

  beforeEach(() => {
    role = 'STAFF';
    current = item();
    Object.assign(handlers, {
      'GET /api/auth/me': () => ({ id: 1, fullName: 'Nguyễn Minh Tâm', role }),
      'GET /api/courses': () =>
        page([
          { id: 7, name: 'Luyện thi HSK 2', isActive: true },
          { id: 8, name: 'Khóa đã ẩn', isActive: false },
        ]),
      'GET /api/teachers': () =>
        page([
          { id: 3, fullName: 'Lý Thu Trang', isActive: true, languageIds: [3] },
          { id: 4, fullName: 'Đã nghỉ', isActive: false, languageIds: [3] },
          { id: 5, fullName: 'Kim Min-ji', isActive: true, languageIds: [2] },
        ]),
      'GET /api/languages': () => [
        { id: 2, name: 'Tiếng Hàn' },
        { id: 3, name: 'Tiếng Trung' },
      ],
      'GET /api/classes': () =>
        page([
          current,
          item({
            id: 3,
            code: 'LOP-3',
            teacherId: null,
            status: 'OPEN',
            isFull: true,
            schedules: [
              { weekday: 8, startTime: '08:00', endTime: '09:30' },
              { weekday: 7, startTime: '18:00', endTime: '19:30' },
            ],
          }),
        ]),
      'GET /api/classes/2': () => current,
      'GET /api/classes/2/registrations': () => page([registration], 1, 5),
    });
  });

  for (const r of ['STAFF', 'ADMIN'] as const) {
    it(`${r} xem được danh sách: tên khóa, giáo viên, lịch, số chỗ, nhãn Đủ chỗ`, async () => {
      role = r;
      await open(LIST);
      const rows = [...body().querySelectorAll('.data-table tbody tr')].map((tr) =>
        tr.textContent!.replace(/\s+/g, ' '),
      );
      for (const part of ['Luyện thi HSK 2', 'Lý Thu Trang', 'T2, T4: 18:00–19:30', '5/20']) {
        expect(rows[0]).toContain(part);
      }
      expect(rows[0]).toContain('06/01/2027');
      expect(rows[0]).toContain('Sắp mở');
      expect(rows[1]).toContain('Chưa phân công');
      expect(rows[1]).toContain('Đủ chỗ');
      expect(rows[1]).toContain('T7: 18:00–19:30');
      expect(rows[1]).toContain('CN: 08:00–09:30');
      expect(button('Thêm lớp')).toBeDefined();
    });
  }

  it('lọc theo khóa học và trạng thái, về trang 1', async () => {
    await open(`${LIST}?page=2`);
    const selects = () => [...body().querySelectorAll<HTMLSelectElement>('.filters select')];
    for (const [index, value] of [
      [0, '7'],
      [1, 'OPEN'],
    ] as const) {
      selects()[index].value = value;
      selects()[index].dispatchEvent(new Event('change'));
      await settle();
    }
    expect(url()).toBe(`${LIST}?courseId=7&status=OPEN`);
    expect(keys().at(-1)).toBe('GET /api/classes?courseId=7&status=OPEN&limit=20');
  });

  it('lỗi tải danh sách hoặc tên khóa thì thử lại được', async () => {
    const original = handlers['GET /api/teachers'];
    handlers['GET /api/teachers'] = () => ({ status: 500, code: 'X', message: 'Lỗi hệ thống' });
    await open(LIST);
    expect(list()).toContain('Lỗi hệ thống');
    handlers['GET /api/teachers'] = original;
    await click('Thử lại');
    expect(list()).toContain('Lý Thu Trang');
  });

  describe('Chi tiết và trạng thái', () => {
    const buttons = () =>
      ['Mở lớp', 'Đóng lớp', 'Mở lại'].filter((b) => button(b, 'app-class-dialog'));

    it('hiện thông tin, phiếu của lớp có lọc trạng thái và phân trang', async () => {
      handlers['GET /api/classes/2/registrations'] = () => page([registration], 12, 5);
      await open(LIST);
      await click('HSK2-T246-18');
      expect(detail()).toContain('Lớp HSK2-T246-18');
      expect(detail()).toContain('Tại trung tâm');
      expect(detail()).toContain('Vũ Minh Em');
      await click('Trang 2', 'app-class-dialog');
      expect(keys().at(-1)).toBe('GET /api/classes/2/registrations?page=2&limit=5');
      const select = body().querySelector<HTMLSelectElement>('app-class-dialog select')!;
      select.value = 'HOLD';
      select.dispatchEvent(new Event('change'));
      await settle();
      expect(keys().at(-1)).toBe('GET /api/classes/2/registrations?status=HOLD&page=1&limit=5');
    });

    it('chỉ hiện các bước chuyển trạng thái được phép', async () => {
      await open(LIST);
      for (const [status, expected] of [
        ['UPCOMING', ['Mở lớp', 'Đóng lớp']],
        ['OPEN', ['Đóng lớp']],
        ['CLOSED', ['Mở lại']],
      ] as const) {
        current = item({ status });
        await click('HSK2-T246-18');
        expect(buttons(), status).toEqual(expected);
        await click('Đóng hộp thoại');
      }
    });

    it('mở lớp xong thì tải lại chi tiết và danh sách', async () => {
      handlers['PATCH /api/classes/2/status'] = () => (current = item({ status: 'OPEN' }));
      await open(LIST);
      await click('HSK2-T246-18');
      calls.length = 0;
      await click('Mở lớp', 'app-class-dialog');
      expect(sent('PATCH /api/classes/2/status')).toEqual([{ status: 'OPEN' }]);
      expect(keys()).toContain('GET /api/classes/2');
      expect(keys()).toContain('GET /api/classes?limit=20');
      expect(buttons()).toEqual(['Đóng lớp']);
    });

    it('không mở được lớp: hiện lý do; lớp vừa bị người khác đổi thì tải lại', async () => {
      handlers['PATCH /api/classes/2/status'] = () => ({
        status: 409,
        code: 'INVALID_STATUS_TRANSITION',
        message: 'Lớp đang mở phải có giáo viên',
        fields: ['teacherId'],
      });
      await open(LIST);
      await click('HSK2-T246-18');
      await click('Mở lớp', 'app-class-dialog');
      expect(text('app-class-dialog .alert')).toContain('Lớp đang mở phải có giáo viên');

      handlers['PATCH /api/classes/2/status'] = () => {
        current = item({ status: 'CLOSED' });
        return { status: 409, code: 'INVALID_STATUS_TRANSITION', message: 'từ CLOSED sang OPEN' };
      };
      await click('Mở lớp', 'app-class-dialog');
      expect(text('app-class-dialog .alert')).toContain('Trạng thái lớp vừa được thay đổi');
      expect(buttons()).toEqual(['Mở lại']);
    });

    it('xử lý phiếu ngay từ chi tiết lớp thì số chỗ và danh sách được tải lại', async () => {
      handlers['GET /api/registrations/5'] = () => registration;
      handlers['GET /api/students/9'] = () => ({ id: 9, phone: '0901000005' });
      handlers['POST /api/registrations/5/cancel'] = () => registration;
      await open(LIST);
      await click('HSK2-T246-18');
      await click('GC-261218-J9K0', 'app-class-dialog');
      await click('Hủy phiếu', 'app-registration-dialog');
      fill('note', 'Đổi lịch');
      calls.length = 0;
      await click('Hủy phiếu', 'app-registration-dialog form');
      expect(keys()).toEqual(
        expect.arrayContaining([
          'GET /api/classes/2',
          'GET /api/classes/2/registrations?page=1&limit=5',
          'GET /api/classes?limit=20',
        ]),
      );
    });
  });

  describe('Thêm và sửa lớp', () => {
    const openNew = async () => {
      await open(LIST);
      await click('Thêm lớp');
    };
    const openEdit = async () => {
      await open(LIST);
      await click('HSK2-T246-18');
      await click('Sửa lớp');
    };
    const fillNew = () => {
      fill('course', '7');
      fill('code', ' hsk2-moi ');
      fill('campus', 'Cơ sở 1');
      fill('start-date', '2027-02-01');
      fill('start-0', '18:00');
      fill('end-0', '19:30');
    };
    const save = () => click('Lưu', 'app-class-form');
    const errors = () =>
      [...body().querySelectorAll('app-class-form mat-error, app-class-form .error')].map((e) =>
        e.textContent!.trim(),
      );

    it('thiếu dữ liệu thì báo từng ô, không gọi API', async () => {
      await openNew();
      fill('max-students', '0');
      await save();
      expect(errors()).toEqual([
        'Vui lòng chọn khóa học.',
        'Vui lòng nhập mã lớp.',
        'Lớp học tại trung tâm phải có cơ sở.',
        'Vui lòng chọn ngày khai giảng.',
        'Sĩ số phải là số nguyên từ 1 trở lên.',
        'Nhập đủ giờ, giờ kết thúc phải sau giờ bắt đầu.',
      ]);
      expect(sent('POST /api/classes')).toEqual([]);
    });

    it('chỉ cho chọn khóa đang hiện và giáo viên đang hoạt động, kèm ngôn ngữ', async () => {
      await openNew();
      expect(text('#course')).not.toContain('Khóa đã ẩn');
      expect(text('#teacher')).toContain('Chưa phân công');
      expect(text('#teacher')).toContain('Kim Min-ji · Tiếng Hàn');
      expect(text('#teacher')).not.toContain('Đã nghỉ');
    });

    it('thêm lớp nhiều buổi, để trống giáo viên; xong thì tải lại danh sách', async () => {
      handlers['POST /api/classes'] = () => item();
      await openNew();
      fillNew();
      await click('Thêm buổi');
      expect(field('weekday-1').value).toBe('3');
      expect(field('start-1').value).toBe('18:00'); // lấy theo buổi trước
      await click('Thêm buổi');
      await click('Bỏ buổi 2');
      calls.length = 0;
      await save();
      expect(sent('POST /api/classes')).toEqual([
        {
          courseId: 7,
          teacherId: null,
          code: 'HSK2-MOI',
          mode: 'OFFLINE',
          campus: 'Cơ sở 1',
          startDate: '2027-02-01',
          maxStudents: 20,
          schedules: [
            { weekday: 2, startTime: '18:00', endTime: '19:30' },
            { weekday: 4, startTime: '18:00', endTime: '19:30' },
          ],
        },
      ]);
      expect(keys()).toContain('GET /api/classes?limit=20');
      expect(body().querySelector('app-class-form')).toBeNull();
    });

    it('học trực tuyến thì không cần cơ sở', async () => {
      handlers['POST /api/classes'] = () => item();
      await openNew();
      fillNew();
      fill('campus', '');
      fill('mode', 'ONLINE');
      await settle();
      expect(field('campus')).toBeNull();
      await save();
      expect(sent('POST /api/classes')[0]).toMatchObject({ mode: 'ONLINE', campus: null });
    });

    it('các buổi chồng giờ hoặc không có buổi nào thì không lưu', async () => {
      await openNew();
      fillNew();
      await click('Thêm buổi');
      fill('weekday-1', '2');
      fill('start-1', '19:00');
      fill('end-1', '20:00');
      await save();
      expect(errors()).toContain('Các buổi trong cùng một lớp không được chồng giờ nhau.');
      fill('start-1', '19:30'); // tan 19:30 và học tiếp 19:30 là hợp lệ
      await settle();
      expect(errors()).toEqual([]);
      await click('Bỏ buổi 1');
      await click('Bỏ buổi 1');
      await save();
      expect(errors()).toEqual(['Lớp phải có ít nhất một buổi học.']);
      expect(sent('POST /api/classes')).toEqual([]);
    });

    it('trùng lịch: hiện ở giáo viên và lịch học; sửa ô khác thì hết lỗi và gửi lại được', async () => {
      handlers['PATCH /api/classes/2'] = () => ({
        status: 409,
        code: 'TEACHER_SCHEDULE_CONFLICT',
        message: 'Giáo viên đã có lớp HSK1 trùng lịch',
        fields: ['teacherId', 'schedules'],
      });
      await openEdit();
      await save();
      expect(errors()).toEqual([
        'Giáo viên đã có lớp HSK1 trùng lịch',
        'Giáo viên đã có lớp HSK1 trùng lịch',
      ]);
      await save(); // không sửa gì vẫn gửi lại được, vì lớp kia có thể vừa đóng
      expect(sent('PATCH /api/classes/2')).toHaveLength(2);

      handlers['PATCH /api/classes/2'] = () => item();
      fill('start-date', '2028-01-01');
      await settle();
      expect(errors()).toEqual([]);
      await save();
      expect(body().querySelector('app-class-form')).toBeNull();
    });

    for (const [code, status, name, id] of [
      ['TEACHER_LANGUAGE_MISMATCH', 422, 'teacherId', 'teacher'],
      ['MAX_STUDENTS_TOO_LOW', 409, 'maxStudents', 'max-students'],
    ] as const) {
      it(`${code} hiện ngay dưới ô liên quan`, async () => {
        handlers['PATCH /api/classes/2'] = () => ({
          status,
          code,
          message: `Lý do ${code}`,
          fields: [name],
        });
        await openEdit();
        await save();
        const error = field(id).closest('mat-form-field')!.querySelector('mat-error');
        expect(error!.textContent).toContain(`Lý do ${code}`);
      });
    }

    it('trùng mã lớp hiện dưới ô mã; lỗi không thuộc ô nào hiện chung', async () => {
      handlers['POST /api/classes'] = () => ({
        status: 409,
        code: 'DUPLICATE_VALUE',
        fields: ['code'],
      });
      await openNew();
      fillNew();
      await save();
      expect(errors()).toEqual(['Mã lớp đã tồn tại.']);
      handlers['POST /api/classes'] = () => ({ status: 0, code: '' });
      await save();
      expect(form()).toContain('Không kết nối được máy chủ');
    });

    it('sửa lớp: điền sẵn, không đổi mã, giữ giáo viên cũ dù đã nghỉ; bấm hai lần gửi một lần', async () => {
      current = item({ teacherId: 4, occupiedSeats: 5 });
      handlers['PATCH /api/classes/2'] = () => null;
      await openEdit();
      expect(field('code').readOnly).toBe(true);
      expect(field('teacher').value).toBe('4');
      expect(text('#teacher')).toContain('Đã nghỉ (ngừng hoạt động)');
      expect(form()).toContain('Đang có 5 chỗ đã chiếm');
      const el = body().querySelector('app-class-form form')!;
      el.dispatchEvent(new Event('submit'));
      el.dispatchEvent(new Event('submit'));
      await settle();
      const bodies = sent('PATCH /api/classes/2');
      expect(bodies).toHaveLength(1);
      expect(bodies[0]).not.toHaveProperty('code');
      expect(bodies[0]).toMatchObject({ teacherId: 4, schedules: current.schedules });
    });
  });

  it('chọn lớp lấy đủ khóa và giáo viên khi có hơn 100 dòng', async () => {
    handlers['GET /api/teachers'] = (req: TestRequest) =>
      page(
        [
          {
            id: req.request.params.get('page') === '1' ? 3 : 200,
            fullName: 'GV',
            isActive: true,
            languageIds: [],
          },
        ],
        101,
        100,
      );
    await open(LIST);
    await click('Thêm lớp');
    expect(field('teacher').querySelectorAll('option')).toHaveLength(3);
  });
});
