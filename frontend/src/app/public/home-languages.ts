import { Component, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { ApiService } from '../core/api.service';
import { Language } from '../core/models';
import { EmptyState } from '../shared/empty-state';
import { Loading } from '../shared/loading';
import { LanguageCard } from './language-card';

/** Ngôn ngữ đào tạo (API-07). */
@Component({
  selector: 'app-home-languages',
  imports: [EmptyState, LanguageCard, Loading, MatButton],
  template: `
    <section aria-labelledby="languages-title">
      <div class="results-head">
        <h2 id="languages-title">Ngôn ngữ đào tạo</h2>
        <p>Chọn ngôn ngữ để xem các khóa học.</p>
      </div>
      @if (languages.hasValue()) {
        <div class="grid">
          @for (language of languages.value(); track language.id) {
            <app-language-card [language]="language" />
          }
        </div>
        @if (!languages.value().length) {
          <app-empty-state icon="translate" heading="Chưa có ngôn ngữ đào tạo" />
        }
      } @else if (languages.error(); as error) {
        <app-empty-state
          icon="error"
          heading="Không tải được danh sách ngôn ngữ"
          [message]="error.message"
        >
          <button matButton="outlined" type="button" (click)="languages.reload()">Thử lại</button>
        </app-empty-state>
      } @else {
        <app-loading />
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
    }
  `,
})
export class HomeLanguages {
  private readonly api = inject(ApiService);
  protected readonly languages = rxResource({
    stream: () => this.api.get<Language[]>('/languages'),
  });
}
