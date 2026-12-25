import { Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { CENTER_INFO } from './center-info';

/** Trang cha hiện trên đường dẫn, đặt ở data.parent của route chi tiết. */
export interface ParentCrumb {
  label: string;
  link: string;
}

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
    this.title.setTitle(title ? `${title} | ${CENTER_INFO.name}` : CENTER_INFO.name);
  }
}
