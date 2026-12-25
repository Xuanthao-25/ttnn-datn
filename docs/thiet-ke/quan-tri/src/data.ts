export const ticketStates = ['Đang giữ chỗ', 'Đã xác nhận', 'Đã hủy', 'Hết hạn']
export const classStates = ['Sắp mở', 'Đang mở', 'Đủ chỗ', 'Đã đóng']
export const date = (offset = 0) => new Date(Date.now() + offset * 86400000).toISOString()
export const fmt = (value: string, time = false) => value ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh', ...(time ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}) }).format(new Date(value)) : '—'
export const money = (v: number) => v.toLocaleString('vi-VN') + ' đ'
export type Ticket = { id: string; name: string; phone: string; email: string; classId: string; source: string; status: string; created: string; expires: string; note: string; reason?: string; confirmed?: string }
export type Slot = { day: string; start: string; end: string }
export type ClassRow = { id: string; course: string; teacher: string; mode: string; campus: string; start: string; capacity: number; base: number; status: string; slots: Slot[] }
export type Student = { id: string; name: string; phone: string; email: string; level: string; goal: string; availability: string; created: string }
export type Course = { id: string; name: string; program: string; level: string; fee: number; sessions: number; minutes: number; description: string; status: string }
export type Teacher = { id: string; name: string; phone: string; email: string; bio: string; languages: string[]; status: string }
export type Catalog = { id: string; code: string; name: string; language: string; type: string; rank: number }
export type Account = { id: string; name: string; email: string; role: string; status: string; created: string }
export const slots = (days = '246', start = '18:00', end = '19:30') => [...days].map(day => ({ day, start, end }))
const classSeed: [string, string, string, string, number, number, string, Slot[]][] = [
  ['HSK1-T246-18', 'ZH-HSK1', 't1', 'Tại trung tâm', 20, 0, 'Đang mở', slots()],
  ['HSK2-T246-18', 'ZH-HSK2', 't2', 'Tại trung tâm', 20, 20, 'Đang mở', slots()],
  ['HSK2-T357-20', 'ZH-HSK2', 't2', 'Tại trung tâm', 20, 5, 'Đang mở', slots('357', '20:00', '21:30')],
  ['TOPIK1-T357-18', 'KO-TOPIK1', 't3', 'Trực tuyến', 20, 7, 'Đang mở', slots('357')],
  ['ENG-A2-T246', 'EN-A2', 't4', 'Tại trung tâm', 18, 0, 'Sắp mở', slots('246', '19:30', '21:00')],
  ['HSK1-CN-09', 'ZH-HSK1', 't1', 'Tại trung tâm', 15, 1, 'Đã đóng', slots('8', '09:00', '10:30')],
]
export const initialClasses = classSeed.map(([id, course, teacher, mode, capacity, base, status, schedule], i): ClassRow => ({ id, course, teacher, mode, capacity, base, status, slots: schedule, campus: mode === 'Tại trung tâm' ? 'Cơ sở Quận 1' : '', start: date(3 + i).slice(0, 10) }))
const names = ['Trần Minh Anh', 'Nguyễn Phương Linh', 'Phạm Gia Huy', 'Võ Thảo Nguyên', 'Lê Hoàng Nam', 'Đặng Khánh Vy', 'Bùi Đức Long', 'Hoàng Ngọc Mai', 'Đỗ Quốc Bảo', 'Ngô Anh Thư', 'Phan Hải Yến', 'Vũ Minh Khang']
const records = [
  ['GC-261225-A7K2', 0, 0, 0, 0], ['GC-261224-B3M8', 1, 3, 1, 1], ['GC-261223-C5N1', 2, 1, 0, 1],
  ['GC-261222-D2P6', 3, 2, 1, 2], ['GC-261218-J9K0', 4, 0, 1, 3], ['GC-261217-F6R3', 5, 3, 0, 0],
  ['GC-261216-G1T9', 6, 0, 0, 2], ['GC-261215-H2X7', 7, 5, 1, 3], ['GC-261214-T3D7', 8, 3, 0, 1],
  ['GC-261213-K8V2', 9, 2, 1, 0], ['GC-261212-V4C3', 10, 2, 1, 3], ['GC-261211-P9W4', 11, 5, 0, 2],
] as const
export const initialStudents = names.map((name, i): Student => ({ id: `s${i}`, name, phone: `09012345${String(67 + i)}`, email: `${['minhanh','phuonglinh','giahuy','thaonguyen','hoangnam','khanhvy','duclong','ngocmai','quocbao','anhthu','haiyen','minhkhang'][i]}@email.vn`, level: i % 3 === 0 ? 'Mới bắt đầu' : 'Sơ cấp', goal: 'Luyện giao tiếp và củng cố nền tảng.', availability: 'Buổi tối', created: date(-14 - i) }))
export const initialTickets = records.map(([id, i, c, source, s], n): Ticket => ({ id, ...{ name: names[i], phone: initialStudents[i].phone, email: initialStudents[i].email }, classId: initialClasses[c].id, source: source ? 'AI tư vấn' : 'Nhân viên', status: ticketStates[s], created: date(s === 0 ? -n / 15 : -3 - n), expires: date(s === 0 ? 2 - n / 15 : -1 - n), note: '', reason: s === 2 ? 'Học viên thay đổi lịch học.' : undefined, confirmed: s === 1 ? date(-2 - n) : undefined }))
const catalog = (id: string, code: string, name: string, language = '', type = '', rank = 1): Catalog => ({ id, code, name, language, type, rank })
export const initialCatalog = [
  [catalog('zh', 'ZH', 'Tiếng Trung'), catalog('ko', 'KO', 'Tiếng Hàn'), catalog('en', 'EN', 'Tiếng Anh')],
  [catalog('p1', '', 'Luyện thi HSK', 'zh', 'Luyện thi'), catalog('p2', '', 'Tiếng Hàn giao tiếp', 'ko', 'Giao tiếp'), catalog('p3', '', 'Tiếng Anh giao tiếp', 'en', 'Giao tiếp')],
  [catalog('l1', 'HSK1', 'HSK 1', 'zh'), catalog('l2', 'HSK2', 'HSK 2', 'zh', '', 2), catalog('l3', 'TOPIK1', 'Cấp 1', 'ko'), catalog('l4', 'A2', 'A2', 'en', '', 2)],
]
export const initialCourses: Course[] = [
  { id: 'ZH-HSK1', name: 'Luyện thi HSK 1', program: 'p1', level: 'l1', fee: 3500000, sessions: 24, minutes: 90, description: 'Nền tảng tiếng Trung và luyện thi HSK 1.', status: 'Đang hiện' },
  { id: 'ZH-HSK2', name: 'Luyện thi HSK 2', program: 'p1', level: 'l2', fee: 4200000, sessions: 28, minutes: 90, description: '', status: 'Đang hiện' },
  { id: 'KO-TOPIK1', name: 'Tiếng Hàn giao tiếp cấp 1', program: 'p2', level: 'l3', fee: 3900000, sessions: 24, minutes: 90, description: '', status: 'Đang hiện' },
  { id: 'EN-A2', name: 'Tiếng Anh giao tiếp A2', program: 'p3', level: 'l4', fee: 4500000, sessions: 30, minutes: 90, description: '', status: 'Đang hiện' },
]
export const initialTeachers: Teacher[] = ['Nguyễn Thu Hà', 'Lý Thu Trang', 'Kim Min-ji', 'Trần Hoàng Yến'].map((name, i) => ({ id: `t${i + 1}`, name, phone: `091200100${i + 1}`, email: `giaovien${i + 1}@lingua.vn`, bio: '', languages: [['zh'], ['zh'], ['ko'], ['en']][i], status: 'Đang hoạt động' }))
export const initialAccounts: Account[] = [{ id: 'admin', name: 'Nguyễn Minh Tâm', email: 'tam.nguyen@lingua.vn', role: 'Quản trị viên', status: 'Hoạt động', created: date(-90) }, { id: 'staff', name: 'Lê Thu Hương', email: 'huong.le@lingua.vn', role: 'Nhân viên', status: 'Hoạt động', created: date(-76) }, { id: 'staff2', name: 'Phạm Quốc An', email: 'an.pham@lingua.vn', role: 'Nhân viên', status: 'Đã khóa', created: date(-40) }]
