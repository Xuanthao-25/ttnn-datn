import { Component, computed, inject, signal } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { catalogResource } from '../core/catalog';
import { Language, Level, Program } from '../core/models';
import { DIALOG_SIZE } from '../shared/dialog-frame';
import { EmptyState } from '../shared/empty-state';
import { PROGRAM_TYPE_LABELS } from '../shared/labels';
import { Loading } from '../shared/loading';
import { PageHeader } from '../shared/page-header';
import {
  CATALOG_LABELS,
  CatalogForm,
  CatalogFormData,
  CatalogItem,
  CatalogKind,
} from './catalog-form';

/** Danh mục ngôn ngữ, chương trình, trình độ (API-07 đến API-09), chỉ QTV. */
@Component({
  selector: 'app-catalog-page',
  imports: [EmptyState, Loading, MatButton, MatIcon, MatIconButton, MatTabsModule, PageHeader],
  template: `
    <app-page-header
      heading="Danh mục"
      description="Quản lý ngôn ngữ, chương trình và trình độ đào tạo."
    />
    <section class="card">
      <nav mat-tab-nav-bar aria-label="Danh mục" mat-stretch-tabs="false" [tabPanel]="panel">
        @for (tab of tabs; track tab) {
          <button mat-tab-link type="button" [active]="kind() === tab" (click)="kind.set(tab)">
            {{ labels[tab] }}
          </button>
        }
      </nav>
      <mat-tab-nav-panel #panel>
        <div class="head">
          <h2>{{ labels[kind()] }}</h2>
          <button
            matButton="filled"
            type="button"
            [disabled]="!catalog.hasValue()"
            (click)="edit()"
          >
            <mat-icon>add</mat-icon>Thêm {{ labels[kind()].toLowerCase() }}
          </button>
        </div>
        @if (catalog.hasValue()) {
          @if (rows().length) {
            <table class="data-table">
              <thead>
                <tr>
                  @if (kind() !== 'programs') {
                    <th scope="col">Mã</th>
                  }
                  <th scope="col">Tên</th>
                  @if (kind() !== 'languages') {
                    <th scope="col">Ngôn ngữ</th>
                  }
                  @if (kind() === 'programs') {
                    <th scope="col">Loại</th>
                  }
                  @if (kind() === 'levels') {
                    <th scope="col">Thứ tự</th>
                  }
                  <th scope="col">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.item.id) {
                  <tr>
                    @if (row.code) {
                      <td data-label="Mã">
                        <span>{{ row.code }}</span>
                      </td>
                    }
                    <td data-label="Tên">
                      <span>{{ row.item.name }}</span>
                    </td>
                    @if (row.language) {
                      <td data-label="Ngôn ngữ">
                        <span class="muted">{{ row.language }}</span>
                      </td>
                    }
                    @if (row.type) {
                      <td data-label="Loại">
                        <span class="muted">{{ row.type }}</span>
                      </td>
                    }
                    @if (row.rank) {
                      <td data-label="Thứ tự">
                        <span class="muted">{{ row.rank }}</span>
                      </td>
                    }
                    <td data-label="Thao tác">
                      <button
                        matIconButton
                        type="button"
                        class="edit"
                        title="Sửa"
                        [attr.aria-label]="'Sửa ' + row.item.name"
                        (click)="edit(row.item)"
                      >
                        <mat-icon>edit</mat-icon>
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p class="empty">Chưa có {{ labels[kind()].toLowerCase() }} nào.</p>
          }
        } @else if (catalog.error(); as err) {
          <app-empty-state icon="error" heading="Không tải được danh mục" [message]="err.message">
            <button matButton="outlined" type="button" (click)="catalog.reload()">Thử lại</button>
          </app-empty-state>
        } @else {
          <app-loading />
        }
      </mat-tab-nav-panel>
    </section>
  `,
  styles: `
    section {
      overflow: hidden;
    }
    .head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px;
    }
    h2 {
      font-size: 18px;
      font-weight: 700;
    }
    .empty {
      padding: 16px 20px;
      border-top: 1px solid var(--app-line);
      color: var(--app-muted);
    }
    .edit {
      margin-left: -10px;
      color: var(--app-primary);
    }
    app-empty-state {
      border: 0;
    }
    @media (min-width: 640px) {
      .head {
        padding-inline: 20px;
      }
    }
  `,
})
export class CatalogPage {
  private readonly dialog = inject(MatDialog);

  protected readonly tabs: CatalogKind[] = ['languages', 'programs', 'levels'];
  protected readonly labels = CATALOG_LABELS;
  protected readonly kind = signal<CatalogKind>('languages');
  protected readonly catalog = catalogResource();

  protected readonly rows = computed(() => {
    if (!this.catalog.hasValue()) return [];
    const catalog = this.catalog.value();
    const items: CatalogItem[] = catalog[this.kind()];
    return items.map((item) => {
      const { code, languageId, type, rankOrder } = item as Partial<Language & Program & Level>;
      return {
        item,
        code,
        language: languageId && (catalog.languages.find((l) => l.id === languageId)?.name ?? '—'),
        type: type && PROGRAM_TYPE_LABELS[type],
        rank: rankOrder,
      };
    });
  });

  /** Không truyền mục thì là thêm mới. */
  protected edit(item?: CatalogItem): void {
    this.dialog
      .open<CatalogForm, CatalogFormData, CatalogItem>(CatalogForm, {
        ...DIALOG_SIZE,
        data: { kind: this.kind(), item, languages: this.catalog.value()!.languages },
      })
      .afterClosed()
      .subscribe((saved) => saved && this.catalog.reload());
  }
}
