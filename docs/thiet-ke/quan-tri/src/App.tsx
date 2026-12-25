import { useEffect, useState, type ReactNode } from 'react'
import { initialTickets, initialClasses, initialStudents, initialCourses, initialTeachers, initialCatalog, initialAccounts, date, fmt, ticketStates, type Ticket, type ClassRow, type Student } from './data'
import { Icon, Badge, Button, IconButton, Table, Modal, Details, Field, Select, Alert, control, colors } from './ui'
import { Classes, Students, Courses, Teachers, Catalogs, Accounts, Settings, Stats, Password } from './management'

const nav = [
  ['tickets', 'Phiếu giữ chỗ', 'ticket'], ['classes', 'Lớp học', 'class'], ['students', 'Học viên', 'users'], ['courses', 'Khóa học', 'book'], ['teachers', 'Giáo viên', 'teacher'],
  ['catalog', 'Danh mục', 'grid'], ['accounts', 'Tài khoản', 'shield'], ['settings', 'Cấu hình', 'settings'], ['stats', 'Thống kê', 'stats'],
]
const descriptions: Record<string, string> = {
  tickets: 'Theo dõi và xử lý các phiếu đăng ký giữ chỗ của học viên.',
  create: 'Kiểm tra điều kiện đăng ký và tạo phiếu giữ chỗ cho học viên.',
  classes: 'Quản lý lịch học, sĩ số và trạng thái các lớp tại trung tâm.',
  students: 'Tra cứu hồ sơ và lịch sử đăng ký của học viên.',
  courses: 'Danh sách khóa học tiếng Anh, tiếng Hàn và tiếng Trung.',
  teachers: 'Quản lý đội ngũ giáo viên và ngôn ngữ giảng dạy.',
  catalog: 'Quản lý ngôn ngữ, chương trình và trình độ đào tạo.',
  accounts: 'Quản lý tài khoản và vai trò trong trang quản trị.',
  settings: 'Thiết lập thời hạn giữ chỗ mặc định của trung tâm.',
  stats: 'Tổng quan hoạt động giữ chỗ và tình trạng lớp học.',
  password: 'Cập nhật mật khẩu cho tài khoản hiện tại.',
}
const getPage = () => location.hash.slice(1) || 'tickets'
const uid = () => Math.random().toString(36).slice(2, 8).toUpperCase()
const initials = (name: string) => name.split(' ').slice(-2).map(s => s[0]).join('')
const statusIcons = ['clock', 'checkCircle', 'cancel', 'alert']
export default function App() {
  const [page, setPage] = useState(getPage)
  const [admin, setAdmin] = useState(true)
  const [signed, setSigned] = useState(true)
  const [drawer, setDrawer] = useState(false)
  const [profile, setProfile] = useState(false)
  const [toast, setToast] = useState('')
  const [now, setNow] = useState(Date.now)
  const [ticketsRaw, setTickets] = useState(initialTickets)
  const [classes, setClasses] = useState(initialClasses)
  const [students, setStudents] = useState(initialStudents)
  const [courses, setCourses] = useState(initialCourses)
  const [teachers, setTeachers] = useState(initialTeachers)
  const [catalog, setCatalog] = useState(initialCatalog)
  const [accounts, setAccounts] = useState(initialAccounts)
  const [hours, setHours] = useState(48)
  const [passwords, setPasswords] = useState<Record<string, string>>({})
  const [ticketDialog, setTicketDialog] = useState<{ id: string; mode: string } | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const tickets = ticketsRaw.map(t => t.status === ticketStates[0] && +new Date(t.expires) <= now ? { ...t, status: ticketStates[3] } : t)
  const viewer = accounts.find(a => a.id === (admin ? 'admin' : 'staff'))!
  const role = admin ? 'Quản trị viên' : 'Nhân viên'
  const go = (target: string) => { setPage(target); location.hash = target; setDrawer(false); setProfile(false) }
  useEffect(() => { const change = () => setPage(getPage()); window.addEventListener('hashchange', change); return () => window.removeEventListener('hashchange', change) }, [])
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(timer) }, [])
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(''), 3400); return () => clearTimeout(timer) }, [toast])
  const notice = (s: string) => setToast(s)
  const showTicket = (t: Ticket, mode = 'details') => { setNote(''); setError(''); setTicketDialog({ id: t.id, mode }) }
  const occupied = (c: ClassRow) => {
    const formerlyCounted = initialTickets.filter(t => t.classId === c.id && (t.status === 'Đã xác nhận' || (t.status === 'Đang giữ chỗ' && c.base > 0))).length
    const active = tickets.filter(t => t.classId === c.id && (t.status === 'Đã xác nhận' || (t.status === 'Đang giữ chỗ' && !(t.id === initialTickets[0].id && c.base === 0)))).length
    return Math.max(0, c.base - formerlyCounted + active)
  }
  const classStatus = (c: ClassRow) => c.status === 'Đang mở' && occupied(c) >= c.capacity ? 'Đủ chỗ' : c.status
  const createTicket = (input: Pick<Ticket, 'classId' | 'phone' | 'name' | 'email'>) => {
    const d = new Date()
    const stamp = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
    const newTicket: Ticket = { ...input, id: `GC-${stamp}-${uid().slice(0, 4)}`, source: 'Nhân viên', status: ticketStates[0], created: d.toISOString(), expires: new Date(+d + hours * 3600000).toISOString(), note: '' }
    setTickets(old => [newTicket, ...old])
    if (!students.some(s => s.phone === input.phone)) setStudents(old => [{ id: uid(), name: input.name, email: input.email, phone: input.phone, level: '', goal: '', availability: '', created: d.toISOString() }, ...old])
    return newTicket
  }
  const selectedTicket = tickets.find(t => t.id === ticketDialog?.id)
  const forbidden = nav.slice(5).some(n => n[0] === page) && !admin
  const title = forbidden ? 'Không có quyền truy cập' : nav.find(n => n[0] === page)?.[1] || ({ create: 'Tạo phiếu tại quầy', password: 'Đổi mật khẩu' } as Record<string, string>)[page] || 'Không tìm thấy trang'
  const common = { notice, admin }
  let body: ReactNode
  if (forbidden) body = <div className="grid justify-items-center gap-4 rounded-lg border border-line bg-white p-10 text-center"><span className="grid size-14 place-items-center rounded-lg bg-blue-50 text-primary"><Icon name="shield" size={30} /></span><h2 className="text-xl font-bold">Bạn không có quyền truy cập trang này</h2><Button tone="primary" icon="home" onClick={() => go('tickets')}>Quay về</Button></div>
  else switch (page) {
    case 'tickets': body = <Tickets tickets={tickets} classes={classes} show={showTicket} />; break
    case 'create': body = <Wizard classes={classes} occupied={occupied} tickets={tickets} students={students} hours={hours} create={createTicket} back={() => go('tickets')} notice={notice} />; break
    case 'classes': body = <Classes {...common} rows={classes} save={setClasses} courses={courses} teachers={teachers} occupied={occupied} status={classStatus} tickets={tickets} showTicket={showTicket} />; break
    case 'students': body = <Students {...common} rows={students} save={setStudents} tickets={tickets} showTicket={showTicket} />; break
    case 'courses': body = <Courses {...common} rows={courses} save={setCourses} catalog={catalog} />; break
    case 'teachers': body = <Teachers {...common} rows={teachers} save={setTeachers} languages={catalog[0]} classes={classes} />; break
    case 'catalog': body = <Catalogs {...common} rows={catalog} save={setCatalog} />; break
    case 'accounts': body = <Accounts {...common} rows={accounts} save={setAccounts} current={viewer.id} savePassword={(id, value) => setPasswords(old => ({ ...old, [id]: value }))} />; break
    case 'settings': body = <Settings hours={hours} save={setHours} notice={notice} />; break
    case 'stats': body = <Stats tickets={tickets} full={classes.filter(c => classStatus(c) === 'Đủ chỗ').length} />; break
    case 'password': body = <Password password={passwords[viewer.id] || 'Demo1234'} save={value => { setPasswords(old => ({ ...old, [viewer.id]: value })); notice('Đã đổi mật khẩu trong phiên xem thử.') }} />; break
    default: body = <Button onClick={() => go('tickets')}>Quay về</Button>
  }
  if (!signed) return <main className="grid min-h-screen place-items-center p-4"><section className="grid w-full max-w-md justify-items-center gap-4 rounded-lg border border-line bg-white p-8 text-center"><Brand /><h1 className="text-2xl font-bold">Bạn đã đăng xuất</h1><p className="text-muted">Đây là bản xem thử, không yêu cầu đăng nhập thật.</p><Button tone="primary" onClick={() => { setSigned(true); go('tickets') }}>Vào lại bản xem thử</Button></section></main>
  return <div className="min-h-screen lg:pl-[242px]">
    {drawer && <button aria-label="Đóng menu" className="fixed inset-0 z-30 bg-[#10223d]/50 lg:hidden" onClick={() => setDrawer(false)} />}
    <aside aria-label="Điều hướng chính" className={`fixed inset-y-0 left-0 z-40 flex w-[242px] flex-col border-r border-line bg-white ${drawer ? 'flex' : 'hidden lg:flex'}`} onKeyDown={e => { if (e.key === 'Escape') setDrawer(false) }}>
      <div className="flex h-[73px] shrink-0 items-center border-b border-line px-5"><Brand /></div>
      <nav className="min-h-0 flex-1 overflow-y-auto px-3.5 py-6">
        <p className="mb-2 px-3 text-xs font-bold tracking-[0.12em] text-muted uppercase">Vận hành</p>
        {nav.slice(0, 5).map(([id, label, icon]) => <NavLink key={id} {...{ id, label, icon, go }} active={page === id || id === 'tickets' && page === 'create'} />)}
        {admin && <div className="mt-6 border-t border-line pt-5"><p className="mb-2 px-3 text-xs font-bold tracking-[0.12em] text-muted uppercase">Quản trị</p>{nav.slice(5).map(([id, label, icon]) => <NavLink key={id} {...{ id, label, icon, go }} active={page === id} />)}</div>}
      </nav>
      <div className="border-t border-line p-3.5"><button onClick={() => { setAdmin(!admin); setDrawer(false); setProfile(false) }} className="flex min-h-[62px] w-full items-center gap-2.5 rounded-lg border border-line bg-canvas px-2.5 text-left hover:bg-blue-50"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#E4EFFF] text-primary"><Icon name="swap" size={17} /></span><span className="min-w-0 flex-1"><span className="block font-semibold">Xem thử vai trò</span><span className="block text-xs text-muted">{role}</span></span><Icon name="right" size={15} /></button></div>
    </aside>
    <header className="relative z-20 flex min-h-[73px] items-center justify-between gap-2 border-b border-line bg-white px-3 sm:px-7">
      <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
        <button type="button" aria-expanded={drawer} aria-label="Mở menu" onClick={() => setDrawer(true)} className="inline-grid size-11 shrink-0 place-items-center rounded-lg text-primary hover:bg-blue-50 lg:hidden"><Icon name="menu" /></button>
        <span className="hidden items-center gap-2 text-muted sm:inline-flex"><Icon name="home" size={17} />Quản trị<Icon name="right" size={14} /></span><span className="truncate font-medium">{title}</span>
      </div>
      <div className="relative shrink-0" onKeyDown={e => { if (e.key === 'Escape') setProfile(false) }}>
        <button onClick={() => setProfile(!profile)} aria-expanded={profile} aria-label={`Tài khoản ${viewer.name}, ${role}`} className="flex min-h-11 items-center gap-2.5 rounded-lg px-1.5 text-left hover:bg-canvas"><span className="grid size-9 place-items-center rounded-full bg-[#E4EFFF] font-bold text-primary">{initials(viewer.name)}</span><span className="hidden sm:block"><span className="block font-semibold">{viewer.name}</span><span className="block text-xs text-muted">{role}</span></span><Icon name="down" size={16} /></button>
        {profile && <div className="absolute top-full right-0 mt-2 grid w-56 gap-1 rounded-lg border border-line bg-white p-2 shadow-lg"><div className="border-b border-line px-2 pb-2 sm:hidden">{viewer.name}<br />{role}</div><Button tone="ghost" icon="key" className="justify-start" onClick={() => go('password')}>Đổi mật khẩu</Button><Button tone="ghost" icon="logout" className="justify-start" onClick={() => { setSigned(false); setProfile(false) }}>Đăng xuất</Button></div>}
      </div>
    </header>
    <main className="mx-auto max-w-[1540px] px-4 pt-6 pb-7 sm:px-7 sm:pt-7">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>{page === 'create' && <Button tone="ghost" icon="left" className="-ml-2 mb-2" onClick={() => go('tickets')}>Phiếu giữ chỗ</Button>}<h1 className="text-[28px] leading-tight font-bold tracking-[-0.025em] sm:text-[32px]">{title}</h1>{!forbidden && <p className="mt-1.5 text-[15px] leading-6 text-muted">{descriptions[page]}</p>}</div>
        {page === 'tickets' && <Button tone="primary" icon="plus" onClick={() => go('create')}>Tạo phiếu</Button>}
      </div>
      {body}
    </main>
    {toast && <div role="status" className="fixed right-4 bottom-4 z-50 flex max-w-[calc(100%-32px)] items-center gap-2 rounded-lg bg-[#183653] p-3 text-white shadow-lg"><Icon name="checkCircle" />{toast}</div>}
    {ticketDialog && selectedTicket && <Modal title={ticketDialog.mode === 'details' ? 'Chi tiết phiếu giữ chỗ' : ticketDialog.mode === 'confirm' ? 'Xác nhận phiếu giữ chỗ' : 'Hủy phiếu giữ chỗ'} onClose={() => setTicketDialog(null)}>
      {ticketDialog.mode === 'details' ? <><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><strong className="text-primary">{selectedTicket.id}</strong><Badge value={selectedTicket.status} /></div><Details values={[['Họ tên', selectedTicket.name], ['Email', selectedTicket.email], ['Số điện thoại', selectedTicket.phone], ['Lớp', selectedTicket.classId], ['Nguồn', selectedTicket.source], ['Thời điểm giữ chỗ', fmt(selectedTicket.created, true)], ['Hạn giữ chỗ', fmt(selectedTicket.expires, true)], ...(selectedTicket.confirmed ? [['Thời điểm xác nhận', fmt(selectedTicket.confirmed, true)] as [string, string]] : []), ...(selectedTicket.reason ? [['Lý do hủy', selectedTicket.reason] as [string, string]] : []), ['Ghi chú', selectedTicket.note]]} />{selectedTicket.status === ticketStates[0] && <div className="mt-4 flex justify-end gap-2"><Button onClick={() => showTicket(selectedTicket, 'cancel')}>Hủy phiếu</Button><Button tone="primary" onClick={() => showTicket(selectedTicket, 'confirm')}>Xác nhận</Button></div>}</> :
      <form className="grid gap-4" noValidate onSubmit={e => {
        e.preventDefault()
        if (selectedTicket.status !== ticketStates[0] || +new Date(selectedTicket.expires) <= Date.now()) { setError('Phiếu không còn hiệu lực để xử lý.'); return }
        if (ticketDialog.mode === 'cancel' && !note.trim()) { setError('Vui lòng nhập lý do hủy.'); return }
        const confirm = ticketDialog.mode === 'confirm'
        setTickets(old => old.map(t => t.id === selectedTicket.id ? { ...t, status: confirm ? ticketStates[1] : ticketStates[2], ...(confirm ? { note: note.trim() || t.note, confirmed: date() } : { reason: note.trim() }) } : t))
        notice(confirm ? 'Đã xác nhận phiếu giữ chỗ.' : 'Đã hủy phiếu giữ chỗ.'); setTicketDialog(null)
      }}>
        <p>Phiếu <strong>{selectedTicket.id}</strong> · {selectedTicket.name}</p>
        <Field label={ticketDialog.mode === 'confirm' ? 'Ghi chú (không bắt buộc)' : 'Lý do hủy *'} error={error}><textarea autoFocus className={control} value={note} required={ticketDialog.mode === 'cancel'} aria-invalid={!!error} onChange={e => { setNote(e.target.value); setError('') }} rows={3} /></Field>
        <div className="flex justify-end gap-2"><Button onClick={() => setTicketDialog(null)}>Quay lại</Button><Button type="submit" tone={ticketDialog.mode === 'confirm' ? 'primary' : 'danger'}>{ticketDialog.mode === 'confirm' ? 'Xác nhận' : 'Hủy phiếu'}</Button></div>
      </form>}
    </Modal>}
  </div>
}

