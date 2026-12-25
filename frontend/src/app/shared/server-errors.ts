import { FormGroup } from '@angular/forms';
import { ApiError } from '../core/api-error';

/**
 * Gắn lỗi của Backend vào đúng ô nhập theo error.fields, dạng { server: thông báo }.
 * messages: thông báo riêng theo mã lỗi, thay cho thông báo chung của Backend.
 * Trả về thông báo cần hiện chung cho cả form khi lỗi không thuộc ô nào.
 */
export function showServerErrors(
  form: FormGroup,
  error: ApiError,
  messages: Record<string, string> = {},
): string {
  const message = messages[error.code] ?? error.message;
  // "schedules.0.endTime" thuộc nhóm schedules
  const controls = error.fields.map((field) => form.get(field.split('.')[0])).filter((c) => !!c);
  for (const control of controls) {
    control.setErrors({ server: message });
    control.markAsTouched();
  }
  return controls.length ? '' : message;
}

/**
 * Bỏ lỗi Backend của lần gửi trước. Gọi khi form thay đổi (trùng lịch có thể hết nhờ sửa ô khác)
 * và trước khi gửi lại.
 */
export function clearServerErrors(form: FormGroup): void {
  for (const control of Object.values(form.controls)) {
    if (control.hasError('server')) control.updateValueAndValidity({ emitEvent: false });
  }
  form.updateValueAndValidity({ emitEvent: false });
}
