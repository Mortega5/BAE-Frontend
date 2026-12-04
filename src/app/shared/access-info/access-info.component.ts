import { Component, inject, Input, ChangeDetectionStrategy } from '@angular/core';
import { TranslateModule } from '@ngx-translate/core';
import { NotificationService } from 'src/app/services/notification.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { SoldAccess } from './sold-access';

/** Where the buyer reads what the product sells (a dataset or an API): its address, to open or copy, and the operations of
 * an API. Until the purchase is active the address does not work yet, so it is not shown. */
@Component({
    selector: 'app-access-info',
    imports: [TranslateModule, ButtonComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    @if (access) {
    <section class="flex flex-col gap-3" data-cy="accessInfo">
      <h3 class="text-xl font-bold text-content">{{ 'PRODUCT_INVENTORY._access' | translate }}</h3>
      @if (!active) {
      <p class="text-sm text-content-muted" data-cy="accessPending">{{ 'PRODUCT_INVENTORY._access_pending' | translate }}</p>
      } @else {
      <div>
        <span class="mb-1 block text-sm text-content-muted">{{ (access.kind === 'api' ? 'PRODUCT_DETAILS._api_address' : 'PRODUCT_DETAILS._dataset_address') | translate }}</span>
        <div class="flex items-center gap-1">
          <a [href]="access.url" target="_blank" rel="noopener noreferrer" data-cy="accessAddress"
            class="break-all text-base font-semibold text-primary-100 hover:underline dark:text-primary-50">{{ access.url }}</a>
          <app-button type="button" variant="link" size="sm" prefixIcon="copy" class="shrink-0" dataCy="copyAccessAddress"
            [attr.aria-label]="'PRODUCT_DETAILS._copy_dataset_address' | translate"
            [attr.title]="'PRODUCT_DETAILS._copy_dataset_address' | translate" (click)="copy()" />
        </div>
      </div>
      @if (access.operations.length > 0) {
      <div>
        <span class="mb-1 block text-sm text-content-muted">{{ 'PRODUCT_DETAILS._api_operations' | translate }}</span>
        <ul class="flex flex-col gap-1" data-cy="accessOperations">
          @for (operation of access.operations; track operation.id) {
          <li class="flex items-baseline gap-2 text-sm">
            <span class="shrink-0 rounded border border-line bg-surface-muted px-1.5 py-0.5 text-xs uppercase text-primary-100 dark:text-primary-50">{{ 'API_ACCESS._action_' + operation.action | translate }}</span>
            <span class="break-all font-mono text-content">{{ operation.path }}</span>
            @if (operation.description) {
            <span class="text-content-muted">{{ operation.description }}</span>
            }
          </li>
          }
        </ul>
      </div>
      }
      }
    </section>
    }
  `
})
export class AccessInfoComponent {
  private readonly notificationService = inject(NotificationService);

  @Input() access: SoldAccess | null = null;
  /** The purchase is active: its access policy is installed, so the address answers. */
  @Input() active = false;

  async copy(): Promise<void> {
    if (!this.access) return;
    try {
      await navigator.clipboard.writeText(this.access.url);
      this.notificationService.showSuccess('PRODUCT_DETAILS._dataset_address_copied');
    } catch {
      this.notificationService.showError('PRODUCT_DETAILS._dataset_address_copy_error');
    }
  }
}
