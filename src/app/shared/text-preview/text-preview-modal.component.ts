import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ModalComponent } from 'src/app/shared/modal/modal.component';
import { formatBytes, TextPreview } from './text-preview';

/** The start of a text file, raw, in a modal. Whoever opens it reads the file and passes what it got (or that it is still
 * reading, or why it could not): the modal only shows it, and says when the file goes on past what is shown. */
@Component({
    selector: 'app-text-preview-modal',
    imports: [TranslateModule, ButtonComponent, ModalComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <app-modal [visible]="visible" width="max-w-4xl" (closed)="closed.emit()">
      <div appCardHeader class="flex items-center justify-between gap-3">
        <h3 class="text-xl font-bold text-content break-all" data-cy="textPreviewTitle">{{ title }}</h3>
        <app-button type="button" variant="ghost" size="sm" prefixIcon="xmark" (click)="closed.emit()" />
      </div>
      @if (loading) {
      <p class="text-sm text-content-muted" data-cy="textPreviewLoading">{{ 'FORMS.TEXT_PREVIEW._loading' | translate }}</p>
      } @else if (errorKey) {
      <p class="text-sm text-danger" data-cy="textPreviewError">{{ errorKey | translate }}</p>
      } @else if (preview) {
      @if (preview.truncated) {
      <p class="text-sm text-content-muted mb-2" data-cy="textPreviewTruncated">
        {{ 'FORMS.TEXT_PREVIEW._truncated' | translate: { shown: format(preview.shownBytes), total: format(preview.totalBytes) } }}
      </p>
      }
      <pre class="max-h-[60vh] overflow-auto rounded-lg border border-line bg-surface-muted p-3 text-xs text-content font-mono whitespace-pre"
        data-cy="textPreviewContent">{{ preview.text }}</pre>
      }
      <div appCardFooter class="flex justify-end gap-2">
        @if (downloadable) {
        <app-button type="button" variant="primary" prefixIcon="download" dataCy="textPreviewDownload" [disabled]="downloading" (click)="download.emit()">
          {{ 'FORMS.TEXT_PREVIEW._download' | translate }}
        </app-button>
        }
        <app-button type="button" variant="ghost" dataCy="textPreviewClose" (click)="closed.emit()">
          {{ 'FORMS.TEXT_PREVIEW._close' | translate }}
        </app-button>
      </div>
    </app-modal>
  `
})
export class TextPreviewModalComponent {
  @Input() visible = false;
  @Input() title = '';
  @Input() preview: TextPreview | null = null;
  @Input() loading = false;
  /** Translation key of why the preview could not be read */
  @Input() errorKey: string | null = null;
  /** Shows a button to get the whole file; the caller does it when `download` is emitted */
  @Input() downloadable = false;
  @Input() downloading = false;
  @Output() closed = new EventEmitter<void>();
  @Output() download = new EventEmitter<void>();

  format = formatBytes;
}
