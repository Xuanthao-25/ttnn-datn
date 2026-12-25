import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

const paths = {
  globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  back: <path d="m14 6-6 6 6 6"/>,
  next: <path d="m10 6 6 6-6 6"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  login: <><path d="M13 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5M3 12h12m-4-4 4 4-4 4"/></>,
  book: <><path d="M12 6c-2-2-5-2-9-2v15c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2Zm0 0v15"/></>,
  person: <><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/></>,
  pin: <><path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/></>,
  video: <><rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 10 6-3v10l-6-3"/></>,
  calendar: <><rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4m8-4v4M4 10h16"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  people: <><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-15a3 3 0 0 1 0 6m1 3a4 4 0 0 1 3 4v2"/></>,
  filter: <><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2" fill="white"/><circle cx="15" cy="17" r="2" fill="white"/></>,
  reset: <><path d="M4 5v5h5"/><path d="M4 10a8 8 0 1 1 1 7"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  home: <><path d="m3 10 9-7 9 7M5 9v11h14V9M10 20v-6h4v6"/></>,
  check: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  search: <><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/></>,
  ticket: <><path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4Z"/><path d="M14 6v2m0 3v2m0 3v2"/></>,
  lock: <><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v2"/></>,
}

function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{paths[name]}</svg>
}

