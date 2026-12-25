const ICON_FONT = 'Material Symbols Outlined';

/**
 * Gắn lớp icons-ready vào thẻ html khi font biểu tượng đã tải xong; trước đó styles.scss ẩn biểu tượng.
 * Không dùng fonts.load(), vì ở bản build file CSS tải sau nên lúc này trang có thể chưa biết font.
 */
export function revealIconsWhenLoaded(
  fonts: FontFaceSet = document.fonts,
  root: HTMLElement = document.documentElement,
): void {
  const check = () => {
    // Vài trình duyệt để tên font trong dấu nháy
    const loaded = [...fonts].some((f) => f.family.includes(ICON_FONT) && f.status === 'loaded');
    if (!loaded) return;
    root.classList.add('icons-ready');
    fonts.removeEventListener('loadingdone', check);
  };
  fonts.addEventListener('loadingdone', check);
  check();
}
