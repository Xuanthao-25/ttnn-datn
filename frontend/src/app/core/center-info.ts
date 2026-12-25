export interface CenterInfo {
  name: string;
  description: string;
  address: string;
  phone: string;
  email: string;
  workingHours: string;
}

/**
 * Thông tin trung tâm, dùng chung cho đầu trang, chân trang, trang chủ và tiêu đề tab.
 * Sửa trực tiếp ở đây. Trường nào để trống ('') thì không hiện.
 */
export const CENTER_INFO: CenterInfo = {
  name: 'Trung tâm ngoại ngữ',
  description:
    'Khóa học tiếng Anh, tiếng Hàn và tiếng Trung, từ giao tiếp đến luyện thi chứng chỉ.',
  address: '',
  phone: '',
  email: '',
  workingHours: '',
};

export interface ContactItem {
  icon: string;
  label: string;
  value: string;
  href?: string;
}

/** Các cách liên hệ đã được điền. */
export function contactItems(info: CenterInfo): ContactItem[] {
  const items: ContactItem[] = [
    { icon: 'location_on', label: 'Địa chỉ', value: info.address },
    {
      icon: 'call',
      label: 'Điện thoại',
      value: info.phone,
      href: `tel:${info.phone.replace(/[^\d+]/g, '')}`,
    },
    { icon: 'mail', label: 'Email', value: info.email, href: `mailto:${info.email.trim()}` },
    { icon: 'schedule', label: 'Giờ làm việc', value: info.workingHours },
  ];
  return items.filter((item) => item.value.trim());
}
