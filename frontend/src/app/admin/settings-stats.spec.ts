import { setUpAdminTest } from '../../testing/admin-test';
import { Role } from '../core/models';

const { handlers, calls, settle, open, keys, body, text, click, field, fill, url } =
  setUpAdminTest();
let role: Role;

beforeEach(() => {
  role = 'ADMIN';
  Object.assign(handlers, {
    'GET /api/auth/me': () => ({ id: 1, fullName: 'Quản trị', role }),
    'GET /api/settings': () => [{ key: 'hold_hours', value: '48', description: 'Thời hạn' }],
    'PUT /api/settings/hold_hours': () => ({ key: 'hold_hours', value: '72', description: '' }),
    'GET /api/stats/overview': () => ({
      registrationsByStatus: { HOLD: 4, CONFIRMED: 8, CANCELLED: 0, EXPIRED: 2 },
      fullClasses: 3,
      expiredRate: 2 / 14,
      handedOffConversations: 5,
    }),
  });
});

for (const [path, api] of [
  ['/quan-tri/cau-hinh', 'GET /api/settings'],
  ['/quan-tri/thong-ke', 'GET /api/stats/overview'],
]) {
  it(`NV không vào được ${path} và không gọi API`, async () => {
    role = 'STAFF';
    await open(path);
    expect(url()).toBe('/quan-tri/khong-co-quyen');
    expect(keys()).not.toContain(api);
  });
}

describe('Cấu hình', () => {
  const PAGE = '/quan-tri/cau-hinh';
  const sent = () => calls.filter((c) => c.key.startsWith('PUT')).map((c) => c.body);
  const error = () => text('mat-error');

  it('hiện giá trị đang dùng; lưu gửi chuỗi và báo thành công', async () => {
    await open(PAGE);
    expect(field('hold-hours').value).toBe('48');
    expect(text('main')).toContain('Chỉ áp dụng cho phiếu tạo mới');
    fill('hold-hours', '72');
    await click('Lưu', 'main');
    expect(sent()).toEqual([{ value: '72' }]);
    expect(text('mat-snack-bar-container')).toContain('Đã lưu cấu hình.');
    expect(field('hold-hours').value).toBe('72');
  });

  it('chỉ nhận số nguyên từ 1 đến 168', async () => {
    await open(PAGE);
    for (const value of ['', '0', '169', '-1', '1.5']) {
      fill('hold-hours', value);
      await click('Lưu', 'main');
      expect(error(), value).toContain('phải là số nguyên từ 1 đến 168 giờ');
    }
    expect(sent()).toEqual([]);
    for (const value of ['1', '168']) {
      fill('hold-hours', value);
      await click('Lưu', 'main');
    }
    expect(sent()).toEqual([{ value: '1' }, { value: '168' }]);
  });

  it('lỗi từ Backend hiện dưới ô; lỗi mạng hiện chung; đều gửi lại được', async () => {
    await open(PAGE);
    handlers['PUT /api/settings/hold_hours'] = () => ({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Giá trị không hợp lệ',
      fields: ['value'],
    });
    await click('Lưu', 'main');
    expect(error()).toBe('Giá trị không hợp lệ');
    handlers['PUT /api/settings/hold_hours'] = () => ({ status: 0, code: '' });
    await click('Lưu', 'main');
    expect(text('.alert')).toContain('Không kết nối được máy chủ');
    expect(sent()).toHaveLength(2);
  });

  it('bấm lưu hai lần chỉ gửi một lần', async () => {
    handlers['PUT /api/settings/hold_hours'] = () => null;
    await open(PAGE);
    const form = body().querySelector('main form')!;
    form.dispatchEvent(new Event('submit'));
    form.dispatchEvent(new Event('submit'));
    await settle();
    expect(sent()).toHaveLength(1);
  });

  it('không tải được thì thử lại; thiếu hold_hours thì báo rõ', async () => {
    handlers['GET /api/settings'] = () => [];
    await open(PAGE);
    expect(text('main')).toContain('Hệ thống chưa có cấu hình thời hạn giữ chỗ.');
    handlers['GET /api/settings'] = () => [{ key: 'hold_hours', value: '24', description: null }];
    await click('Thử lại');
    expect(field('hold-hours').value).toBe('24');
  });
});

describe('Thống kê', () => {
  const PAGE = '/quan-tri/thong-ke';
  const bars = () => [...body().querySelectorAll<HTMLElement>('.bar')].map((b) => b.style.height);

  it('hiện ba chỉ số, tổng phiếu và biểu đồ; không có chữ Dữ liệu mẫu', async () => {
    await open(PAGE);
    const metrics = [...body().querySelectorAll('.metrics > div')].map((div) => [
      div.querySelector('dt')!.textContent,
      div.querySelector('dd')!.textContent,
    ]);
    expect(metrics).toEqual([
      ['Lớp đủ chỗ', '3'],
      ['Tỷ lệ phiếu hết hạn', '14,3%'],
      ['Hội thoại đã chuyển nhân viên', '5'],
    ]);
    expect(text('.chart')).toContain('Tổng cộng 14 phiếu');
    const rows = [...body().querySelectorAll('.chart li')].map((li) =>
      li.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(rows).toEqual(['4Đang giữ chỗ', '8Đã xác nhận', '0Đã hủy', '2Hết hạn']);
    expect(bars()).toEqual(['40%', '80%', '0%', '20%']);
    expect(text('main')).not.toContain('Dữ liệu mẫu');
  });

  it('chưa có phiếu thì tỷ lệ 0% và không lỗi chia cho 0', async () => {
    handlers['GET /api/stats/overview'] = () => ({
      registrationsByStatus: {},
      fullClasses: 0,
      expiredRate: 0,
      handedOffConversations: 0,
    });
    await open(PAGE);
    expect(text('.metrics')).toContain('0%');
    expect(text('.chart')).toContain('Tổng cộng 0 phiếu');
    expect(bars()).toEqual(['0%', '0%', '0%', '0%']);
  });

  it('không tải được thì thử lại', async () => {
    const original = handlers['GET /api/stats/overview'];
    handlers['GET /api/stats/overview'] = () => ({
      status: 500,
      code: 'X',
      message: 'Lỗi hệ thống',
    });
    await open(PAGE);
    expect(text('main')).toContain('Lỗi hệ thống');
    handlers['GET /api/stats/overview'] = original;
    await click('Thử lại');
    expect(text('.chart')).toContain('Tổng cộng 14 phiếu');
  });
});
