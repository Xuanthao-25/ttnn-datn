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
