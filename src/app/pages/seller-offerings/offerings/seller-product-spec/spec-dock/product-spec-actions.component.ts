
import { Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, SimpleChanges, ChangeDetectionStrategy, inject, ChangeDetectorRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faPenToSquare, faRocketLaunch, faTrash } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { lastValueFrom } from 'rxjs';
import type { ProductSpecification } from 'src/app/models/tmf/product-catalog';
import { errorDetail } from '../spec-error';
import { NotificationService } from 'src/app/services/notification.service';
import { ProductSpecServiceService } from 'src/app/services/product-spec-service.service';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { ConfirmModalComponent } from 'src/app/shared/confirm-modal/confirm-modal.component';
import { placeFixedMenu } from 'src/app/shared/dropdown-panel/fixed-menu-placement';
import { DropdownPanelComponent } from 'src/app/shared/dropdown-panel/dropdown-panel.component';

/** What can be done to the product specification open in the dock of its list: publish it (a draft) and delete it, behind an overflow
 * menu so that deleting is not one stray click away. Meant for the actions slot of the dock header. */
@Component({
    selector: 'app-product-spec-actions',
    imports: [RouterLink, TranslatePipe, FaIconComponent, ButtonComponent, ConfirmModalComponent, DropdownPanelComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    @if (spec) {
      <div class="flex items-center gap-1">
        @if (isDraft && !compact) {
          <app-button variant="primary" size="sm" prefixIcon="rocket-launch" dataCy="publishSpecAction"
            [disabled]="acting" (click)="showPublishConfirm = true">
            {{ 'UPDATE_PROD_SPEC._publish' | translate }}
          </app-button>
        }

        @if (compact || isDraft || isPublished) {
          <div class="relative">
            <app-button variant="ghost" size="sm" prefixIcon="ellipsis-vertical" dataCy="specActionsMenu"
              [disabled]="acting" [attr.aria-label]="'OFFERINGS._more_actions' | translate"
              [attr.aria-expanded]="menuOpen" aria-haspopup="menu" (click)="toggleMenu($event)" />
            @if (menuOpen) {
              <!-- In a table the menu is fixed to the window, since the table scrolls and would cut off an absolute one -->
              <app-dropdown-panel class="z-[56] w-44" [class.absolute]="!compact" [class.right-0]="!compact" [class.top-full]="!compact"
                [class.mt-2]="!compact" [class.fixed]="compact" [style.top.px]="compact ? menuTop : null"
                [style.bottom.px]="compact ? menuBottom : null" [style.right.px]="compact ? menuRight : null" role="menu">
                @if (compact && isDraft) {
                  <button type="button" role="menuitem" data-cy="publishSpecMenuAction" (click)="menuOpen = false; showPublishConfirm = true"
                    class="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-content">
                    <fa-icon [icon]="faPublish" aria-hidden="true"></fa-icon>
                    <span>{{ 'UPDATE_PROD_SPEC._publish' | translate }}</span>
                  </button>
                }
                <a role="menuitem" data-cy="editSpecAction" [routerLink]="editPath" target="_blank" rel="noopener" (click)="menuOpen = false"
                  class="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-content">
                  <fa-icon [icon]="faEdit" aria-hidden="true"></fa-icon>
                  <span>{{ 'OFFERINGS._detail_open' | translate }}</span>
                </a>
                @if (isDraft || isPublished) {
                  <div role="separator" class="my-1 border-t border-line"></div>
                  <button type="button" role="menuitem" data-cy="deleteSpecAction"
                    class="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-danger" (click)="askDelete()">
                    <fa-icon [icon]="faTrash" aria-hidden="true"></fa-icon>
                    <span>{{ 'UPDATE_PROD_SPEC._delete' | translate }}</span>
                  </button>
                }
              </app-dropdown-panel>
            }
          </div>
        }
      </div>

      <app-confirm-modal [visible]="showDeleteConfirm" [title]="'UPDATE_PROD_SPEC._delete_confirm_title'"
        message="UPDATE_PROD_SPEC._delete_confirm_message" confirmLabel="UPDATE_PROD_SPEC._delete"
        cancelLabel="CONFIRM_MODAL._cancel" confirmVariant="danger" (resolved)="onDeleteResolved($event)"
        (closed)="showDeleteConfirm = false" />

      <app-confirm-modal [visible]="showPublishConfirm" [title]="'UPDATE_PROD_SPEC._publish_confirm_title'"
        message="UPDATE_PROD_SPEC._publish_confirm_message" confirmLabel="UPDATE_PROD_SPEC._publish"
        cancelLabel="CONFIRM_MODAL._cancel" confirmVariant="primary" (resolved)="onPublishResolved($event)"
        (closed)="showPublishConfirm = false" />
    }
  `
})
export class ProductSpecActionsComponent implements OnChanges, OnDestroy {
  private specs = inject(ProductSpecServiceService);
  private notifications = inject(NotificationService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private cdr = inject(ChangeDetectorRef);

  @Input() spec: ProductSpecification | null | undefined;
  /** The route of the edit page of the specification, which the menu opens in a new tab. */
  @Input() editPath = '';
  /** Only the three dots menu, with the publish action inside it too, for a row of a table: no button beside it, and the menu is fixed to the window. */
  @Input() compact = false;
  /** The specification was published or deleted from here: the list has to reload and the dock to close. */
  @Output() changed = new EventEmitter<'published' | 'deleted'>();

  acting = false;
  showPublishConfirm = false;
  showDeleteConfirm = false;
  menuOpen = false;
  protected readonly faTrash = faTrash;
  protected readonly faEdit = faPenToSquare;
  protected readonly faPublish = faRocketLaunch;
  protected menuTop: number | null = null;
  protected menuBottom: number | null = null;
  protected menuRight = 0;

  get isDraft(): boolean {
    return this.spec?.lifecycleStatus === 'Active';
  }

  get isPublished(): boolean {
    return this.spec?.lifecycleStatus === 'Launched';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['spec']) return;
    this.menuOpen = false;
    this.showPublishConfirm = false;
    this.showDeleteConfirm = false;
  }

  toggleMenu(event: Event) {
    // In a table the click has to reach the other menus, which close when it does
    if (!this.compact) event.stopPropagation();
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen && this.compact) {
      const place = placeFixedMenu(event.currentTarget as HTMLElement);
      this.menuTop = place.top;
      this.menuBottom = place.bottom;
      this.menuRight = place.right;
      document.addEventListener('scroll', this.closeOnScroll, true);
    }
  }

  /** A fixed menu would stay behind when the table scrolls under it. */
  private readonly closeOnScroll = (): void => {
    this.menuOpen = false;
    document.removeEventListener('scroll', this.closeOnScroll, true);
    // A listener added by hand, not one of the template: nothing marks this view
    this.cdr.markForCheck();
  };

  ngOnDestroy(): void {
    document.removeEventListener('scroll', this.closeOnScroll, true);
  }

  askDelete() {
    this.menuOpen = false;
    this.showDeleteConfirm = true;
  }

  /** Escape closes the menu (the dock leaves it that Escape). */
  @HostListener('document:keydown.escape')
  protected onEscape() {
    this.menuOpen = false;
  }

  /** A click anywhere else closes the menu. */
  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: Event) {
    if (this.menuOpen && !this.host.nativeElement.contains(event.target as Node)) this.menuOpen = false;
  }

  async onPublishResolved(confirmed: boolean) {
    this.showPublishConfirm = false;
    if (!confirmed || !this.spec) return;
    this.acting = true;
    try {
      await lastValueFrom(this.specs.updateProdSpec({ lifecycleStatus: 'Launched' }, this.spec.id!));
      this.notifications.showSuccess('UPDATE_PROD_SPEC._publish_success');
      this.changed.emit('published');
    } catch (error) {
      console.error('There was an error while publishing the product specification!', error);
      this.notifications.showError('UPDATE_PROD_SPEC._publish_error', { details: errorDetail(error) });
    } finally {
      this.acting = false;
      // After an await, outside any event of this view
      this.cdr.markForCheck();
    }
  }

  async onDeleteResolved(confirmed: boolean) {
    this.showDeleteConfirm = false;
    if (!confirmed || !this.spec) return;
    this.acting = true;
    try {
      await lastValueFrom(this.specs.deleteProdSpec(this.spec.id!));
      this.notifications.showSuccess('UPDATE_PROD_SPEC._delete_success');
      this.changed.emit('deleted');
    } catch (error) {
      console.error('There was an error while deleting the product specification!', error);
      this.notifications.showError('UPDATE_PROD_SPEC._delete_error', { details: errorDetail(error) });
    } finally {
      this.acting = false;
      // After an await, outside any event of this view
      this.cdr.markForCheck();
    }
  }
}
