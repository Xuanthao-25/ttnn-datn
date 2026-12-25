import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Pagination } from './pagination';
import { StatusBadge, classBadge } from './status-badge';
import { WeeklySchedule } from './weekly-schedule';

async function render<T>(type: Type<T>, inputs: Record<string, unknown>) {
  const fixture = TestBed.createComponent(type);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}
const texts = (el: HTMLElement, selector: string) =>
  [...el.querySelectorAll(selector)].map((e) => e.textContent?.replace(/\s+/g, ' ').trim());

describe('Nhãn trạng thái', () => {
  it('hiện chữ tiếng Việt và đúng nhóm màu', async () => {
    const { el } = await render(StatusBadge, { status: 'HOLD' });
    expect(el.textContent).toBe('Đang giữ chỗ');
    expect(el.classList).toContain('pending');
  });

  it('"Đủ chỗ" chỉ áp dụng cho lớp đang mở', () => {
    expect(classBadge('OPEN', true)).toBe('FULL');
    expect(classBadge('OPEN', false)).toBe('OPEN');
    expect(classBadge('CLOSED', true)).toBe('CLOSED');
  });
});

describe('Lịch tuần', () => {
  const at = (weekday: number, startTime = '18:00', endTime = '19:30') => ({
    weekday,
    startTime,
    endTime,
  });

  it('tô ngày có học và hiện giờ một lần khi các buổi cùng giờ', async () => {
    const { el } = await render(WeeklySchedule, { schedules: [at(2), at(4), at(8)] });
    expect(texts(el, 'li.active [aria-hidden]')).toEqual(['T2', 'T4', 'CN']);
    expect(texts(el, 'li')).toHaveLength(7);
    expect(texts(el, '.hours')).toEqual([expect.stringContaining('18:00–19:30')]);
  });

  it('khác giờ thì ghi rõ thứ', async () => {
    const { el } = await render(WeeklySchedule, {
      schedules: [at(8, '09:00', '11:00'), at(4), at(2)],
    });
    const lines = texts(el, '.hours');
    expect(lines[0]).toContain('T2, T4: 18:00–19:30');
    expect(lines[1]).toContain('CN: 09:00–11:00');
  });
});

describe('Phân trang', () => {
  const pages = (el: HTMLElement) => texts(el, 'nav > :not(:first-child):not(:last-child)');

  it('rút gọn trang, hiện đúng khoảng và phát số trang khi bấm', async () => {
    const { fixture, el } = await render(Pagination, { meta: { page: 5, limit: 20, total: 195 } });
    const emitted: number[] = [];
    fixture.componentInstance.pageChange.subscribe((p) => emitted.push(p));
    expect(pages(el)).toEqual(['1', '…', '4', '5', '6', '…', '10']);
    expect(texts(el, 'p')[0]).toBe('Hiển thị 81–100 trong 195 kết quả');
    el.querySelectorAll('button').forEach((b) => b.click());
    expect(emitted).toEqual([4, 1, 4, 6, 10, 6]); // bấm trang hiện tại thì không phát
  });

  it('không có dữ liệu thì hiện 0 và khóa hai nút', async () => {
    const { el } = await render(Pagination, { meta: { page: 1, limit: 20, total: 0 } });
    expect(texts(el, 'p')[0]).toBe('Hiển thị 0–0 trong 0 kết quả');
    expect(el.querySelectorAll('button:disabled')).toHaveLength(2);
  });
});
