import { useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from 'react'

const paths: Record<string, string> = {
  logo: 'M4 5h9a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3H9l-4 3v-3h-1a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm14 4h1a3 3 0 0 1 3 3v5a2 2 0 0 1-2 2v2l-4-2h-3M6 10h6m-3-2v4',
  ticket: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6V7Zm12-2v2m0 4v2m0 4v2',
  class: 'm2 9 10-5 10 5-10 5L2 9Zm4 2v6c3 3 9 3 12 0v-6m4-2v6',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-8a4 4 0 0 1 0 8',
  book: 'M4 19V5a2 2 0 0 1 2-2h14v18H6a2 2 0 1 1 0-4h14M8 7h8m-8 4h6',
  teacher: 'M8 21H2v-2a4 4 0 0 1 4-4h2m0-3a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-6h7v12h-7m3 0v3m-3 0h6',
  grid: 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  shield: 'M12 22S4 18 4 12V5l8-3 8 3v7c0 6-8 10-8 10Zm-3-10 2 2 4-4',
  settings: 'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2m0 5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-4 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  stats: 'M3 3v18h18M8 16v-4m5 4V8m5 8V5',
  menu: 'M4 6h16M4 12h16M4 18h16', down: 'm6 9 6 6 6-6', right: 'm9 6 6 6-6 6', left: 'm15 6-6 6 6 6',
  plus: 'M12 5v14M5 12h14', close: 'm6 6 12 12M18 6 6 18', check: 'm5 12 4 4L19 6', clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  checkCircle: 'm8 12 3 3 5-6m5 3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', cancel: 'M9 9l6 6m0-6-6 6m12-3a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  alert: 'M12 8v4m0 4h.01m9-4a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', filter: 'M4 7h16M7 12h10m-7 5h4',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  reset: 'M3 11a9 9 0 1 1 2 7M3 5v6h6', swap: 'M4 8h15l-4-4m5 12H5l4 4', key: 'M14 8a5 5 0 1 1-5 5H3v4h4v-2h3', logout: 'M10 21H4V3h6m4 5 4 4-4 4m-6-4h10',
  search: 'm16 16 5 5m-3-10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z', edit: 'm4 16-1 5 5-1L21 7l-4-4L4 16Zm10-10 4 4', copy: 'M8 8h12v13H8zM16 4H4v13',
  home: 'm3 11 9-8 9 8m-2-2v12h-5v-6h-4v6H5V9', arrow: 'M4 12h15m-6-6 6 6-6 6',
}
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={paths[name] || paths.grid} /></svg>
}
export function Button({ children, icon, tone = 'outline', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon?: string; tone?: string }) {
  const tones: Record<string, string> = { outline: 'border-line bg-white text-ink hover:bg-slate-50', primary: 'border-primary bg-primary text-white hover:bg-[#004b9a]', ghost: 'border-transparent text-primary hover:bg-blue-50', danger: 'border-[#a52230] bg-[#a52230] text-white hover:bg-[#841623]' }
  return <button type="button" {...props} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-3.5 font-medium disabled:cursor-not-allowed disabled:opacity-50 ${tones[tone]} ${className}`}>{icon && <Icon name={icon} size={18} />}{children}</button>
}
export function IconButton({ label, icon, onClick, color = 'text-primary' }: { label: string; icon: string; onClick: () => void; color?: string }) {
  return <button type="button" title={label} aria-label={label} onClick={onClick} className={`inline-flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-slate-100 ${color}`}><Icon name={icon} size={18} /></button>
}
export const colors: Record<string, string> = {
  'Đang giữ chỗ': 'bg-[#FFF0DD] text-[#854600]', 'Đã xác nhận': 'bg-[#E5F5EB] text-[#14633D]', 'Đã hủy': 'bg-[#EBEFF4] text-[#475569]', 'Hết hạn': 'bg-[#FDEBEC] text-[#A22230]',
  'Sắp mở': 'bg-[#E6F0FE] text-[#0054A7]', 'Đang mở': 'bg-[#E5F5EB] text-[#14633D]', 'Đủ chỗ': 'bg-[#FDEBEC] text-[#A22230]', 'Đã đóng': 'bg-[#EBEFF4] text-[#475569]',
  'Đang hiện': 'bg-[#E5F5EB] text-[#14633D]', 'Đang hoạt động': 'bg-[#E5F5EB] text-[#14633D]', 'Hoạt động': 'bg-[#E5F5EB] text-[#14633D]', 'Đã khóa': 'bg-[#FDEBEC] text-[#A22230]',
}
export function Badge({ value }: { value: string }) {
  return <span className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${colors[value] || 'bg-[#EBEFF4] text-[#475569]'}`}><span className="size-1.5 rounded-full bg-current" />{value}</span>
}
export const control = 'min-h-11 w-full rounded-lg border border-line bg-white px-3 py-2 text-ink placeholder:text-muted focus:border-primary'
export function Field({ label, children, error }: { label: string; children: ReactNode; error?: string }) {
  return <label className="grid min-w-0 content-start gap-1.5 font-medium text-ink">{label}{children}{error && <span role="alert" className="text-[#a52230]">{error}</span>}</label>
}
export function Select({ value, onChange, options, placeholder, required }: { value: string; onChange: (v: string) => void; options: (string | [string, string])[]; placeholder?: string; required?: boolean }) {
  return <select className={`${control} pr-2`} value={value} onChange={e => onChange(e.target.value)} required={required}>{placeholder && <option value="">{placeholder}</option>}{options.map(o => typeof o === 'string' ? <option key={o}>{o}</option> : <option key={o[0]} value={o[0]}>{o[1]}</option>)}</select>
}
export function Alert({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div role={error ? 'alert' : 'status'} className={`flex items-start gap-3 rounded-lg border p-3 ${error ? 'border-red-200 bg-red-50 text-[#a52230]' : 'border-blue-200 bg-blue-50 text-[#124a82]'}`}><Icon name={error ? 'alert' : 'checkCircle'} size={18} /><div>{children}</div></div>
}
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal(); const el = ref.current; return () => el?.close() }, [])
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); onClose() }} className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-24px)] max-w-[640px] overflow-y-auto rounded-lg border border-line bg-white text-ink shadow-xl backdrop:bg-[#10223d]/45">
    <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-white px-5 py-2"><h2 className="text-xl font-bold">{title}</h2><IconButton label="Đóng hộp thoại" icon="close" onClick={onClose} /></div>
    <div className="p-5">{children}</div>
  </dialog>
}
export function Details({ values }: { values: [string, ReactNode][] }) {
  return <dl className="grid gap-4 rounded-lg border border-line bg-canvas p-4 sm:grid-cols-2">{values.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-muted">{k}</dt><dd className="mt-1 font-medium break-words">{v || '—'}</dd></div>)}</dl>
}
export function Table<T>({ rows, columns, rowKey, size = 5, onRow }: { rows: T[]; columns: { label: string; render: (row: T) => ReactNode; width?: string }[]; rowKey: (row: T) => string; size?: number; onRow?: (row: T) => void }) {
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const shown = Math.min(page, pages)
  const start = (shown - 1) * size
  const visible = rows.slice(start, start + size)
  return <div>
    <table className="hidden w-full table-fixed border-collapse text-left lg:table">
      <thead className="border-y border-line bg-[#F2F6FB] text-muted"><tr>{columns.map(c => <th key={c.label} scope="col" style={{ width: c.width }} className="px-3 py-3 font-semibold first:pl-5 last:pr-4">{c.label}</th>)}</tr></thead>
      <tbody className="divide-y divide-line">{visible.map(row => <tr key={rowKey(row)} className="hover:bg-[#F8FAFE]">{columns.map((c, i) => <td key={c.label} className="px-3 py-3 align-middle break-words first:pl-5 last:pr-4">{i === 0 && onRow ? <button className="min-h-11 text-left font-semibold text-primary hover:underline" onClick={() => onRow(row)}>{c.render(row)}</button> : c.render(row)}</td>)}</tr>)}</tbody>
    </table>
    <div className="grid gap-3 bg-canvas p-3 lg:hidden">{visible.map(row => <article key={rowKey(row)} className="rounded-lg border border-line bg-white p-4"><dl className="grid gap-2">{columns.map((c, i) => <div key={c.label} className="grid grid-cols-[minmax(85px,36%)_1fr] items-center gap-2"><dt className="text-muted">{c.label}</dt><dd className="min-w-0 break-words">{i === 0 && onRow ? <button className="min-h-11 text-left font-semibold text-primary hover:underline" onClick={() => onRow(row)}>{c.render(row)}</button> : c.render(row)}</dd></div>)}</dl></article>)}</div>
    {!rows.length && <div className="p-8 text-center text-muted">Không tìm thấy dữ liệu phù hợp.</div>}
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2 sm:px-5"><p className="text-muted">Hiển thị <strong className="text-ink">{rows.length ? start + 1 : 0}–{Math.min(start + size, rows.length)}</strong> trong <strong className="text-ink">{rows.length}</strong> kết quả</p><div className="flex items-center gap-1" aria-label="Phân trang">
      <Button aria-label="Trang trước" disabled={shown === 1} onClick={() => setPage(shown - 1)} icon="left" className="w-11 px-0" />
      {Array.from({ length: pages }, (_, i) => i + 1).filter(p => p === 1 || p === pages || Math.abs(p - shown) <= 1).map(p => <Button key={p} aria-label={`Trang ${p}`} aria-current={shown === p ? 'page' : undefined} onClick={() => setPage(p)} className={`w-11 px-0 ${shown === p ? '!border-[#C8DDF8] !bg-[#E8F2FF] !text-primary' : ''}`}>{p}</Button>)}
      <Button aria-label="Trang sau" disabled={shown === pages} onClick={() => setPage(shown + 1)} icon="right" className="w-11 px-0" />
    </div></div>
  </div>
}
