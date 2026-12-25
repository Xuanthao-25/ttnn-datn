import { Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

/** Trang cha hiện trên đường dẫn, đặt ở data.parent của route chi tiết. */
export interface ParentCrumb {
  label: string;
  link: string;
}

export const APP_NAME = 'Trung tâm ngoại ngữ';

/** Đặt tiêu đề tab, và giữ tên trang hiện tại để layout hiện trên đường dẫn. */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly _current = signal('');
  readonly current = this._current.asReadonly();
  private readonly _parent = signal<ParentCrumb | null>(null);
  readonly parent = this._parent.asReadonly();

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const title = this.buildTitle(snapshot) ?? '';
    this._current.set(title);
    let route = snapshot.root;
    while (route.firstChild) route = route.firstChild;
    this._parent.set(route.data['parent'] ?? null);
    this.title.setTitle(title ? `${title} | ${APP_NAME}` : APP_NAME);
  }
}
