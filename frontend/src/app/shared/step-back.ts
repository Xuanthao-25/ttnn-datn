import { ResourceRef, effect } from '@angular/core';
import { Page } from '../core/models';

/** Trang đang xem không còn dòng nào (vừa xử lý dòng cuối) thì lùi về trang cuối còn dữ liệu. */
export function stepBackWhenEmpty<T>(
  resource: ResourceRef<Page<T> | undefined>,
  goToPage: (page: number) => void,
): void {
  effect(() => {
    if (!resource.hasValue()) return;
    const { items, meta } = resource.value()!;
    if (!items.length && meta.total) goToPage(Math.ceil(meta.total / meta.limit));
  });
}
