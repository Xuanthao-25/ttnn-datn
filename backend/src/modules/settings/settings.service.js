import { BusinessError } from '../../common/errors.js';
import * as repo from './settings.repository.js';

/** Quy tắc riêng của từng khóa cấu hình. Giá trị luôn là chuỗi, theo đặc tả và cột value trong CSDL. */
const RULES = {
  // Khớp với giới hạn khi tạo phiếu (holdHours trong registrations.repository.js), BR-06
  hold_hours: {
    isValid: (value) => /^[1-9]\d{0,2}$/.test(value) && Number(value) <= 168,
    message: 'Thời hạn giữ chỗ phải là số nguyên từ 1 đến 168 giờ',
  },
};

const toSettingDto = ({ key, value, description }) => ({ key, value, description });

/** API-44 */
export const list = async () => (await repo.list()).map(toSettingDto);

/** API-45: chỉ đổi khóa đã có, không tạo khóa mới. Thời hạn mới chỉ áp dụng cho phiếu tạo sau đó. */
export async function update(key, value) {
  const rule = Object.hasOwn(RULES, key) ? RULES[key] : null;
  if (rule && !rule.isValid(value)) throw new BusinessError('VALIDATION_ERROR', rule.message, { fields: ['value'] });
  const row = await repo.updateValue(key, value);
  if (!row) throw new BusinessError('NOT_FOUND', 'Không tìm thấy cấu hình');
  return toSettingDto(row);
}
