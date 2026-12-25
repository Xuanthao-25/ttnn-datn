import { ValidatorFn } from '@angular/forms';

/** Bỏ khoảng trắng, dấu chấm và gạch ngang người dùng gõ thêm. */
export const cleanPhone = (value: string) => value.replace(/[\s.-]/g, '');

/** Dạng Backend lưu: +84912345678 thành 0912345678. */
export const localPhone = (value: string) => cleanPhone(value).replace(/^\+84/, '0');

/** Giá trị sau khi chuẩn hóa phải khớp mẫu. */
export const matches =
  (pattern: RegExp, normalize: (value: string) => string): ValidatorFn =>
  (control) =>
    pattern.test(normalize(control.value)) ? null : { format: true };

export const phoneValidator = matches(/^(0|\+84)\d{9}$/, cleanPhone);

export const trim = (value: string) => value.trim();

/** Tên người: 2 đến 100 ký tự. */
export const fullNameValidator = matches(/^.{2,100}$/, trim);

export const emailValidator = matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, trim);
export const optionalEmailValidator = matches(/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, trim);

/** Chuỗi bắt buộc, tính độ dài sau khi bỏ khoảng trắng hai đầu. */
export const requiredText = (max: number) => matches(new RegExp(`^.{1,${max}}$`), trim);

export const optionalPhoneValidator = matches(/^$|^(0|\+84)\d{9}$/, cleanPhone);
