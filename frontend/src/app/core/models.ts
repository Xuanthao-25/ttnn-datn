// Kiểu dữ liệu theo docs/openapi.yaml
export type Role = 'ADMIN' | 'STAFF';

export interface Account {
  id: number;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface LoginResponse {
  accessToken: string;
  expiresIn: number;
  account: Account;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
}

export interface Page<T> {
  items: T[];
  meta: PageMeta;
}

/** weekday: 2 đến 8, 8 là Chủ nhật. Giờ dạng HH:mm. */
export interface Schedule {
  weekday: number;
  startTime: string;
  endTime: string;
}

export type ClassStatus = 'UPCOMING' | 'OPEN' | 'CLOSED';
export type RegistrationStatus = 'HOLD' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';
export type ClassMode = 'OFFLINE' | 'ONLINE';
export type ProgramType = 'COMMUNICATION' | 'EXAM_PREP' | 'BUSINESS' | 'KIDS' | 'INTERPRETING';

export interface Language {
  id: number;
  code: string;
  name: string;
}

export interface Program {
  id: number;
  languageId: number;
  name: string;
  type: ProgramType;
}

export interface Level {
  id: number;
  languageId: number;
  code: string;
  name: string;
  rankOrder: number;
}

export interface Course {
  id: number;
  programId: number;
  levelId: number;
  code: string;
  name: string;
  tuitionFee: number;
  totalSessions: number;
  sessionMinutes: number;
  description: string | null;
  isActive: boolean;
}

/** Lớp ở trang quản trị (API-17). isFull do Backend suy ra từ số chỗ. */
export interface ClassItem {
  id: number;
  courseId: number;
  teacherId: number | null;
  code: string;
  mode: ClassMode;
  campus: string | null;
  startDate: string;
  maxStudents: number;
  status: ClassStatus;
  isFull: boolean;
  occupiedSeats: number;
  availableSeats: number;
  schedules: Schedule[];
}

export interface Student {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
  declaredLevelId: number | null;
  goal: string | null;
  availabilityNote: string | null;
  createdAt: string;
}

/** API-14 */
export interface Teacher {
  id: number;
  fullName: string;
  phone: string | null;
  email: string | null;
  bio: string | null;
  isActive: boolean;
  languageIds: number[];
}

export type RegistrationSource = 'AGENT' | 'STAFF';

/** Phiếu giữ chỗ (API-33 đến API-37). Phiếu quá hạn được Backend trả là EXPIRED. */
export interface Registration {
  id: number;
  code: string;
  studentId: number;
  classId: number;
  classCode: string;
  source: RegistrationSource;
  status: RegistrationStatus;
  contactFullName: string;
  contactEmail: string | null;
  holdAt: string;
  expiresAt: string;
  confirmedAt: string | null;
  confirmedBy: number | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  conversationId: number | null;
  note: string | null;
}

/** Hồ sơ học viên kèm lịch sử phiếu (API-24). */
export interface StudentProfile extends Student {
  registrations: Registration[];
}

/** Cấu hình hệ thống (API-44, API-45). value luôn là chuỗi. */
export interface Setting {
  key: string;
  value: string;
  description: string | null;
}

/** API-46. expiredRate từ 0 đến 1. */
export interface StatsOverview {
  registrationsByStatus: Partial<Record<RegistrationStatus, number>>;
  fullClasses: number;
  expiredRate: number;
  handedOffConversations: number;
}

/** Lớp ở trang công khai (API-29, API-30): luôn đang OPEN, không có courseId. */
export interface PublicClass {
  id: number;
  code: string;
  courseName: string;
  teacherName: string;
  mode: ClassMode;
  campus: string | null;
  startDate: string;
  tuitionFee: number;
  availableSeats: number;
  schedules: Schedule[];
}

/** API-31 */
export interface EligibilityResult {
  eligible: boolean;
  reasonCode?: 'CLASS_NOT_OPEN' | 'CLASS_FULL' | 'DUPLICATE_REGISTRATION';
  availableSeats?: number;
  holdHours?: number;
  alternatives?: { id: number; code: string; availableSeats: number }[];
}

/** API-32. className là mã lớp. */
export interface LookupResult {
  code: string;
  status: RegistrationStatus;
  className: string;
  expiresAt: string;
  maskedPhone: string;
}