const days = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const courses = [
  { code: 'HSK1-T246-18', group: 'HSK1', title: 'Luyện thi HSK 1', language: 'Tiếng Trung', teacher: 'Nguyễn Thu Hà', format: 'Tại trung tâm', site: 'Cơ sở 1', days: [0, 2, 4], hours: '18:00–19:30', fee: '3.500.000 đ', seats: 20, acceptsRegistration: true },
  { code: 'HSK2-T246-18', group: 'HSK2', title: 'Luyện thi HSK 2', language: 'Tiếng Trung', teacher: 'Lý Thu Trang', format: 'Tại trung tâm', site: 'Chưa công bố', days: [0, 2, 4], hours: '18:00–19:30', fee: 'Chưa công bố', seats: 0, acceptsRegistration: true },
  { code: 'TOPIK1-T357-18', group: 'TOPIK1', title: 'Tiếng Hàn giao tiếp cấp 1', language: 'Tiếng Hàn', teacher: 'Kim Min-ji', format: 'Trực tuyến', site: '', days: [1, 3, 5], hours: '18:00–19:30', fee: '3.800.000 đ', seats: 12, acceptsRegistration: false },
]
type Course = (typeof courses)[number]
const allCourses: Course[] = [...courses, {
  code: 'HSK2-T357-20', group: 'HSK2', title: 'Luyện thi HSK 2', language: 'Tiếng Trung',
  teacher: 'Chưa công bố', format: 'Chưa công bố', site: 'Chưa công bố', days: [1, 3, 5],
  hours: 'Giờ học chưa công bố', fee: 'Chưa công bố', seats: 15, acceptsRegistration: true,
}]
const programs = ['Giao tiếp', 'Luyện thi', 'Thương mại', 'Thiếu nhi', 'Biên phiên dịch']
const languages = ['Tiếng Anh', 'Tiếng Hàn', 'Tiếng Trung']
const catalog = [
  { title: 'Luyện thi HSK 1', code: 'ZH-HSK1', group: 'HSK1', language: 'Tiếng Trung', program: 'Luyện thi', level: 'HSK 1', fee: '3.500.000 đ', sessions: 24, minutes: 90, description: 'Dành cho người mới bắt đầu tiếng Trung' },
]
type Curriculum = (typeof catalog)[number]
const classLink = (code: string) => `#chi-tiet-lop/${code}`
const curriculumLink = (code: string) => `#chi-tiet-khoa/${code}`
const wrap = 'mx-auto w-full max-w-[1200px] px-4 sm:px-6'
const textButton = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 font-medium text-primary hover:bg-[#EAF3FF]'
const outlineButton = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-primary px-4 font-medium text-primary hover:bg-[#EAF3FF]'

function Brand({ small = false }: { small?: boolean }) {
  return <span className="inline-flex items-center gap-2.5 font-bold tracking-[-.015em] text-ink">
    <span className={`grid shrink-0 place-items-center rounded-lg bg-primary text-white ${small ? 'size-8' : 'size-10'}`}><Icon name="globe" size={small ? 18 : 23} /></span>
    <span className={small ? 'text-sm' : 'text-[17px] sm:text-[19px]'}>Trung tâm ngoại ngữ</span>
  </span>
}

function HeroArt() {
  return <svg aria-hidden="true" viewBox="0 0 407 163" className="absolute -right-1 bottom-0 hidden h-full w-[39%] md:block">
    <defs><pattern id="dot" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#AECAF0"/></pattern></defs>
    <path d="M18 116h95v45H18zM326 12h69v66h-69z" fill="url(#dot)"/>
    <circle cx="229" cy="82" r="63" fill="#DCEBFF" stroke="#B1CEF3" strokeWidth="1.5"/>
    <ellipse cx="229" cy="82" rx="31" ry="63" fill="none" stroke="#AAC8F1" strokeWidth="1.5"/>
    <path d="M166 82h126m-118-30h110m-110 60h110m-55-93v126" fill="none" stroke="#AAC8F1" strokeWidth="1.5"/>
    <circle cx="229" cy="82" r="76" fill="none" stroke="#B7D1F4" strokeDasharray="4 6"/>
    <g transform="translate(119 29) rotate(-10 33 23)"><path d="M8 1h50a8 8 0 0 1 8 8v27a8 8 0 0 1-8 8H27L15 54V44H8a8 8 0 0 1-8-8V9a8 8 0 0 1 8-8Z" fill="white" stroke="#9FC2F1"/><text x="33" y="32" textAnchor="middle" fill="#005CBB" fontSize="28" fontWeight="700">A</text></g>
    <g transform="translate(270 28) rotate(9 32 22)"><path d="M8 0h48a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8h-7v10L36 42H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z" fill="#005CBB"/><text x="32" y="30" textAnchor="middle" fill="white" fontSize="24" fontWeight="700">한</text></g>
    <g transform="translate(222 99) rotate(-6 31 21)"><path d="M8 0h46a8 8 0 0 1 8 8v25a8 8 0 0 1-8 8H26L15 50v-9H8a8 8 0 0 1-8-8V8a8 8 0 0 1 8-8Z" fill="white" stroke="#9FC2F1"/><text x="31" y="29" textAnchor="middle" fill="#005CBB" fontSize="23" fontWeight="700">中</text></g>
    <path d="M97 96v12m-6-6h12m247 3v14m-7-7h14" stroke="#659FE6" strokeWidth="2" strokeLinecap="round"/>
  </svg>
}

function Filter({ label, value, change, options }: { label: string; value: string; change: (value: string) => void; options: [string, string][] }) {
  return <label className="grid min-w-0 gap-1.5 font-medium text-ink">
    {label}
    <span className="relative min-w-0">
      <select value={value} onChange={e => change(e.target.value)} className="h-11 w-full cursor-pointer appearance-none truncate rounded-lg border border-line bg-white pr-9 pl-3 font-normal text-ink hover:border-primary">
        {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"><Icon name="down" size={16} /></span>
    </span>
  </label>
}

function CurriculumFacts({ item }: { item: Curriculum }) {
  const facts: { icon: keyof typeof paths; label: string; value: string }[] = [
    { icon: 'book', label: 'Trình độ', value: item.level },
    { icon: 'calendar', label: 'Số buổi', value: `${item.sessions} buổi` },
    { icon: 'clock', label: 'Thời lượng', value: `${item.minutes} phút / buổi` },
  ]
  return <dl className="grid gap-2.5 text-muted">
    {facts.map(fact => <div key={fact.label} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
      <dt className="flex items-center gap-2"><Icon name={fact.icon} size={17} />{fact.label}</dt>
      <dd className="font-medium text-ink">{fact.value}</dd>
    </div>)}
  </dl>
}

function CurriculumCard({ item }: { item: Curriculum }) {
  return <article className="flex min-w-0 flex-col rounded-lg border border-line bg-white p-[18px] shadow-[0_2px_6px_#142b4b06]">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="flex items-center gap-2.5 text-primary">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#EAF3FF]"><Icon name="book" size={22} /></span>
        <div><p className="font-medium tracking-[.025em]">{item.code}</p><p className="text-muted">{item.language}</p></div>
      </div>
      <span className="rounded-lg bg-[#EAF3FF] px-2 py-1 text-xs font-medium text-primary">{item.program}</span>
    </div>
    <h3 className="mt-3 mb-3.5 text-xl leading-tight font-bold tracking-[-.015em]">{item.title}</h3>
    <div className="rounded-lg bg-[#F3F6FB] px-3 py-3"><CurriculumFacts item={item} /></div>
    <div className="mt-auto pt-3">
      <div className="border-t border-line pt-3">
        <p className="text-muted">Học phí</p><p className="mt-0.5 text-xl font-bold text-primary">{item.fee}</p>
      </div>
      <a href={curriculumLink(item.code)} className={`${outlineButton} mt-3 w-full`} aria-label={`Xem chi tiết khóa ${item.title}`}>Xem chi tiết <Icon name="arrow" size={17} /></a>
    </div>
  </article>
}

const catalogFilters = [
  { key: 'language', label: 'Ngôn ngữ', all: 'Tất cả ngôn ngữ', values: languages },
  { key: 'level', label: 'Trình độ', all: 'Tất cả trình độ', values: [...new Set(catalog.map(item => item.level))] },
  { key: 'program', label: 'Chương trình', all: 'Tất cả chương trình', values: programs },
] as const
const emptyCatalogFilters = { language: '', level: '', program: '' }
const catalogPageSize = 6

function Catalog() {
  const [filters, setFilters] = useState(emptyCatalogFilters)
  const [page, setPage] = useState(1)
  const filtered = catalog.filter(item => catalogFilters.every(({ key }) => !filters[key] || filters[key] === item[key]))
  const first = (page - 1) * catalogPageSize
  const pageCount = Math.ceil(filtered.length / catalogPageSize)
  const reset = () => { setFilters(emptyCatalogFilters); setPage(1) }
  const resetFromEmpty = () => {
    reset()
    document.getElementById('catalog-results-title')?.focus({ preventScroll: true })
  }
  return <>
    <section className="relative isolate overflow-hidden rounded-lg border border-[#D2E3FA] bg-[#EAF3FF] px-5 py-6 sm:px-8 sm:py-7">
      <HeroArt />
      <div className="relative max-w-[65ch] md:max-w-[59%]">
        <p className="flex items-center gap-2 font-bold tracking-[.11em] text-primary uppercase"><Icon name="book" size={17} /> Anh · Hàn · Trung</p>
        <h1 id="catalog-title" tabIndex={-1} className="mt-2 text-[34px] leading-tight font-bold tracking-[-.035em] sm:text-[44px]">Khóa học</h1>
        <p className="mt-2 text-base text-muted">Tìm khóa học phù hợp với trình độ và mục tiêu của bạn.</p>
      </div>
    </section>
    <section aria-labelledby="catalog-filter-title" className="mt-5 rounded-lg border border-line bg-white px-4 py-3.5 sm:px-5">
      <h2 id="catalog-filter-title" className="flex items-center gap-2 text-base font-bold"><span className="text-primary"><Icon name="filter" /></span>Bộ lọc khóa học</h2>
      <div className="mt-2.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end lg:gap-4">
        {catalogFilters.map(({ key, label, all, values }) => <Filter key={key} label={label} value={filters[key]} change={value => { setFilters(previous => ({ ...previous, [key]: value })); setPage(1) }} options={[[ '', all ], ...values.map((value): [string, string] => [value, value])]} />)}
        <button type="button" className={`${textButton} justify-self-start whitespace-nowrap`} onClick={reset}><Icon name="reset" size={17} />Xóa bộ lọc</button>
      </div>
    </section>
    <section aria-labelledby="catalog-results-title" className="mt-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id="catalog-results-title" tabIndex={-1} className="text-[23px] font-bold tracking-[-.02em]">Danh sách khóa học</h2>
        <p className="text-muted" aria-live="polite">Tìm thấy <strong className="text-ink">{filtered.length}</strong> khóa học</p>
      </div>
      {filtered.length ? <>
        <div className="grid gap-4 md:grid-cols-3 lg:gap-5">
          {filtered.slice(first, first + catalogPageSize).map(item => <CurriculumCard key={item.code} item={item} />)}
        </div>
        <nav aria-label="Phân trang khóa học" className="mt-4 flex items-center justify-between gap-2">
          <p className="text-muted">Hiển thị {first + 1}–{Math.min(first + catalogPageSize, filtered.length)} trong {filtered.length} khóa học</p>
          <div className="flex shrink-0 items-center gap-1.5">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} aria-label="Trang trước" className="grid size-11 place-items-center rounded-lg border border-line bg-white text-muted enabled:cursor-pointer enabled:hover:bg-[#EAF3FF] disabled:opacity-55"><Icon name="back" size={16} /></button>
            <span aria-current="page" aria-label={`Trang ${page} trên ${pageCount}`} className="grid size-11 place-items-center rounded-lg bg-primary font-medium text-white">{page}</span>
            <button type="button" disabled={page >= pageCount} onClick={() => setPage(page + 1)} aria-label="Trang sau" className="grid size-11 place-items-center rounded-lg border border-line bg-white text-muted enabled:cursor-pointer enabled:hover:bg-[#EAF3FF] disabled:opacity-55"><Icon name="next" size={16} /></button>
          </div>
        </nav>
      </> : <div className="grid justify-items-center rounded-lg border border-line bg-white px-5 py-8 text-center sm:py-10">
        <span className="mb-3 grid size-12 place-items-center rounded-lg bg-[#EAF3FF] text-primary"><Icon name="search" size={24} /></span>
        <h3 className="text-lg font-bold">Không tìm thấy khóa học phù hợp</h3>
        <p className="mt-1 mb-4 text-muted">Hãy đổi tiêu chí tìm kiếm hoặc xóa bộ lọc để xem tất cả khóa học.</p>
        <button type="button" className={outlineButton} onClick={resetFromEmpty}><Icon name="reset" size={17} />Xóa bộ lọc</button>
      </div>}
    </section>
  </>
}

function Schedule({ course }: { course: Course }) {
  return <div className="rounded-lg bg-[#F3F6FB] px-3 py-2.5">
    <p className="mb-2 font-medium text-ink">Lịch tuần</p>
    <ul className="grid grid-cols-7 gap-1.5" aria-label="Các ngày trong tuần">
      {days.map((day, index) => {
        const active = course.days.includes(index)
        return <li key={day} className={`grid h-[29px] place-items-center rounded-lg text-sm font-medium ${active ? 'bg-primary text-white' : 'bg-[#E8EDF4] text-muted'}`}>
          <span aria-hidden="true">{day}</span><span className="sr-only">{index === 6 ? 'Chủ nhật' : `Thứ ${index + 2}`}: {active ? 'Có học' : 'Không học'}</span>
        </li>
      })}
    </ul>
    <p className="mt-2 flex items-center gap-1.5 text-muted"><Icon name="clock" size={15} />{course.hours}</p>
  </div>
}

function CourseFacts({ course }: { course: Course }) {
  return <ul className="grid gap-2.5 text-muted">
    <li className="flex items-center gap-2"><Icon name="person" size={17} />{course.teacher}</li>
    <li className="flex items-center gap-2"><Icon name={course.format === 'Trực tuyến' ? 'video' : 'pin'} size={17} /><span>{course.format}{course.site && <> <span aria-hidden="true">·</span> {course.site === 'Chưa công bố' ? 'Cơ sở chưa công bố' : course.site}</>}</span></li>
    <li className="flex items-center gap-2"><Icon name="calendar" size={17} />Khai giảng: Chưa công bố</li>
  </ul>
}

function Status({ full }: { full: boolean }) {
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-medium ${full ? 'bg-[#FCE9EA] text-[#A32737]' : 'bg-[#E4F4EB] text-[#176542]'}`}>
    <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{full ? 'Đủ chỗ' : 'Đang mở'}
  </span>
}

function PriceRow({ course }: { course: Course }) {
  return <div className="flex items-end justify-between gap-2">
    <div><p className="text-muted">Học phí</p><p className={`mt-0.5 font-bold ${course.fee === 'Chưa công bố' ? 'text-base text-ink' : 'text-xl text-primary'}`}>{course.fee}</p></div>
    <p className={`mb-0.5 flex items-center gap-1.5 font-medium ${course.seats ? 'text-[#176542]' : 'text-[#A32737]'}`}><Icon name="people" size={17} />{course.seats ? `Còn ${course.seats} chỗ` : 'Hết chỗ'}</p>
  </div>
}

function CourseCard({ course }: { course: Course }) {
  return <article className="flex min-w-0 flex-col rounded-lg border border-line bg-white p-[18px] shadow-[0_2px_6px_#142b4b06]">
    <div className="flex items-center justify-between gap-2">
      <span className="font-medium tracking-[.025em] text-primary">{course.code}</span><Status full={!course.seats} />
    </div>
    <h3 className="mt-2.5 mb-3.5 text-xl leading-tight font-bold tracking-[-.015em]">{course.title}</h3>
    <div className="mb-3.5"><CourseFacts course={course} /></div>
    <div className="mt-auto"><Schedule course={course} /></div>
    <div className="mt-3 border-t border-line pt-3"><PriceRow course={course} /></div>
    <a className={`${outlineButton} mt-3 w-full`} href={classLink(course.code)} aria-label={`Xem chi tiết lớp ${course.code}`}>Xem chi tiết <Icon name="arrow" size={17} /></a>
  </article>
}

function RegistrationCheck({ course }: { course: Course }) {
  const [checked, setChecked] = useState(false)
  const outcome = !course.acceptsRegistration ? 'closed' : course.seats === 0 ? 'full' : 'eligible'
  const alternatives = outcome === 'full'
    ? allCourses.filter(item => item.code !== course.code && item.group === course.group && item.acceptsRegistration && item.seats > 0).slice(0, 3)
    : []
  const result = {
    eligible: { title: 'Đủ điều kiện', style: 'border-[#B7DDC9] bg-[#EAF6EF] text-[#176542]', icon: 'check' },
    full: { title: 'Lớp đã đủ chỗ', style: 'border-[#EFC3CA] bg-[#FCEFF1] text-[#A32737]', icon: 'info' },
    closed: { title: 'Lớp hiện không nhận đăng ký', style: 'border-line bg-[#F3F6FB] text-ink', icon: 'info' },
  } as const
  const message = result[outcome]
  return <section aria-labelledby="registration-title" className="rounded-lg border border-line bg-white p-5 shadow-[0_2px_6px_#142b4b06] sm:p-6">
    <h2 id="registration-title" className="flex items-center gap-2 text-xl font-bold"><span className="text-primary"><Icon name="check" size={21} /></span>Điều kiện đăng ký</h2>
    <p className="mt-2 text-muted">Kiểm tra tình trạng nhận đăng ký của lớp trước khi liên hệ trung tâm.</p>
    <button type="button" className="mt-4 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-center font-medium text-white hover:bg-[#004C9C] focus-visible:outline-primary" onClick={() => setChecked(true)}><Icon name="search" />Kiểm tra điều kiện đăng ký</button>
    <div role="status" aria-atomic="true">
      {checked && <div className={`mt-3 rounded-lg border p-3.5 ${message.style}`}>
        <h3 className="flex items-start gap-2 text-base font-bold"><span className="mt-0.5"><Icon name={message.icon} /></span>{message.title}</h3>
        {outcome === 'eligible' && <>
          <p className="mt-2">Lớp còn {course.seats} chỗ. Phiếu giữ chỗ có hiệu lực 48 giờ.</p>
          <p className="mt-1.5">Vui lòng liên hệ nhân viên tư vấn của trung tâm để được hỗ trợ giữ chỗ.</p>
        </>}
        {outcome === 'full' && <p className="mt-2">{alternatives.length ? 'Bạn có thể tham khảo lớp khác cùng khóa bên dưới.' : 'Hiện chưa có lớp khác cùng khóa còn chỗ.'}</p>}
      </div>}
    </div>
    {checked && alternatives.length > 0 && <div className="mt-4">
      <h3 className="mb-2.5 text-base font-bold">Lớp khác cùng khóa</h3>
      <ul className="divide-y divide-line rounded-lg border border-line">
        {alternatives.map(item => <li key={item.code} className="flex flex-wrap items-center justify-between gap-2 p-3">
          <div><p className="font-bold text-primary">{item.code}</p><p className="text-[#176542]">Còn {item.seats} chỗ</p></div>
          <a href={classLink(item.code)} aria-label={`Xem lớp ${item.code}`} className={outlineButton}>Xem lớp <Icon name="arrow" size={16} /></a>
        </li>)}
      </ul>
    </div>}
  </section>
}

function ClassDetail({ course }: { course: Course }) {
  const facts: { icon: keyof typeof paths; label: string; value: string }[] = [
    { icon: 'person', label: 'Giáo viên', value: course.teacher },
    { icon: course.format === 'Trực tuyến' ? 'video' : 'book', label: 'Hình thức', value: course.format },
    { icon: 'pin', label: 'Cơ sở', value: course.site || 'Không áp dụng' },
    { icon: 'calendar', label: 'Ngày khai giảng', value: 'Chưa công bố' },
  ]
  return <>
    <section className="relative isolate overflow-hidden rounded-lg border border-[#D2E3FA] bg-[#EAF3FF] px-5 py-6 sm:px-8 sm:py-7">
      <HeroArt />
      <div className="relative md:max-w-[59%]">
        <p className="flex items-center gap-2 font-bold tracking-[.11em] text-primary uppercase"><Icon name="book" size={17} />Chi tiết lớp</p>
        <h1 id="class-title" tabIndex={-1} className="mt-2 text-[32px] leading-tight font-bold tracking-[-.035em] sm:text-[44px]">{course.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="font-medium tracking-[.025em] text-primary">{course.code}</span>
          <Status full={!course.seats} />
        </div>
      </div>
    </section>
    <div className="mt-5 grid items-start gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-5">
      <section aria-labelledby="facts-title" className="rounded-lg border border-line bg-white p-5 shadow-[0_2px_6px_#142b4b06] sm:p-6">
        <h2 id="facts-title" className="text-xl font-bold">Thông tin lớp</h2>
        <dl className="my-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-5">
          {facts.map(fact => <div key={fact.label} className="flex min-w-0 items-start gap-2">
            <span className="mt-0.5 text-primary"><Icon name={fact.icon} /></span>
            <div><dt className="text-muted">{fact.label}</dt><dd className="mt-0.5 font-medium">{fact.value}</dd></div>
          </div>)}
        </dl>
        <Schedule course={course} />
        <div className="mt-4 border-t border-line pt-4"><PriceRow course={course} /></div>
      </section>
      <RegistrationCheck course={course} />
    </div>
    <a href="#danh-sach" className={`${textButton} mt-4`}><Icon name="back" size={16} />Quay lại danh sách lớp</a>
  </>
}

function CurriculumDetail({ item, classes, emptyPreview }: { item: Curriculum; classes: Course[]; emptyPreview: boolean }) {
  return <>
    <section className="relative isolate overflow-hidden rounded-lg border border-[#D2E3FA] bg-[#EAF3FF] px-5 py-6 sm:px-8 sm:py-7">
      <HeroArt />
      <div className="relative md:max-w-[59%]">
        <p className="flex items-center gap-2 font-bold tracking-[.11em] text-primary uppercase"><Icon name="book" size={17} />Chi tiết khóa học</p>
        <h1 id="curriculum-title" tabIndex={-1} className="mt-2 text-[32px] leading-tight font-bold tracking-[-.035em] sm:text-[44px]">{item.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-muted"><span className="font-medium tracking-[.025em] text-primary">{item.code}</span><span aria-hidden="true">·</span>{item.language}</p>
      </div>
    </section>
    <section aria-labelledby="curriculum-info" className="mt-5 grid gap-5 rounded-lg border border-line bg-white p-5 shadow-[0_2px_6px_#142b4b06] sm:p-6 md:grid-cols-2 lg:grid-cols-[3fr_2fr]">
      <div>
        <h2 id="curriculum-info" className="text-xl font-bold">Thông tin khóa học</h2>
        <p className="mt-2 text-base text-muted">{item.description}</p>
        <dl className="mt-4 flex flex-wrap items-start gap-x-8 gap-y-3">
          <div><dt className="text-muted">Chương trình</dt><dd className="mt-1 inline-flex rounded-lg bg-[#EAF3FF] px-2 py-1 font-medium text-primary">{item.program}</dd></div>
          <div><dt className="text-muted">Học phí</dt><dd className="mt-1 text-xl font-bold text-primary">{item.fee}</dd></div>
        </dl>
      </div>
      <div className="self-start rounded-lg bg-[#F3F6FB] px-4 py-3.5"><CurriculumFacts item={item} /></div>
    </section>
    <section aria-labelledby="curriculum-classes" className="mt-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 id="curriculum-classes" className="text-[23px] font-bold tracking-[-.02em]">Các lớp đang mở của khóa này</h2>
        <p className="text-muted"><strong className="text-ink">{classes.length}</strong> lớp đang mở</p>
      </div>
      {classes.length > 0 ? <div className="grid gap-4 md:grid-cols-3 lg:gap-5">
        {classes.map(item => <CourseCard key={item.code} course={item} />)}
      </div> : <div className="grid justify-items-center rounded-lg border border-line bg-white px-5 py-8 text-center sm:py-10">
        <span className="mb-3 grid size-12 place-items-center rounded-lg bg-[#EAF3FF] text-primary"><Icon name="calendar" size={24} /></span>
        <h3 className="text-lg font-bold">Khóa này chưa có lớp nào đang mở</h3>
        <p className="mt-1 text-muted">Bạn có thể xem các lớp khác đang mở tại trung tâm.</p>
        {emptyPreview && <p className="mt-1 text-muted">Đây là bản xem trước của trạng thái chưa có lớp.</p>}
        <a href="#danh-sach" className={`${outlineButton} mt-4`}>Xem các lớp đang mở <Icon name="arrow" size={17} /></a>
      </div>}
    </section>
    <a href="#khoa-hoc" className={`${textButton} mt-4`}><Icon name="back" size={16} />Quay lại danh sách khóa học</a>
  </>
}

const demoTicket = { code: 'GC-261218-J9K0', phone: '0912345678', classCode: 'HSK1-T246-18', holdUntil: new Date(Date.now() + 48 * 60 * 60 * 1000) }
const throttleKey = 'demo-ticket-lookup-attempts'
const lockMessage = 'Bạn đã nhập sai quá nhiều lần, vui lòng thử lại sau 15 phút'
const mismatchMessage = 'Mã phiếu hoặc số điện thoại không đúng'
type LookupAttempts = { failures: number; until: number }
const freshAttempts: LookupAttempts = { failures: 0, until: 0 }

function readLookupAttempts(): LookupAttempts {
  try {
    const entry = JSON.parse(sessionStorage.getItem(throttleKey) ?? 'null') as LookupAttempts | null
    if (entry && Number.isInteger(entry.failures) && entry.failures >= 0 && Number.isFinite(entry.until) && (entry.until === 0 || entry.until > Date.now())) return entry
  } catch {
    // The preview remains usable when browser storage is unavailable.
  }
  return freshAttempts
}

function TicketLookup() {
  const [code, setCode] = useState('')
  const [phone, setPhone] = useState('')
  const [attempts, setAttempts] = useState(readLookupAttempts)
  const [result, setResult] = useState<'success' | 'mismatch' | null>(null)
  const codeInput = useRef<HTMLInputElement>(null)
  const locked = attempts.until > Date.now()
  const message = locked ? lockMessage : result === 'mismatch' ? mismatchMessage : ''
  const inputClass = 'h-11 w-full rounded-lg border border-line bg-white px-3 text-ink placeholder:text-muted hover:border-primary focus-visible:outline-primary'
  const matchedClass = courses.find(item => item.code === demoTicket.classCode)
  const deadline = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(demoTicket.holdUntil)
  const updateAttempts = (next: LookupAttempts) => {
    setAttempts(next)
    try { sessionStorage.setItem(throttleKey, JSON.stringify(next)) } catch { /* State still applies in this view. */ }
  }

  useEffect(() => {
    if (!attempts.until) return
    const clearLock = () => updateAttempts(freshAttempts)
    const timer = window.setTimeout(clearLock, Math.max(0, attempts.until - Date.now()))
    return () => window.clearTimeout(timer)
  }, [attempts.until])

  const lookup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const now = Date.now()
    if (attempts.until > now) return
    const normalizedCode = code.trim().toUpperCase()
    const normalizedPhone = phone.trim().replace(/[\s.-]/g, '')
    if (normalizedCode === demoTicket.code && normalizedPhone === demoTicket.phone) {
      updateAttempts(freshAttempts)
      setResult('success')
      return
    }
    if (!normalizedCode || !normalizedPhone) {
      setResult('mismatch')
      return
    }
    const failures = (attempts.until ? 0 : attempts.failures) + 1
    const until = failures >= 5 ? now + 15 * 60 * 1000 : 0
    updateAttempts({ failures, until })
    setResult(until ? null : 'mismatch')
  }

  return <>
    <section className="relative isolate overflow-hidden rounded-lg border border-[#D2E3FA] bg-[#EAF3FF] px-5 py-6 sm:px-8 sm:py-7">
      <svg aria-hidden="true" viewBox="0 0 350 160" className="absolute right-0 bottom-0 hidden h-full w-[40%] md:block">
        <circle cx="194" cy="81" r="63" fill="#DCEBFF" stroke="#B1CEF3" />
        <circle cx="194" cy="81" r="75" fill="none" stroke="#B7D1F4" strokeDasharray="4 6" />
        <g transform="rotate(-10 187 79)"><path d="M116 44h142v20a15 15 0 0 0 0 30v20H116V94a15 15 0 0 0 0-30Z" fill="white" stroke="#8CB7EE" strokeWidth="2" strokeLinejoin="round" /><path d="M221 46v66" stroke="#8CB7EE" strokeWidth="2" strokeDasharray="5 5" /><path d="M141 67h53m-53 12h42m-42 12h32" stroke="#005CBB" strokeWidth="3" strokeLinecap="round" /></g>
        <circle cx="258" cy="108" r="21" fill="#005CBB" /><path d="m249 108 6 6 11-12" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M84 103v12m-6-6h12m201-74v14m-7-7h14" stroke="#659FE6" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <div className="relative md:max-w-[60%]">
        <p className="flex items-center gap-2 font-bold tracking-[.11em] text-primary uppercase"><Icon name="ticket" size={19} />Phiếu giữ chỗ</p>
        <h1 id="lookup-title" tabIndex={-1} className="mt-2 text-[34px] leading-tight font-bold tracking-[-.035em] sm:text-[44px]">Tra cứu phiếu</h1>
        <p className="mt-2 text-base text-muted">Kiểm tra trạng thái và thời hạn giữ chỗ của bạn.</p>
      </div>
    </section>
    <div className="mt-5 grid items-start gap-4 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-5">
      <div className="grid gap-4">
        <section aria-labelledby="lookup-form-title" className="rounded-lg border border-line bg-white p-5 shadow-[0_2px_6px_#142b4b06] sm:p-6">
          <h2 id="lookup-form-title" className="text-xl font-bold">Thông tin tra cứu</h2>
          <p className="mt-1 text-muted">Nhập mã phiếu và số điện thoại đã cung cấp cho nhân viên tư vấn.</p>
          <form noValidate onSubmit={lookup} className="mt-4 grid gap-4" aria-describedby={message ? 'lookup-error' : undefined}>
            <label className="grid gap-1.5 font-medium">Mã phiếu
              <input ref={codeInput} name="ticket" value={code} onChange={e => { setCode(e.target.value); setResult(null) }} required maxLength={40} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder={`Ví dụ: ${demoTicket.code}`} className={`${inputClass} font-normal`} />
            </label>
            <label className="grid gap-1.5 font-medium">Số điện thoại
              <input name="phone" type="tel" value={phone} onChange={e => { setPhone(e.target.value); setResult(null) }} required maxLength={24} autoComplete="off" placeholder="Nhập số điện thoại" className={`${inputClass} font-normal`} />
            </label>
            <div>
              <button type="submit" aria-disabled={locked || undefined} className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg px-5 font-medium focus-visible:outline-primary sm:w-auto ${locked ? 'cursor-not-allowed bg-[#E8EDF4] text-muted' : 'cursor-pointer bg-primary text-white hover:bg-[#004C9C]'}`}><Icon name={locked ? 'lock' : 'search'} />Tra cứu</button>
            </div>
            <div role="alert" aria-atomic="true" className={!message ? 'empty:hidden' : undefined}>
              {message && <p id="lookup-error" className="flex items-start gap-2 rounded-lg border border-[#EFC3CA] bg-[#FCEFF1] p-3 text-[#A32737]"><span className="mt-0.5"><Icon name={locked ? 'lock' : 'info'} /></span>{message}</p>}
            </div>
          </form>
        </section>
        <div role="status" aria-atomic="true" className="empty:hidden">
          {result === 'success' && !locked && <section aria-labelledby="lookup-result-title" className="rounded-lg border border-line bg-white p-5 shadow-[0_2px_6px_#142b4b06] sm:p-6">
            <h2 id="lookup-result-title" className="flex items-center gap-2 text-xl font-bold"><span className="text-[#176542]"><Icon name="check" size={21} /></span>Kết quả tra cứu</h2>
            <dl className="mt-4 grid grid-cols-1 gap-3 rounded-lg bg-[#F3F6FB] p-4 sm:grid-cols-2">
              <div><dt className="text-muted">Mã phiếu</dt><dd className="mt-1 font-bold text-primary">{demoTicket.code}</dd></div>
              <div><dt className="text-muted">Trạng thái</dt><dd className="mt-1"><span className="inline-flex items-center gap-1.5 rounded-lg bg-[#FCECD7] px-2 py-1 text-xs font-medium text-[#854600]"><span aria-hidden="true" className="size-1.5 rounded-full bg-current" />Đang giữ chỗ</span></dd></div>
              <div><dt className="text-muted">Lớp</dt><dd className="mt-1 font-medium">{demoTicket.classCode}{matchedClass && <span className="block font-normal text-muted">{matchedClass.title}</span>}</dd></div>
              <div><dt className="text-muted">Hạn giữ chỗ</dt><dd className="mt-1 font-medium"><time dateTime={demoTicket.holdUntil.toISOString()}>{deadline} (giờ Việt Nam)</time></dd></div>
              <div><dt className="text-muted">Số điện thoại</dt><dd className="mt-1 font-medium">{demoTicket.phone.slice(0, 4)}***{demoTicket.phone.slice(-3)}</dd></div>
            </dl>
          </section>}
        </div>
      </div>
      <aside aria-labelledby="lookup-demo-title" className="rounded-lg border border-line bg-white p-5 shadow-[0_2px_6px_#142b4b06] sm:p-6">
        <h2 id="lookup-demo-title" className="flex items-center gap-2 text-lg font-bold"><span className="grid size-9 place-items-center rounded-lg bg-[#EAF3FF] text-primary"><Icon name="info" size={20} /></span>Thử với phiếu mẫu</h2>
        <p className="mt-3 text-muted">Bản xem trước chỉ dùng dữ liệu minh họa. Không nhập số điện thoại thật.</p>
        <dl className="mt-3 space-y-2 rounded-lg bg-[#F3F6FB] p-3">
          <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-muted">Mã phiếu</dt><dd className="font-medium">{demoTicket.code}</dd></div>
          <div className="flex flex-wrap justify-between gap-x-3"><dt className="text-muted">Số điện thoại mẫu</dt><dd className="font-medium">{demoTicket.phone}</dd></div>
        </dl>
        <button type="button" className={`${textButton} mt-2 -ml-3`} onClick={() => { setCode(demoTicket.code); setPhone(demoTicket.phone); setResult(null); codeInput.current?.focus() }}>Dùng thông tin mẫu <Icon name="arrow" size={17} /></button>
      </aside>
    </div>
  </>
}

const staffRoute = '#dang-nhap-nhan-vien'

function StaffLogin({ onReturn }: { onReturn: () => void }) {
  const [status, setStatus] = useState<'ready' | 'loading' | 'error'>('ready')
  const timer = useRef<number | null>(null)
  const loading = status === 'loading'
  const error = status === 'error'
  const inputClass = 'h-11 w-full rounded-lg border border-line bg-white px-3 font-normal text-ink placeholder:text-muted enabled:hover:border-primary focus-visible:outline-primary read-only:bg-[#F3F6FB]'

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current)
  }, [])

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (timer.current !== null) return
    setStatus('loading')
    timer.current = window.setTimeout(() => {
      timer.current = null
      setStatus('error')
    }, 1600)
  }
  const clearError = () => { if (error) setStatus('ready') }

  return <section aria-labelledby="staff-title" className="mx-auto grid w-full max-w-[900px] overflow-hidden rounded-lg border border-line bg-white shadow-[0_2px_6px_#142b4b06] md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
    <div className="hidden flex-col justify-between gap-5 border-r border-[#D2E3FA] bg-[#EAF3FF] p-8 md:flex">
      <p className="flex items-center gap-2 font-bold tracking-[.11em] text-primary uppercase"><Icon name="lock" size={19} />Khu vực nội bộ</p>
      <svg aria-hidden="true" viewBox="0 0 276 230" className="mx-auto w-full max-w-[270px]">
        <circle cx="135" cy="115" r="88" fill="#DCEBFF" stroke="#B1CEF3" />
        <circle cx="135" cy="115" r="103" fill="none" stroke="#B7D1F4" strokeDasharray="4 7" />
        <g transform="rotate(-9 130 111)">
          <rect x="65" y="54" width="126" height="113" rx="8" fill="white" stroke="#8CB7EE" strokeWidth="2" />
          <path d="M66 79h124" fill="none" stroke="#B1CEF3" strokeWidth="2" />
          <circle cx="81" cy="67" r="2.5" fill="#659FE6" /><circle cx="91" cy="67" r="2.5" fill="#8CB7EE" /><circle cx="101" cy="67" r="2.5" fill="#B1CEF3" />
          <circle cx="101" cy="113" r="19" fill="#EAF3FF" />
          <circle cx="101" cy="108" r="4.5" fill="none" stroke="#005CBB" strokeWidth="2" />
          <path d="M92 122v-1a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v1m17-14h48m-48 11h29m-69 25h54" fill="none" stroke="#005CBB" strokeWidth="2" strokeLinecap="round" />
        </g>
        <circle cx="185" cy="158" r="34" fill="#005CBB" />
        <rect x="171" y="155" width="28" height="20" rx="4" fill="none" stroke="white" strokeWidth="2.5" />
        <path d="M176 155v-6a9 9 0 0 1 18 0v6m-9 8v4" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M35 138v14m-7-7h14m187-88v12m-6-6h12" stroke="#659FE6" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <p className="text-base font-medium text-ink">Trang dành riêng cho nhân viên của trung tâm.</p>
    </div>
    <div className="px-5 py-6 sm:px-9 sm:py-8">
      <a href="#" onClick={onReturn} className={`${textButton} -ml-3`}><Icon name="back" size={17} />Về trang công khai</a>
      <h1 id="staff-title" tabIndex={-1} className="mt-2 text-[29px] leading-tight font-bold tracking-[-.025em] sm:text-[34px]">Đăng nhập nhân viên</h1>
      <p className="mt-2 text-muted">Nhập email và mật khẩu để đăng nhập.</p>
      <form onSubmit={submit} className="mt-5 grid gap-4" aria-busy={loading} aria-describedby={error ? 'staff-error' : undefined}>
        <label className="grid gap-1.5 font-medium">Email
          <input type="email" name="email" autoComplete="off" required readOnly={loading} maxLength={254} onChange={clearError} placeholder="Nhập địa chỉ email" className={inputClass} />
        </label>
        <label className="grid gap-1.5 font-medium">Mật khẩu
          <input type="password" name="password" autoComplete="off" required readOnly={loading} maxLength={256} onChange={clearError} placeholder="Nhập mật khẩu" className={inputClass} />
        </label>
        <button type="submit" aria-disabled={loading || undefined} className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 font-medium text-white focus-visible:outline-primary ${loading ? 'cursor-wait' : 'cursor-pointer hover:bg-[#004C9C]'}`}>
          {loading ? <span aria-hidden="true" className="size-4 animate-spin rounded-full border-2 border-white border-r-transparent motion-reduce:animate-none" /> : <Icon name="login" />}
          {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
      <p className="sr-only" role="status">{loading ? 'Đang đăng nhập…' : ''}</p>
      <div role="alert" aria-atomic="true">{error && <p id="staff-error" className="mt-3 flex items-start gap-2 rounded-lg border border-[#EFC3CA] bg-[#FCEFF1] p-3 text-[#A32737]"><span className="mt-0.5"><Icon name="info" /></span>Email hoặc mật khẩu không đúng</p>}</div>
      <p className="mt-4 border-t border-line pt-3 text-muted">Bản xem trước chưa kết nối hệ thống tài khoản. Không nhập mật khẩu thật.</p>
    </div>
  </section>
}

const nav = [{ id: 'courses', label: 'Khóa học' }, { id: 'open', label: 'Lớp đang mở' }, { id: 'lookup', label: 'Tra cứu phiếu' }] as const

export default function App() {
  const [course, setCourse] = useState('')
  const [day, setDay] = useState('')
  const [format, setFormat] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [route, setRoute] = useState(() => window.location.hash)
  const detail = allCourses.find(item => classLink(item.code) === route)
  const [routePath, routeQuery] = route.split('?')
  const curriculum = catalog.find(item => curriculumLink(item.code) === routePath)
  const emptyPreview = new URLSearchParams(routeQuery).get('xem-truoc') === 'chua-co-lop'
  const onCatalog = route === '#khoa-hoc'
  const onLookup = route === '#tra-cuu-phieu'
  const onStaff = route === staffRoute
  const currentNav = onLookup ? 'lookup' : onCatalog || curriculum ? 'courses' : 'open'
  const pageName = onStaff ? 'Đăng nhập nhân viên' : onLookup ? 'Tra cứu phiếu' : onCatalog ? 'Khóa học' : 'Lớp đang mở'
  useEffect(() => {
    const updateRoute = () => setRoute(window.location.hash)
    window.addEventListener('hashchange', updateRoute)
    return () => window.removeEventListener('hashchange', updateRoute)
  }, [])
  useEffect(() => {
    document.title = detail ? `${detail.title} | Chi tiết lớp` : curriculum ? `${curriculum.title} | Chi tiết khóa học` : `${pageName} | Trung tâm ngoại ngữ`
    if (detail) {
      window.scrollTo(0, 0)
      document.getElementById('class-title')?.focus({ preventScroll: true })
    } else if (onCatalog || curriculum || onLookup || onStaff) {
      window.scrollTo(0, 0)
      document.getElementById(onStaff ? 'staff-title' : onLookup ? 'lookup-title' : curriculum ? 'curriculum-title' : 'catalog-title')?.focus({ preventScroll: true })
    } else if (route === '#danh-sach') {
      document.getElementById('results-title')?.focus({ preventScroll: true })
      document.getElementById('danh-sach')?.scrollIntoView({ block: 'start' })
    }
  }, [curriculum, detail, onCatalog, onLookup, onStaff, pageName, route])
  const filtered = courses.filter(item => (!course || item.code === course || item.language === course) && (!day || item.days.includes(Number(day))) && (!format || item.format === format))
  const reset = () => { setCourse(''); setDay(''); setFormat('') }
  const jumpToClasses = () => {
    if (detail || onCatalog || curriculum || onLookup) window.location.hash = 'danh-sach'
    else document.getElementById('danh-sach')?.scrollIntoView({ block: 'start' })
  }
  const go = (id: (typeof nav)[number]['id']) => {
    setMenuOpen(false)
    if (id === 'open') { reset(); jumpToClasses() }
    else if (id === 'courses') window.location.hash = 'khoa-hoc'
    else window.location.hash = 'tra-cuu-phieu'
  }
  const similarClasses = curriculum && !emptyPreview ? courses.filter(item => item.group === curriculum.group) : []

  return <div className="flex min-h-screen flex-col">
    <header className="border-b border-line bg-white">
      <div className={`${wrap} flex min-h-[69px] items-center justify-between gap-3`}>
        <a href="#" className="inline-flex min-h-11 items-center rounded-lg" onClick={reset} aria-label="Trung tâm ngoại ngữ – Trang đầu"><Brand /></a>
        {!onStaff && <>
        <nav aria-label="Điều hướng chính" className="hidden self-stretch md:flex md:gap-1 lg:gap-3">
          {nav.map(item => <button key={item.id} aria-current={item.id === currentNav ? 'page' : undefined} onClick={() => go(item.id)} className={`relative cursor-pointer px-3 whitespace-nowrap font-medium hover:text-primary ${item.id === currentNav ? 'text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-t-lg after:bg-primary' : 'text-muted'}`}>{item.label}</button>)}
        </nav>
        <a href={staffRoute} className={`${outlineButton} hidden whitespace-nowrap md:inline-flex`}><Icon name="login" />Đăng nhập nhân viên</a>
        <button className={`${textButton} w-11 px-0 md:hidden`} aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'} aria-expanded={menuOpen} aria-controls="mobile-menu" onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'} size={24} /></button>
        </>}
      </div>
      {!onStaff && menuOpen && <nav id="mobile-menu" aria-label="Điều hướng chính" className={`${wrap} grid gap-1 border-t border-line py-2 md:hidden`}>
        {nav.map(item => <button key={item.id} aria-current={item.id === currentNav ? 'page' : undefined} className={`${textButton} justify-start ${item.id === currentNav ? 'bg-[#EAF3FF]' : ''}`} onClick={() => go(item.id)}>{item.label}</button>)}
        <a href={staffRoute} className={`${textButton} justify-start`} onClick={() => setMenuOpen(false)}><Icon name="login" />Đăng nhập nhân viên</a>
      </nav>}
    </header>

    <main className={`${wrap} flex-1 ${onStaff ? 'flex items-center py-7 sm:py-12' : 'pb-8'}`}>
      {onStaff ? <StaffLogin onReturn={reset} /> : <>
      <nav aria-label="Đường dẫn" className="flex min-h-[51px] items-center gap-2 text-muted">
        <a href="#" className="inline-flex min-h-11 items-center gap-1.5 rounded-lg hover:text-primary" onClick={reset}><Icon name="home" size={16} />Trang chủ</a>
        <Icon name="next" size={14} />
        {detail ? <>
          <a href="#danh-sach" className="inline-flex min-h-11 items-center rounded-lg hover:text-primary">Lớp đang mở</a>
          <Icon name="next" size={14} /><span aria-current="page" className="font-medium text-primary">Chi tiết lớp</span>
        </> : curriculum ? <>
          <a href="#khoa-hoc" className="inline-flex min-h-11 items-center rounded-lg hover:text-primary">Khóa học</a>
          <Icon name="next" size={14} /><span aria-current="page" className="font-medium text-primary">Chi tiết khóa học</span>
        </> : <span aria-current="page" className="font-medium text-primary">{pageName}</span>}
      </nav>
      {detail ? <ClassDetail key={detail.code} course={detail} /> : curriculum ? <CurriculumDetail item={curriculum} classes={similarClasses} emptyPreview={emptyPreview} /> : onCatalog ? <Catalog /> : onLookup ? <TicketLookup /> : <>
      <section className="relative isolate overflow-hidden rounded-lg border border-[#D2E3FA] bg-[#EAF3FF] px-5 py-6 sm:px-8 sm:py-7">
        <HeroArt />
        <div className="relative max-w-[65ch] md:max-w-[59%]">
          <div className="flex items-center gap-2 font-bold tracking-[.11em] text-primary uppercase"><Icon name="book" size={17} /> Anh · Hàn · Trung</div>
          <h1 className="mt-2 text-[34px] leading-tight font-bold tracking-[-.035em] sm:text-[44px]">Lớp đang mở</h1>
          <p className="mt-2 text-base text-muted">Tìm lớp phù hợp với mục tiêu và lịch học của bạn.</p>
        </div>
      </section>

      <section aria-labelledby="filter-title" className="mt-5 rounded-lg border border-line bg-white px-4 py-3.5 sm:px-5">
        <div className="flex items-center gap-2 font-bold"><span className="text-primary"><Icon name="filter" /></span><h2 id="filter-title" className="text-base">Bộ lọc lớp học</h2></div>
        <div className="mt-2.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end lg:gap-4">
          <Filter label="Khóa học" value={course} change={setCourse} options={[[ '', 'Tất cả khóa học' ], ...(['Tiếng Anh', 'Tiếng Hàn', 'Tiếng Trung'].includes(course) ? [[course, course] as [string, string]] : []), ...courses.map(item => [item.code, item.title] as [string, string])]} />
          <Filter label="Thứ" value={day} change={setDay} options={[[ '', 'Tất cả các ngày' ], ...days.map((_, i) => [String(i), i === 6 ? 'Chủ nhật' : `Thứ ${i + 2}`] as [string, string])]} />
          <Filter label="Hình thức" value={format} change={setFormat} options={[[ '', 'Tất cả hình thức' ], ['Tại trung tâm', 'Tại trung tâm'], ['Trực tuyến', 'Trực tuyến']]} />
          <button className={`${textButton} justify-self-start whitespace-nowrap`} onClick={reset}><Icon name="reset" size={17} />Xóa bộ lọc</button>
        </div>
      </section>

      <section id="danh-sach" aria-labelledby="results-title" className="mt-5 scroll-mt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <h2 id="results-title" tabIndex={-1} className="text-[23px] font-bold tracking-[-.02em]">Danh sách lớp học</h2>
          <p className="text-muted" aria-live="polite">Tìm thấy <strong className="text-ink">{filtered.length}</strong> lớp</p>
        </div>
        {filtered.length ? <div className="grid gap-4 md:grid-cols-3 lg:gap-5">
          {filtered.map(item => <CourseCard key={item.code} course={item} />)}
        </div> : <div className="rounded-lg border border-line bg-white px-4 py-8 text-center">
          <h3 className="text-lg font-bold">Không tìm thấy lớp phù hợp</h3><p className="mt-1 mb-2 text-muted">Thử đổi hoặc xóa bộ lọc để xem các lớp khác.</p><button className={textButton} onClick={reset}>Xóa bộ lọc</button>
        </div>}
        {filtered.length > 0 && <nav aria-label="Phân trang lớp học" className="mt-4 flex items-center justify-between gap-2">
          <p className="text-muted">Hiển thị 1–{filtered.length} trong {filtered.length} lớp</p>
          <div className="flex items-center gap-1.5">
            <button disabled aria-label="Trang trước" className="grid size-11 place-items-center rounded-lg border border-line bg-white text-muted disabled:opacity-55"><Icon name="back" size={16} /></button>
            <span aria-current="page" aria-label="Trang 1" className="grid size-11 place-items-center rounded-lg bg-primary font-medium text-white">1</span>
            <button disabled aria-label="Trang sau" className="grid size-11 place-items-center rounded-lg border border-line bg-white text-muted disabled:opacity-55"><Icon name="next" size={16} /></button>
          </div>
        </nav>}
      </section>
      </>}
      </>}
    </main>

    <footer className="border-t border-line bg-white">
      <div className={`${wrap} flex flex-wrap items-center justify-between gap-3 py-4`}>
        <Brand small /><p className="text-muted">© {new Date().getFullYear()} Trung tâm ngoại ngữ</p>
      </div>
    </footer>

  </div>
}
