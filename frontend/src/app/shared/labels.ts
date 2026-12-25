import { formatDate } from '@angular/common';
import { Pipe, PipeTransform } from '@angular/core';
import { ClassMode, ProgramType, RegistrationSource, Role } from '../core/models';

export const MODE_LABELS: Record<ClassMode, string> = {
  OFFLINE: 'Tại trung tâm',
  ONLINE: 'Trực tuyến',
};

export const ROLE_LABELS: Record<Role, string> = {
  STAFF: 'Nhân viên',
  ADMIN: 'Quản trị viên',
};

export const SOURCE_LABELS: Record<RegistrationSource, string> = {
  STAFF: 'Nhân viên',
  AGENT: 'AI tư vấn',
};

export const PROGRAM_TYPE_LABELS: Record<ProgramType, string> = {
  COMMUNICATION: 'Giao tiếp',
  EXAM_PREP: 'Luyện thi',
  BUSINESS: 'Thương mại',
  KIDS: 'Thiếu nhi',
  INTERPRETING: 'Biên phiên dịch',
};

/** 3500000 thành "3.500.000 đ". */
@Pipe({ name: 'vnd' })
export class VndPipe implements PipeTransform {
  transform(amount: number): string {
    return `${amount.toLocaleString('vi-VN')} đ`;
  }
}

/** Ngày và giờ theo múi giờ Việt Nam, dạng 27/12/2026 09:22. */
@Pipe({ name: 'vnTime' })
export class VnTimePipe implements PipeTransform {
  transform(iso: string): string {
    return formatDate(iso, 'dd/MM/yyyy HH:mm', 'en-US', '+0700');
  }
}
