import { useState, type Dispatch, type SetStateAction, type ReactNode, type FormEvent } from 'react'
import { Badge, Button, Field, Select, Modal, Alert, Details, Table, Icon, IconButton, control, colors } from './ui'
import { date, fmt, money, slots, ticketStates, type Ticket, type ClassRow, type Student, type Course, type Teacher, type Catalog, type Account } from './data'

type Saver<T> = Dispatch<SetStateAction<T>>
type Shared = { admin: boolean; notice: (s: string) => void }
type ListProps<T> = Shared & { rows: T[]; save: Saver<T[]> }
type TicketView = { tickets: Ticket[]; showTicket: (t: Ticket) => void }
const id = () => Math.random().toString(36).slice(2, 10)
const nameOf = <T extends { id: string; name: string }>(list: T[], key: string) => list.find(x => x.id === key)?.name || '—'
const options = <T extends { id: string; name: string }>(list: T[]) => list.map((x): [string, string] => [x.id, x.name])
const phoneValid = (v: string) => /^(?:0\d{9}|\+84\d{9})$/.test(v.trim())
const normalizedPhone = (v: string) => v.trim().replace(/^\+84/, '0')
const emailValid = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
const byId = <T extends { id: string }>(rows: T[], next: T, oldId?: string) => oldId ? rows.map(r => r.id === oldId ? next : r) : [next, ...rows]
const dayName = (day: string) => day === '8' ? 'Chủ nhật' : `Thứ ${day}`

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section className="rounded-lg border border-line bg-white"><div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5"><h2 className="text-lg font-bold">{title}</h2>{action}</div>{children}</section>
}
function Form({ children, close, submit, error, label = 'Lưu' }: { children: ReactNode; close?: () => void; submit: () => void; error?: string; label?: string }) {
  const onSubmit = (e: FormEvent) => { e.preventDefault(); submit() }
  return <form onSubmit={onSubmit} className="grid gap-4" noValidate>{children}{error && <Alert error>{error}</Alert>}<div className="flex flex-wrap justify-end gap-2">{close && <Button onClick={close}>Hủy</Button>}<Button tone="primary" type="submit">{label}</Button></div></form>
}
function Input({ label, value, set, type = 'text', error, autoComplete }: { label: string; value: string | number; set: (s: string) => void; type?: string; error?: string; autoComplete?: string }) {
  return <Field label={label} error={error}><input className={control} type={type} value={value} onChange={e => set(e.target.value)} aria-invalid={!!error} autoComplete={autoComplete} /></Field>
}
function TextArea({ label, value, set }: { label: string; value: string; set: (v: string) => void }) {
  return <Field label={label}><textarea className={control} value={value} onChange={e => set(e.target.value)} rows={3} /></Field>
}
function History({ tickets, showTicket }: TicketView) {
  return <div className="mt-5 rounded-lg border border-line"><div className="p-3 font-bold">Danh sách phiếu giữ chỗ</div><Table rows={tickets} rowKey={t => t.id} onRow={showTicket} size={3} columns={[
    { label: 'Mã phiếu', render: t => t.id }, { label: 'Học viên', render: t => t.name }, { label: 'Lớp', render: t => t.classId }, { label: 'Trạng thái', render: t => <Badge value={t.status} /> },
  ]} /></div>
}
const emptyClass = (): ClassRow => ({ id: '', course: '', teacher: '', mode: 'Tại trung tâm', campus: '', start: date(1).slice(0, 10), capacity: 20, base: 0, status: 'Sắp mở', slots: slots('2') })
export function Classes({ rows, save, courses, teachers, occupied, status, tickets, showTicket, notice }: ListProps<ClassRow> & TicketView & { courses: Course[]; teachers: Teacher[]; occupied: (c: ClassRow) => number; status: (c: ClassRow) => string }) {
  const [form, setForm] = useState<ClassRow>()
  const [editing, setEditing] = useState('')
  const [detail, setDetail] = useState('')
  const [error, setError] = useState('')
  const current = rows.find(c => c.id === detail)
  const open = (c?: ClassRow) => { setEditing(c?.id || ''); setForm(c || emptyClass()); setError('') }
  const update = (c: ClassRow, s: string) => { save(old => old.map(r => r.id === c.id ? { ...r, status: s } : r)); notice(s === 'Đã đóng' ? 'Đã đóng lớp.' : 'Đã mở lớp.') }
  const actions = (c: ClassRow) => <div className="flex flex-wrap gap-1">
    {c.status === 'Sắp mở' && <Button tone="ghost" onClick={() => update(c, 'Đang mở')}>Mở lớp</Button>}
    {c.status !== 'Đã đóng' && <Button tone="ghost" onClick={() => update(c, 'Đã đóng')}>Đóng lớp</Button>}
    {c.status === 'Đã đóng' && <Button tone="ghost" onClick={() => update(c, 'Đang mở')}>Mở lại</Button>}
  </div>
  return <Panel title="Danh sách lớp học" action={<Button tone="primary" icon="plus" onClick={() => open()}>Thêm lớp</Button>}>
    <Table rows={rows} rowKey={c => c.id} onRow={c => setDetail(c.id)} columns={[
      { label: 'Mã lớp', width: '14%', render: c => c.id }, { label: 'Khóa học', width: '15%', render: c => nameOf(courses, c.course) }, { label: 'Giáo viên', width: '12%', render: c => nameOf(teachers, c.teacher) },
      { label: 'Lịch học', width: '16%', render: c => { const common = c.slots.every(s => s.start === c.slots[0]?.start && s.end === c.slots[0]?.end); return common && c.slots.length ? `${c.slots.map(s => s.day === '8' ? 'CN' : `T${s.day}`).join('–')} · ${c.slots[0].start}–${c.slots[0].end}` : c.slots.map(s => <div key={`${s.day}${s.start}`}>{dayName(s.day)} · {s.start}–{s.end}</div>) } },
      { label: 'Ngày khai giảng', width: '12%', render: c => fmt(c.start) }, { label: 'Đã chiếm/Sĩ số', width: '11%', render: c => `${occupied(c)}/${c.capacity}` }, { label: 'Trạng thái', width: '10%', render: c => <Badge value={status(c)} /> }, { label: 'Thao tác', width: '10%', render: c => <IconButton label={`Xem lớp ${c.id}`} icon="eye" onClick={() => setDetail(c.id)} /> },
    ]} />
    {current && !form && <Modal title={`Lớp ${current.id}`} onClose={() => setDetail('')}>
      <Details values={[['Khóa học', nameOf(courses, current.course)], ['Giáo viên', nameOf(teachers, current.teacher)], ['Hình thức', current.mode], ['Cơ sở', current.campus], ['Khai giảng', fmt(current.start)], ['Đã chiếm / Sĩ số', `${occupied(current)}/${current.capacity}`], ['Trạng thái', <Badge value={status(current)} />], ['Lịch học', current.slots.map(s => `${dayName(s.day)} ${s.start}–${s.end}`).join(', ')]]} />
      <div className="mt-3 flex flex-wrap gap-2"><Button icon="edit" onClick={() => open(current)}>Sửa lớp</Button>{actions(current)}</div>
      <History tickets={tickets.filter(t => t.classId === current.id)} showTicket={showTicket} />
    </Modal>}
    {form && <Modal title={editing ? 'Sửa lớp học' : 'Thêm lớp học'} onClose={() => setForm(undefined)}><Form close={() => setForm(undefined)} error={error} submit={() => {
      const code = form.id.trim().toUpperCase()
      if (!code || !form.course || !form.start || (form.mode === 'Tại trung tâm' && !form.campus.trim())) return setError('Vui lòng điền đầy đủ các trường bắt buộc.')
      if (rows.some(c => c.id === code && c.id !== editing)) return setError('Mã lớp đã tồn tại.')
      if (!Number.isInteger(form.capacity) || form.capacity < 1) return setError('Sĩ số phải là số nguyên dương.')
      const old = rows.find(c => c.id === editing)
      if (old && form.capacity < occupied(old)) return setError('Sĩ số không được nhỏ hơn số chỗ đã chiếm')
      if (!form.slots.length || form.slots.some(s => !s.start || !s.end || s.end <= s.start)) return setError('Thêm ít nhất một buổi; giờ kết thúc phải sau giờ bắt đầu.')
      const overlap = (a: ClassRow['slots'][number], b: ClassRow['slots'][number]) => a.day === b.day && a.start < b.end && b.start < a.end
      if (form.slots.some((s, i) => form.slots.slice(i + 1).some(o => overlap(s, o)))) return setError('Các buổi trong cùng lớp không được trùng lịch.')
      const conflict = rows.find(c => c.id !== editing && form.teacher && c.teacher === form.teacher && c.status !== 'Đã đóng' && form.slots.some(a => c.slots.some(b => overlap(a, b))))
      if (conflict) return setError(`Giáo viên đã có lớp ${conflict.id} trùng lịch`)
      save(r => byId(r, { ...form, id: code, campus: form.mode === 'Tại trung tâm' ? form.campus.trim() : '' }, editing)); setForm(undefined); notice('Đã lưu lớp học.')
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Khóa học *"><Select value={form.course} onChange={v => setForm({ ...form, course: v })} options={options(courses.filter(c => c.status === 'Đang hiện' || c.id === form.course))} placeholder="Chọn khóa học" /></Field>
        <Field label="Giáo viên"><Select value={form.teacher} onChange={v => setForm({ ...form, teacher: v })} options={options(teachers.filter(t => t.status === 'Đang hoạt động' || t.id === form.teacher))} placeholder="Chưa phân công" /></Field>
        <Field label="Mã lớp *"><input className={control} value={form.id} readOnly={!!editing} onChange={e => setForm({ ...form, id: e.target.value })} /></Field>
        <Field label="Hình thức"><Select value={form.mode} onChange={v => setForm({ ...form, mode: v })} options={['Tại trung tâm', 'Trực tuyến']} /></Field>
        {form.mode === 'Tại trung tâm' && <Field label="Cơ sở *"><Select value={form.campus} onChange={v => setForm({ ...form, campus: v })} options={['Cơ sở Quận 1', 'Cơ sở Quận 3']} placeholder="Chọn cơ sở" /></Field>}
        <Input label="Ngày khai giảng *" type="date" value={form.start} set={v => setForm({ ...form, start: v })} /><Input label="Sĩ số *" type="number" value={form.capacity || ''} set={v => setForm({ ...form, capacity: Number(v) })} />
      </div>
      <fieldset className="grid gap-2 rounded-lg border border-line p-3"><legend className="px-1 font-bold">Danh sách buổi học</legend>{form.slots.map((s, i) => {
        const change = (key: 'day' | 'start' | 'end', value: string) => setForm({ ...form, slots: form.slots.map((x, j) => j === i ? { ...x, [key]: value } : x) })
        return <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]"><Field label="Thứ"><Select value={s.day} onChange={v => change('day', v)} options={[2, 3, 4, 5, 6, 7, 8].map(n => [String(n), dayName(String(n))])} /></Field><Input label="Giờ bắt đầu" type="time" value={s.start} set={v => change('start', v)} /><Input label="Giờ kết thúc" type="time" value={s.end} set={v => change('end', v)} /><IconButton icon="close" label={`Bỏ buổi ${i + 1}`} onClick={() => setForm({ ...form, slots: form.slots.filter((_, j) => i !== j) })} /></div>
      })}<Button icon="plus" className="mt-1 justify-self-start" onClick={() => setForm({ ...form, slots: [...form.slots, ...slots('3')] })}>Thêm buổi</Button></fieldset>
    </Form></Modal>}
  </Panel>
}

const studentLevels = ['Mới bắt đầu', 'Sơ cấp', 'Trung cấp', 'Nâng cao']
export function Students({ rows, save, tickets, showTicket, notice }: ListProps<Student> & TicketView) {
  const [search, setSearch] = useState('')
  const [form, setForm] = useState<Student>()
  const [detail, setDetail] = useState<Student>()
  const [error, setError] = useState('')
  const query = search.trim().toLocaleLowerCase('vi')
  return <Panel title="Danh sách học viên" action={<Button tone="primary" icon="plus" onClick={() => { setError(''); setForm({ id: id(), name: '', phone: '', email: '', level: '', goal: '', availability: '', created: date() }) }}>Thêm học viên</Button>}>
    <div className="px-4 pb-4 sm:px-5"><label className="relative block max-w-sm"><span className="sr-only">Tìm theo tên hoặc số điện thoại</span><span className="pointer-events-none absolute top-3 left-3 text-muted"><Icon name="search" size={18} /></span><input className={`${control} pl-9`} placeholder="Tìm theo tên hoặc số điện thoại" value={search} onChange={e => setSearch(e.target.value)} /></label></div>
    <Table key={query} rows={rows.filter(s => s.name.toLocaleLowerCase('vi').includes(query) || s.phone.includes(query))} rowKey={s => s.id} onRow={setDetail} columns={[
      { label: 'Họ tên', render: s => s.name }, { label: 'Số điện thoại', render: s => s.phone }, { label: 'Email', width: '27%', render: s => s.email || '—' }, { label: 'Trình độ', render: s => s.level || '—' }, { label: 'Ngày tạo', render: s => fmt(s.created) },
    ]} />
    {detail && <Modal title="Hồ sơ học viên" onClose={() => setDetail(undefined)}><Details values={[['Họ tên', detail.name], ['Số điện thoại', detail.phone], ['Email', detail.email], ['Trình độ', detail.level], ['Mục tiêu học', detail.goal], ['Lịch rảnh', detail.availability], ['Ngày tạo', fmt(detail.created)]]} /><History tickets={tickets.filter(t => normalizedPhone(t.phone) === normalizedPhone(detail.phone))} showTicket={showTicket} /></Modal>}
    {form && <Modal title="Thêm học viên" onClose={() => setForm(undefined)}><Form close={() => setForm(undefined)} error={error && error !== 'Số điện thoại đã tồn tại' ? error : ''} submit={() => {
      if (!form.name.trim() || !phoneValid(form.phone)) return setError('Vui lòng nhập họ tên và số điện thoại hợp lệ.')
      if (rows.some(s => normalizedPhone(s.phone) === normalizedPhone(form.phone))) return setError('Số điện thoại đã tồn tại')
      if (form.email.trim() && !emailValid(form.email)) return setError('Email không hợp lệ.')
      save(r => byId(r, { ...form, name: form.name.trim(), phone: normalizedPhone(form.phone), email: form.email.trim() })); setForm(undefined); notice('Đã thêm học viên.')
    }}><Input label="Họ tên *" value={form.name} set={v => setForm({ ...form, name: v })} /><Input label="Số điện thoại *" type="tel" value={form.phone} error={error === 'Số điện thoại đã tồn tại' ? error : undefined} set={v => { setError(''); setForm({ ...form, phone: v }) }} /><Input label="Email" type="email" value={form.email} set={v => setForm({ ...form, email: v })} /><Field label="Trình độ"><Select value={form.level} onChange={v => setForm({ ...form, level: v })} options={studentLevels} placeholder="Chọn trình độ" /></Field><TextArea label="Mục tiêu học" value={form.goal} set={v => setForm({ ...form, goal: v })} /><Input label="Lịch rảnh" value={form.availability} set={v => setForm({ ...form, availability: v })} /></Form></Modal>}
  </Panel>
}

export function Courses({ rows, save, admin, catalog, notice }: ListProps<Course> & { catalog: Catalog[][] }) {
  const [form, setForm] = useState<Course>()
  const [editing, setEditing] = useState('')
  const [error, setError] = useState('')
  const [view, setView] = useState<Course>()
  const open = (c?: Course) => { setEditing(c?.id || ''); setError(''); setForm(c || { id: '', name: '', program: '', level: '', fee: 0, sessions: 24, minutes: 90, description: '', status: 'Đang hiện' }) }
  return <Panel title="Danh sách khóa học" action={admin && <Button tone="primary" icon="plus" onClick={() => open()}>Thêm khóa học</Button>}>
    <Table rows={rows} rowKey={c => c.id} onRow={setView} columns={[
      { label: 'Mã khóa', render: c => c.id }, { label: 'Tên khóa', width: '19%', render: c => c.name }, { label: 'Chương trình', width: '16%', render: c => nameOf(catalog[1], c.program) }, { label: 'Trình độ', render: c => nameOf(catalog[2], c.level) }, { label: 'Học phí', render: c => money(c.fee) }, { label: 'Số buổi', render: c => c.sessions }, { label: 'Trạng thái', render: c => <Badge value={c.status} /> },
      ...(admin ? [{ label: 'Thao tác', render: (c: Course) => <IconButton icon="edit" label={`Sửa ${c.name}`} onClick={() => open(c)} /> }] : []),
    ]} />
    {view && !form && <Modal title={view.name} onClose={() => setView(undefined)}><Details values={[['Mã khóa', view.id], ['Chương trình', nameOf(catalog[1], view.program)], ['Trình độ', nameOf(catalog[2], view.level)], ['Học phí', money(view.fee)], ['Số buổi', view.sessions], ['Số phút mỗi buổi', view.minutes], ['Trạng thái', <Badge value={view.status} />], ['Mô tả', view.description]]} />{admin && <div className="mt-4 flex flex-wrap gap-2"><Button icon="edit" onClick={() => open(view)}>Sửa khóa học</Button><Button onClick={() => {
      const next = { ...view, status: view.status === 'Đang hiện' ? 'Đang ẩn' : 'Đang hiện' }
      save(r => byId(r, next, view.id)); setView(next); notice('Đã cập nhật trạng thái khóa học.')
    }}>{view.status === 'Đang hiện' ? 'Ẩn khóa học' : 'Hiện khóa học'}</Button></div>}</Modal>}
    {admin && form && <Modal title={editing ? 'Sửa khóa học' : 'Thêm khóa học'} onClose={() => setForm(undefined)}><Form close={() => setForm(undefined)} error={error} submit={() => {
      const code = form.id.trim().toUpperCase()
      if (!code || !form.name.trim() || !form.program || !form.level) return setError('Vui lòng điền đầy đủ các trường bắt buộc.')
      if (rows.some(c => c.id === code && c.id !== editing)) return setError('Mã khóa đã tồn tại.')
      if (catalog[1].find(p => p.id === form.program)?.language !== catalog[2].find(l => l.id === form.level)?.language) return setError('Chương trình và trình độ phải cùng ngôn ngữ')
      if (![form.fee, form.sessions, form.minutes].every(Number.isInteger) || form.fee < 0 || form.sessions < 1 || form.minutes < 1) return setError('Vui lòng nhập học phí không âm, số buổi và số phút hợp lệ.')
      const next = { ...form, id: code, name: form.name.trim() }; save(r => byId(r, next, editing)); if (view) setView(next); setForm(undefined); notice('Đã lưu khóa học.')
    }}><div className="grid gap-3 sm:grid-cols-2"><Field label="Chương trình *"><Select value={form.program} onChange={v => setForm({ ...form, program: v })} options={options(catalog[1])} placeholder="Chọn chương trình" /></Field><Field label="Trình độ *"><Select value={form.level} onChange={v => setForm({ ...form, level: v })} options={catalog[2].map(l => [l.id, `${l.name} · ${nameOf(catalog[0], l.language)}`])} placeholder="Chọn trình độ" /></Field><Field label="Mã khóa *"><input className={control} value={form.id} readOnly={!!editing} onChange={e => setForm({ ...form, id: e.target.value })} /></Field><Input label="Tên khóa *" value={form.name} set={v => setForm({ ...form, name: v })} /><Input label="Học phí (đ)" type="number" value={form.fee} set={v => setForm({ ...form, fee: Number(v) })} /><Input label="Số buổi" type="number" value={form.sessions || ''} set={v => setForm({ ...form, sessions: Number(v) })} /><Input label="Số phút mỗi buổi" type="number" value={form.minutes || ''} set={v => setForm({ ...form, minutes: Number(v) })} /></div><TextArea label="Mô tả" value={form.description} set={v => setForm({ ...form, description: v })} /></Form></Modal>}
  </Panel>
}

export function Teachers({ rows, save, admin, languages, classes, notice }: ListProps<Teacher> & { languages: Catalog[]; classes: ClassRow[] }) {
  const [form, setForm] = useState<Teacher>()
  const [view, setView] = useState<Teacher>()
  const [error, setError] = useState('')
  const open = (t?: Teacher) => { setError(''); setForm(t || { id: id(), name: '', phone: '', email: '', bio: '', languages: [], status: 'Đang hoạt động' }) }
  const lang = (t: Teacher) => t.languages.map(l => nameOf(languages, l)).join(', ')
  return <Panel title="Danh sách giáo viên" action={admin && <Button tone="primary" icon="plus" onClick={() => open()}>Thêm giáo viên</Button>}>
    <Table rows={rows} rowKey={t => t.id} onRow={setView} columns={[
      { label: 'Họ tên', render: t => t.name }, { label: 'Ngôn ngữ dạy', render: lang }, { label: 'Số điện thoại', render: t => t.phone }, { label: 'Email', width: '23%', render: t => t.email }, { label: 'Trạng thái', render: t => <Badge value={t.status} /> },
      ...(admin ? [{ label: 'Thao tác', render: (t: Teacher) => <IconButton icon="edit" label={`Sửa ${t.name}`} onClick={() => open(t)} /> }] : []),
    ]} />
    {view && !form && <Modal title={view.name} onClose={() => setView(undefined)}><Details values={[['Số điện thoại', view.phone], ['Email', view.email], ['Ngôn ngữ dạy', lang(view)], ['Giới thiệu', view.bio], ['Trạng thái', <Badge value={view.status} />]]} />{admin && <Button className="mt-4" icon="edit" onClick={() => open(view)}>Sửa giáo viên</Button>}</Modal>}
    {admin && form && <Modal title={rows.some(r => r.id === form.id) ? 'Sửa giáo viên' : 'Thêm giáo viên'} onClose={() => setForm(undefined)}><Form close={() => setForm(undefined)} error={error} submit={() => {
      if (!form.name.trim() || !phoneValid(form.phone) || !emailValid(form.email) || !form.languages.length) return setError('Vui lòng nhập họ tên, số điện thoại, email hợp lệ và chọn ít nhất một ngôn ngữ.')
      if (form.status !== 'Đang hoạt động' && classes.some(c => c.teacher === form.id && c.status !== 'Đã đóng')) return setError('Giáo viên đang được phân công lớp chưa đóng, không thể ngừng hoạt động')
      const next = { ...form, name: form.name.trim(), phone: normalizedPhone(form.phone) }; save(r => byId(r, next, r.some(x => x.id === form.id) ? form.id : undefined)); if (view) setView(next); setForm(undefined); notice('Đã lưu giáo viên.')
    }}><Input label="Họ tên *" value={form.name} set={v => setForm({ ...form, name: v })} /><div className="grid gap-3 sm:grid-cols-2"><Input label="Số điện thoại *" type="tel" value={form.phone} set={v => setForm({ ...form, phone: v })} /><Input label="Email *" type="email" value={form.email} set={v => setForm({ ...form, email: v })} /></div><TextArea label="Giới thiệu" value={form.bio} set={v => setForm({ ...form, bio: v })} /><fieldset className="flex flex-wrap gap-x-4"><legend className="font-medium">Ngôn ngữ dạy *</legend>{languages.map(l => <label key={l.id} className="flex min-h-11 items-center gap-2"><input className="size-5 accent-primary" type="checkbox" checked={form.languages.includes(l.id)} onChange={e => setForm({ ...form, languages: e.target.checked ? [...form.languages, l.id] : form.languages.filter(x => x !== l.id) })} />{l.name}</label>)}</fieldset><label className="flex min-h-11 items-center gap-2"><input className="size-5 accent-primary" type="checkbox" checked={form.status === 'Đang hoạt động'} onChange={e => setForm({ ...form, status: e.target.checked ? 'Đang hoạt động' : 'Ngừng hoạt động' })} />Đang hoạt động</label></Form></Modal>}
  </Panel>
}

const categories = ['Ngôn ngữ', 'Chương trình', 'Trình độ']
const types = ['Giao tiếp', 'Luyện thi', 'Thương mại', 'Thiếu nhi', 'Biên phiên dịch']
export function Catalogs({ rows, save, notice }: Shared & { rows: Catalog[][]; save: Saver<Catalog[][]> }) {
  const [tab, setTab] = useState(0)
  const [form, setForm] = useState<Catalog>()
  const [error, setError] = useState('')
  const open = (c?: Catalog) => { setError(''); setForm(c || { id: id(), code: '', name: '', language: '', type: types[0], rank: 1 }) }
  return <section className="rounded-lg border border-line bg-white">
    <div role="tablist" aria-label="Danh mục" className="flex flex-wrap gap-2 border-b border-line px-3 sm:px-5">{categories.map((s, i) => <button id={`category-tab-${i}`} key={s} role="tab" aria-controls="category-panel" aria-selected={i === tab} tabIndex={i === tab ? 0 : -1} onClick={() => setTab(i)} onKeyDown={e => {
      const next = e.key === 'ArrowRight' ? (i + 1) % 3 : e.key === 'ArrowLeft' ? (i + 2) % 3 : e.key === 'Home' ? 0 : e.key === 'End' ? 2 : -1
      if (next >= 0) { e.preventDefault(); setTab(next); document.getElementById(`category-tab-${next}`)?.focus() }
    }} className={`min-h-12 border-b-2 px-2 font-semibold sm:px-4 ${i === tab ? 'border-primary text-primary' : 'border-transparent text-muted'}`}>{s}</button>)}</div>
    <div role="tabpanel" id="category-panel" aria-labelledby={`category-tab-${tab}`}><div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5"><h2 className="text-lg font-bold">{categories[tab]}</h2><Button tone="primary" icon="plus" onClick={() => open()}>Thêm {categories[tab].toLowerCase()}</Button></div>
    <Table key={tab} rows={rows[tab]} rowKey={c => c.id} columns={[
      ...(tab !== 1 ? [{ label: 'Mã', render: (c: Catalog) => c.code }] : []), { label: 'Tên', render: c => c.name },
      ...(tab !== 0 ? [{ label: 'Ngôn ngữ', render: (c: Catalog) => nameOf(rows[0], c.language) }] : []),
      ...(tab === 1 ? [{ label: 'Loại', render: (c: Catalog) => c.type }] : []), ...(tab === 2 ? [{ label: 'Thứ tự', render: (c: Catalog) => c.rank }] : []),
      { label: 'Thao tác', render: c => <IconButton icon="edit" label={`Sửa ${c.name}`} onClick={() => open(c)} /> },
    ]} /></div>
    {form && <Modal title={`${rows[tab].some(c => c.id === form.id) ? 'Sửa' : 'Thêm'} ${categories[tab].toLowerCase()}`} onClose={() => setForm(undefined)}><Form close={() => setForm(undefined)} error={error} submit={() => {
      const code = form.code.trim().toUpperCase()
      if (!form.name.trim() || (tab !== 1 && !code) || (tab !== 0 && !form.language)) return setError('Vui lòng điền đầy đủ thông tin bắt buộc.')
      if (tab === 2 && (!Number.isInteger(form.rank) || form.rank < 1)) return setError('Thứ tự phải là số nguyên dương.')
      if (code && rows[tab].some(c => c.id !== form.id && c.code === code)) return setError('Mã đã tồn tại.')
      save(r => r.map((list, i) => i === tab ? byId(list, { ...form, code, name: form.name.trim() }, list.some(c => c.id === form.id) ? form.id : undefined) : list)); setForm(undefined); notice('Đã lưu danh mục.')
    }}>{tab !== 1 && <Input label="Mã *" value={form.code} set={v => setForm({ ...form, code: v })} />}<Input label="Tên *" value={form.name} set={v => setForm({ ...form, name: v })} />{tab !== 0 && <Field label="Ngôn ngữ *"><Select value={form.language} onChange={v => setForm({ ...form, language: v })} options={options(rows[0])} placeholder="Chọn ngôn ngữ" /></Field>}{tab === 1 && <Field label="Loại"><Select value={form.type} onChange={v => setForm({ ...form, type: v })} options={types} /></Field>}{tab === 2 && <Input label="Thứ tự" type="number" value={form.rank || ''} set={v => setForm({ ...form, rank: Number(v) })} />}</Form></Modal>}
  </section>
}

export function Accounts({ rows, save, current, notice, savePassword }: ListProps<Account> & { current: string; savePassword: (id: string, value: string) => void }) {
  const [form, setForm] = useState<Account>()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState<Account>()
  const [error, setError] = useState('')
  return <Panel title="Danh sách tài khoản" action={<Button tone="primary" icon="plus" onClick={() => { setError(''); setPassword(''); setForm({ id: id(), name: '', email: '', role: 'Nhân viên', status: 'Hoạt động', created: date() }) }}>Thêm tài khoản</Button>}>
    <Table rows={rows} rowKey={a => a.id} columns={[
      { label: 'Họ tên', render: a => a.name }, { label: 'Email', width: '24%', render: a => a.email }, { label: 'Vai trò', render: a => a.role }, { label: 'Trạng thái', render: a => <Badge value={a.status} /> }, { label: 'Ngày tạo', render: a => fmt(a.created) },
      { label: 'Thao tác', render: a => <Button tone="ghost" onClick={() => { setError(''); setConfirm(a) }}>{a.status === 'Hoạt động' ? 'Khóa' : 'Mở khóa'}</Button> },
    ]} />
    {confirm && <Modal title={confirm.status === 'Hoạt động' ? 'Khóa tài khoản' : 'Mở khóa tài khoản'} onClose={() => setConfirm(undefined)}><Form close={() => setConfirm(undefined)} error={error} label="Xác nhận" submit={() => {
      if (confirm.id === current && confirm.status === 'Hoạt động') return setError('Không thể tự khóa tài khoản của chính mình')
      const status = confirm.status === 'Hoạt động' ? 'Đã khóa' : 'Hoạt động'; save(r => byId(r, { ...confirm, status }, confirm.id)); setConfirm(undefined); notice('Đã cập nhật trạng thái tài khoản.')
    }}><p>Xác nhận thay đổi trạng thái của <strong>{confirm.name}</strong> ({confirm.email})?</p></Form></Modal>}
    {form && <Modal title="Thêm tài khoản" onClose={() => setForm(undefined)}><Form close={() => setForm(undefined)} error={error} submit={() => {
      const email = form.email.trim().toLowerCase()
      if (!form.name.trim() || !emailValid(email)) return setError('Vui lòng nhập họ tên và email hợp lệ.')
      if (rows.some(a => a.email.toLowerCase() === email)) return setError('Email đã tồn tại.')
      if (password.length < 8) return setError('Mật khẩu phải có tối thiểu 8 ký tự.')
      save(r => byId(r, { ...form, email, name: form.name.trim() })); savePassword(form.id, password); setPassword(''); setForm(undefined); notice('Đã thêm tài khoản xem thử.')
    }}><Input label="Họ tên *" value={form.name} set={v => setForm({ ...form, name: v })} /><Input label="Email *" type="email" value={form.email} set={v => setForm({ ...form, email: v })} /><Input label="Mật khẩu mẫu *" type="password" autoComplete="new-password" value={password} set={setPassword} /><Field label="Vai trò"><Select value={form.role} onChange={v => setForm({ ...form, role: v })} options={['Nhân viên', 'Quản trị viên']} /></Field></Form></Modal>}
  </Panel>
}

export function Settings({ hours, save, notice }: { hours: number; save: (n: number) => void; notice: (s: string) => void }) {
  const [value, setValue] = useState(String(hours))
  const [error, setError] = useState('')
  return <section className="max-w-xl rounded-lg border border-line bg-white p-5"><Form error={error} submit={() => {
    if (!/^\d+$/.test(value) || +value < 1 || +value > 168) return setError('Thời hạn giữ chỗ phải là số nguyên từ 1 đến 168 giờ.')
    save(+value); setError(''); notice('Đã lưu cấu hình.')
  }}><h2 className="text-lg font-bold">Thiết lập giữ chỗ</h2><Input label="Thời hạn giữ chỗ (giờ)" type="number" value={value} set={v => { setError(''); setValue(v) }} /><p className="text-muted">Chỉ áp dụng cho phiếu tạo mới</p></Form></section>
}

export function Stats({ tickets, full }: { tickets: Ticket[]; full: number }) {
  const counts = ticketStates.map(s => tickets.filter(t => t.status === s).length)
  const max = Math.max(1, ...counts)
  const metrics = [['Lớp đủ chỗ', String(full), 'class'], ['Tỷ lệ phiếu hết hạn', (tickets.length ? counts[3] / tickets.length : 0).toLocaleString('vi-VN', { style: 'percent', maximumFractionDigits: 1 }), 'clock'], ['Hội thoại đã chuyển nhân viên', '8', 'users']]
  return <div className="grid gap-5"><div className="grid gap-3 sm:grid-cols-3">{metrics.map(([label, value, icon]) => <section key={label} className="flex items-center gap-3 rounded-lg border border-line bg-white p-4"><span className="grid size-11 shrink-0 place-items-center rounded-lg bg-blue-50 text-primary"><Icon name={icon} /></span><div><p className="text-muted">{label}</p><strong className="text-2xl">{value}</strong>{icon === 'users' && <p className="text-xs text-muted">Dữ liệu mẫu</p>}</div></section>)}</div>
    <section className="rounded-lg border border-line bg-white p-5"><h2 className="text-lg font-bold">Số phiếu theo trạng thái</h2><p className="mt-1 text-muted">Tổng cộng {tickets.length} phiếu</p><div className="mt-5 grid grid-cols-4 gap-1 sm:gap-4">{ticketStates.map((s, i) => <div key={s} className="grid min-w-0 grid-rows-[180px_auto] gap-2 text-center"><div className="flex flex-col items-center justify-end gap-1 border-b border-line"><span className="font-bold">{counts[i]}</span><div aria-hidden="true" style={{ height: Math.max(2, 145 * counts[i] / max), backgroundColor: ['#C47925', '#298458', '#64748B', '#B53947'][i] }} className="w-3/4 max-w-24 rounded-t-lg" /></div><span className={`rounded-lg px-1 py-1 text-xs font-semibold ${colors[s]}`}>{s}</span></div>)}</div></section>
  </div>
}

export function Password({ password, save }: { password: string; save: (value: string) => void }) {
  const [old, setOld] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [errors, setErrors] = useState({ old: '', next: '', repeat: '' })
  return <section className="max-w-xl rounded-lg border border-line bg-white p-5"><Form label="Đổi mật khẩu" submit={() => {
    const e = { old: old !== password ? 'Mật khẩu hiện tại không đúng.' : '', next: next.length < 8 ? 'Mật khẩu mới phải có tối thiểu 8 ký tự.' : '', repeat: repeat !== next || !repeat ? 'Mật khẩu nhập lại không khớp.' : '' }
    setErrors(e)
    if (!Object.values(e).some(Boolean)) { save(next); setOld(''); setNext(''); setRepeat('') }
  }}><p className="text-muted">Chỉ dùng mật khẩu mẫu. Mật khẩu mặc định của bản xem thử: <strong>Demo1234</strong>.</p>
    <Input label="Mật khẩu hiện tại" value={old} set={setOld} type="password" autoComplete="current-password" error={errors.old} /><Input label="Mật khẩu mới (ít nhất 8 ký tự)" value={next} set={setNext} type="password" autoComplete="new-password" error={errors.next} /><Input label="Nhập lại mật khẩu mới" value={repeat} set={setRepeat} type="password" autoComplete="new-password" error={errors.repeat} />
  </Form></section>
}