function Brand() {
  return <div className="flex items-center gap-2.5 text-left"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-white"><Icon name="logo" size={23} /></span><div><p className="text-[18px] leading-tight font-bold tracking-tight">Lingua Center</p><p className="text-xs leading-5 font-medium text-muted">Trung tâm ngoại ngữ</p></div></div>
}
function NavLink({ id, label, icon, go, active }: { id: string; label: string; icon: string; go: (id: string) => void; active: boolean }) {
  return <a href={`#${id}`} onClick={e => { e.preventDefault(); go(id) }} aria-current={active ? 'page' : undefined} className={`mb-1 flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium ${active ? 'bg-[#E3EFFF] font-semibold text-primary' : 'text-muted hover:bg-canvas hover:text-ink'}`}><Icon name={icon} size={19} />{label}{active && <span className="ml-auto h-4 w-[3px] rounded-full bg-primary" />}</a>
}

function Tickets({ tickets, classes, show }: { tickets: Ticket[]; classes: ClassRow[]; show: (t: Ticket, mode?: string) => void }) {
  const [state, setState] = useState('')
  const [classId, setClassId] = useState('')
  const [source, setSource] = useState('')
  const filtered = tickets.filter(t => (!state || t.status === state) && (!classId || t.classId === classId) && (!source || t.source === source))
  return <>
    <div className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4 xl:gap-4">{ticketStates.map((s, i) => <button key={s} aria-pressed={state === s} onClick={() => setState(state === s ? '' : s)} className={`flex min-h-[97px] items-center gap-2.5 rounded-lg border bg-white p-3 text-left hover:border-primary sm:gap-3 sm:p-4 ${state === s ? 'border-primary' : 'border-line'}`}><span className={`grid size-9 shrink-0 place-items-center rounded-lg sm:size-11 ${colors[s]}`}><Icon name={statusIcons[i]} size={21} /></span><span className="min-w-0"><span className="block font-medium text-muted">{s}</span><strong className="block text-[27px] leading-8">{tickets.filter(t => t.status === s).length}</strong></span></button>)}</div>
    <section className="rounded-lg border border-line bg-white">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-line px-4 py-4 sm:px-5"><span className="grid size-8 place-items-center rounded-lg bg-[#EAF2FD] text-primary"><Icon name="filter" size={19} /></span><h2 className="text-base font-bold">Bộ lọc</h2></div>
      <div className="grid gap-3 px-4 pt-3 pb-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end sm:px-5">
        <Field label="Trạng thái"><Select value={state} onChange={setState} options={ticketStates} placeholder="Tất cả trạng thái" /></Field>
        <Field label="Lớp"><Select value={classId} onChange={setClassId} options={classes.map(c => c.id)} placeholder="Tất cả lớp" /></Field>
        <Field label="Nguồn"><Select value={source} onChange={setSource} options={['Nhân viên', 'AI tư vấn']} placeholder="Tất cả nguồn" /></Field>
        <Button icon="reset" onClick={() => { setState(''); setClassId(''); setSource('') }}>Đặt lại</Button>
      </div>
    </section>
    <section className="mt-5 rounded-lg border border-line bg-white">
      <div className="flex flex-wrap items-center gap-2.5 px-4 py-4 sm:px-5"><h2 className="text-lg font-bold">Danh sách phiếu giữ chỗ</h2><span className="rounded-full bg-[#EAF2FD] px-2.5 py-1 text-xs font-semibold text-primary">{filtered.length} phiếu</span></div>
      <Table key={`${state}|${classId}|${source}`} rows={filtered} rowKey={t => t.id} onRow={show} columns={[
        { label: 'Mã phiếu', width: '16%', render: t => t.id },
        { label: 'Họ tên', width: '15%', render: t => <span className="font-medium">{t.name}</span> },
        { label: 'Lớp', width: '14%', render: t => <span className="text-muted">{t.classId}</span> },
        { label: 'Nguồn', width: '11%', render: t => <span className="text-muted">{t.source}</span> },
        { label: 'Trạng thái', width: '15%', render: t => <Badge value={t.status} /> },
        { label: 'Hạn giữ chỗ', width: '12%', render: t => <time dateTime={t.expires} title={fmt(t.expires, true)} className="text-muted">{fmt(t.expires)}</time> },
        { label: 'Thao tác', width: '17%', render: t => <div className="-my-2 flex flex-wrap"><IconButton icon="eye" label="Xem chi tiết" onClick={() => show(t)} />{t.status === ticketStates[0] && <><IconButton icon="check" label="Xác nhận" color="text-[#14633D]" onClick={() => show(t, 'confirm')} /><IconButton icon="close" label="Hủy phiếu" color="text-[#A22230]" onClick={() => show(t, 'cancel')} /></>}</div> },
      ]} />
    </section>
  </>
}

function Wizard({ classes, occupied, tickets, students, hours, create, back, notice }: { classes: ClassRow[]; occupied: (c: ClassRow) => number; tickets: Ticket[]; students: Student[]; hours: number; create: (v: Pick<Ticket, 'classId' | 'phone' | 'name' | 'email'>) => Ticket; back: () => void; notice: (s: string) => void }) {
  const [step, setStep] = useState(1)
  const [classId, setClassId] = useState('')
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [checked, setChecked] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Ticket>()
  const selected = classes.find(c => c.id === classId)
  const normalized = phone.trim().replace(/^\+84/, '0')
  const eligible = (c?: ClassRow) => !c || c.status !== 'Đang mở' ? 'closed' : tickets.some(t => t.classId === c.id && t.phone === normalized && ['Đã xác nhận', 'Đang giữ chỗ'].includes(t.status)) ? 'duplicate' : occupied(c) >= c.capacity ? 'full' : 'ok'
  const condition = eligible(selected)
  const alternatives = classes.filter(c => c.course === selected?.course && c.id !== classId && eligible(c) === 'ok').slice(0, 3)
  const advance = () => { const student = students.find(s => s.phone === normalized); setName(student?.name || ''); setEmail(student?.email || ''); setChecked(false); setError(''); setStep(3) }
  if (result) return <section className="grid max-w-2xl justify-items-start gap-4 rounded-lg border border-line bg-white p-5 sm:p-7"><Alert>Tạo phiếu giữ chỗ thành công</Alert><Details values={[['Mã phiếu', result.id], ['Lớp', result.classId], ['Hạn giữ chỗ', fmt(result.expires, true)]]} /><div className="flex flex-wrap gap-2"><Button icon="copy" onClick={async () => { try { await navigator.clipboard.writeText(result.id); notice('Đã sao chép mã phiếu.') } catch { notice('Không thể sao chép. Bạn có thể chọn mã phiếu để sao chép.') } }}>Sao chép mã</Button><Button tone="primary" onClick={back}>Về danh sách</Button></div></section>
  return <section className="max-w-3xl rounded-lg border border-line bg-white">
    <ol className="grid grid-cols-3 gap-2 border-b border-line p-4 sm:p-5">{['Chọn lớp', 'Điều kiện', 'Thông tin'].map((s, i) => <li key={s} aria-current={step === i + 1 ? 'step' : undefined} className={`flex flex-col items-start gap-2 font-medium sm:flex-row sm:items-center ${step === i + 1 ? 'text-primary' : 'text-muted'}`}><span className={`grid size-8 shrink-0 place-items-center rounded-full ${step === i + 1 ? 'bg-primary text-white' : 'bg-[#E8EFF8]'}`}>{step > i + 1 ? <Icon name="check" size={16} /> : i + 1}</span>{s}</li>)}</ol>
    <div className="p-5 sm:p-7">
      {step === 1 && <form noValidate className="grid gap-4" onSubmit={e => { e.preventDefault(); if (!classId) return setError('Vui lòng chọn lớp.'); if (!/^(0\d{9}|\+84\d{9})$/.test(phone.trim())) return setError('Vui lòng nhập số điện thoại hợp lệ.'); setError(''); setStep(2) }}>
        <h2 className="text-xl font-bold">Chọn lớp và nhập số điện thoại</h2><Field label="Lớp *"><Select value={classId} onChange={setClassId} placeholder="Chọn lớp" options={classes.map(c => [c.id, `${c.id} · ${c.status === 'Đang mở' && occupied(c) >= c.capacity ? 'Đủ chỗ' : c.status}`])} /></Field>
        <Field label="Số điện thoại *"><input type="tel" className={control} value={phone} onChange={e => setPhone(e.target.value)} placeholder="Ví dụ: 0901234567" /></Field>{error && <Alert error>{error}</Alert>}<div className="flex flex-wrap justify-between gap-2"><Button onClick={back}>Quay lại</Button><Button type="submit" tone="primary">Kiểm tra điều kiện</Button></div></form>}
      {step === 2 && <div className="grid gap-4"><h2 className="text-xl font-bold">Kết quả kiểm tra</h2><Details values={[['Lớp đã chọn', classId], ['Số điện thoại', phone]]} />
        <Alert error={condition !== 'ok'}>{condition === 'ok' ? <>Đủ điều kiện · Còn {selected!.capacity - occupied(selected!)} chỗ, giữ {hours} giờ.</> : condition === 'full' ? 'Lớp đã đủ chỗ.' : condition === 'duplicate' ? 'Học viên đã đăng ký lớp này.' : 'Lớp không nhận đăng ký.'}</Alert>
        {condition === 'full' && <div className="grid gap-2"><h3 className="font-bold">Lớp thay thế</h3>{!alternatives.length && <p>Không có lớp thay thế phù hợp.</p>}{alternatives.map(c => <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3"><div><strong>{c.id}</strong><p>Còn {c.capacity - occupied(c)} chỗ</p></div><Button onClick={() => { setClassId(c.id); advance() }}>Chọn lớp này</Button></div>)}</div>}
        <div className="flex flex-wrap justify-between gap-2"><Button onClick={() => setStep(1)}>Quay lại</Button>{condition === 'ok' && <Button tone="primary" onClick={advance}>Tiếp tục</Button>}</div></div>}
      {step === 3 && <form noValidate className="grid gap-4" onSubmit={e => { e.preventDefault(); if (!checked) return; if (!name.trim()) return setError('Vui lòng nhập họ tên.'); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setError('Vui lòng nhập email hợp lệ.'); if (eligible(selected) !== 'ok') return setError('Lớp không còn nhận đăng ký này. Vui lòng kiểm tra lại.'); setResult(create({ classId, phone: normalized, name: name.trim(), email: email.trim() })) }}>
        <h2 className="text-xl font-bold">Thông tin học viên</h2><Field label="Họ tên *"><input className={control} value={name} onChange={e => setName(e.target.value)} /></Field><Field label="Email *"><input className={control} type="email" value={email} onChange={e => setEmail(e.target.value)} /></Field><label className="flex min-h-11 items-center gap-2"><input className="size-5 accent-primary" type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} />Đã xác nhận thông tin với học viên</label>{error && <Alert error>{error}</Alert>}<div className="flex flex-wrap justify-between gap-2"><Button onClick={() => { setError(''); setStep(2) }}>Quay lại</Button><Button type="submit" tone="primary" disabled={!checked}>Tạo phiếu</Button></div>
      </form>}
    </div>
  </section>
}
