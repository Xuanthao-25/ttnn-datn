import { revealIconsWhenLoaded } from './icon-font';

/** document.fonts giả: tập font có trạng thái và sự kiện loadingdone. */
class FakeFonts extends EventTarget {
  constructor(readonly faces: { family: string; status: string }[]) {
    super();
  }
  [Symbol.iterator]() {
    return this.faces[Symbol.iterator]();
  }
}

function setUp(status: string) {
  const icon = { family: '"Material Symbols Outlined"', status };
  const fonts = new FakeFonts([{ family: 'Roboto', status: 'loaded' }, icon]);
  const root = document.createElement('html');
  revealIconsWhenLoaded(fonts as unknown as FontFaceSet, root);
  return { icon, fonts, ready: () => root.classList.contains('icons-ready') };
}

describe('revealIconsWhenLoaded', () => {
  it('chỉ hiện biểu tượng khi font biểu tượng tải xong, không tính font chữ', () => {
    const { icon, fonts, ready } = setUp('loading');
    fonts.dispatchEvent(new Event('loadingdone')); // Roboto tải xong trước
    expect(ready()).toBe(false);
    icon.status = 'loaded';
    fonts.dispatchEvent(new Event('loadingdone'));
    expect(ready()).toBe(true);
  });

  it('font có sẵn trong bộ nhớ đệm thì hiện ngay', () => {
    expect(setUp('loaded').ready()).toBe(true);
  });

  it('font lỗi thì vẫn ẩn, không hiện thành chữ', () => {
    const { fonts, ready } = setUp('error');
    fonts.dispatchEvent(new Event('loadingdone'));
    expect(ready()).toBe(false);
  });
});
