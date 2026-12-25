import { Injectable, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

export const APP_NAME = 'Trung tâm ngoại ngữ';

/** Đặt tiêu đề tab, và giữ tên trang hiện tại để layout hiện trên đường dẫn. */
@Injectable({ providedIn: 'root' })
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly _current = signal('');
  readonly current = this._current.asReadonly();

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const title = this.buildTitle(snapshot) ?? '';
    this._current.set(title);
    this.title.setTitle(title ? `${title} | ${APP_NAME}` : APP_NAME);
  }
}
