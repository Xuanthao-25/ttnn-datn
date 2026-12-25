import { Pipe, PipeTransform } from '@angular/core';
import { ClassMode, ProgramType } from '../core/models';

export const MODE_LABELS: Record<ClassMode, string> = {
  OFFLINE: 'Tại trung tâm',
  ONLINE: 'Trực tuyến',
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
