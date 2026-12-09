
import { Component, ChangeDetectorRef, ElementRef, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, SimpleChanges, ChangeDetectionStrategy, inject } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { faEye, faPenToSquare, faRocketLaunch, faTrash } from '@fortawesome/pro-solid-svg-icons';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from '../button/button.component';
import { ConfirmModalComponent } from '../confirm-modal/confirm-modal.component';
import { placeFixedMenu } from '../dropdown-panel/fixed-menu-placement';
import { DropdownPanelComponent } from '../dropdown-panel/dropdown-panel.component';

/** An action of the menu that the caller adds to the ones it has (duplicate, switch off…): it only says which was chosen (`extra`). */
export interface LifecycleExtraAction {
  id: string;
  /** i18n key of its text. */
  label: string;
  icon: IconDefinition;
  dataCy?: string;
  disabled?: boolean;
}

/** The publish and delete actions of an item open in a dock, for the actions slot of its header: a Publish button and, behind an overflow
 * menu so that deleting is not one stray click away, Delete, both asking for confirmation first. It only asks and tells (`publish`, `delete`);
 * what they do is the dock's. The texts are the ones of the edit page of the item: `textKey` is its namespace, which has `_publish`, `_delete`
 * and `_publish_confirm_title`/`_message` and `_delete_confirm_title`/`_message`. */
@Component({
    selector: 'app-lifecycle-actions',
    imports: [RouterLink, TranslatePipe, FaIconComponent, ButtonComponent, ConfirmModalComponent, DropdownPanelComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    @if (canPublish || canDelete || editPath || extraActions.length > 0) {
      <div class="flex items-center gap-1">
        @if (canPublish && !compact) {
          <app-button variant="primary" size="sm" prefixIcon="rocket-launch" dataCy="publishAction"
            [disabled]="busy" (click)="showPublishConfirm = true">
            {{ textKey + '._publish' | translate }}
          </app-button>
        }

        @if (canDelete || editPath || extraActions.length > 0 || (compact && canPublish)) {
          <div class="relative">
            <app-button variant="ghost" size="sm" prefixIcon="ellipsis-vertical" dataCy="actionsMenu"
              [disabled]="busy" [attr.aria-label]="'OFFERINGS._more_actions' | translate"
              [attr.aria-expanded]="menuOpen" aria-haspopup="menu" (click)="toggleMenu($event)" />
            @if (menuOpen) {
              <!-- In a table the menu is fixed to the window, since the table scrolls and would cut off an absolute one -->
              <app-dropdown-panel class="z-[56] w-44" [class.absolute]="!compact" [class.right-0]="!compact" [class.top-full]="!compact"
                [class.mt-2]="!compact" [class.fixed]="compact" [style.top.px]="compact ? menuTop : null"
                [style.bottom.px]="compact ? menuBottom : null" [style.right.px]="compact ? menuRight : null" role="menu">
              @if (compact && canPublish) {
                <button type="button" role="menuitem" data-cy="publishMenuAction" [disabled]="busy" (click)="menuOpen = false; showPublishConfirm = true"
                  class="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-content disabled:opacity-50">
                  <fa-icon [icon]="faPublish" aria-hidden="true"></fa-icon>
                  <span>{{ textKey + '._publish' | translate }}</span>
                </button>
              }
              @if (editPath) {
                <a role="menuitem" data-cy="editAction" [routerLink]="editPath" target="_blank" rel="noopener" (click)="closeMenuAfterLink()"
                  class="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-content">
                  <fa-icon [icon]="editLabel ? faView : faEdit" aria-hidden="true"></fa-icon>
                  <span>{{ (editLabel ?? 'OFFERINGS._detail_open') | translate }}</span>
                </a>
              }
              @for (action of extraActions; track action.id) {
                <button type="button" role="menuitem" [attr.data-cy]="action.dataCy ?? 'extraAction-' + action.id"
                  [disabled]="busy || action.disabled" (click)="menuOpen = false; extra.emit(action.id)"
                  class="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-content disabled:opacity-50">
                  <fa-icon [icon]="action.icon" aria-hidden="true"></fa-icon>
                  <span>{{ action.label | translate }}</span>
                </button>
              }
              @if ((editPath || extraActions.length > 0 || (compact && canPublish)) && canDelete) {
                <div role="separator" class="my-1 border-t border-line"></div>
              }
              @if (canDelete) {
                <button type="button" role="menuitem" data-cy="deleteAction"
                  class="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-danger" (click)="askDelete()">
                  <fa-icon [icon]="faTrash" aria-hidden="true"></fa-icon>
                  <span>{{ textKey + '._delete' | translate }}</span>
                </button>
              }
              </app-dropdown-panel>
            }
          </div>
        }
      </div>

      <app-confirm-modal [visible]="showDeleteConfirm" [title]="textKey + '._delete_confirm_title'"
        [message]="deleteMessage ?? (textKey + '._delete_confirm_message')" [confirmLabel]="textKey + '._delete'"
        cancelLabel="CONFIRM_MODAL._cancel" confirmVariant="danger" [confirmDisabled]="deleteDisabled"
        (resolved)="onDeleteResolved($event)" (closed)="showDeleteConfirm = false" />

      <app-confirm-modal [visible]="showPublishConfirm" [title]="textKey + '._publish_confirm_title'"
        [message]="textKey + '._publish_confirm_message'" [confirmLabel]="textKey + '._publish'"
        cancelLabel="CONFIRM_MODAL._cancel" confirmVariant="primary" (resolved)="onPublishResolved($event)"
        (closed)="showPublishConfirm = false" />
    }
  `
})
export class LifecycleActionsComponent implements OnChanges, OnDestroy {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private cdr = inject(ChangeDetectorRef);

  /** The namespace of the texts (the one of the edit page of the item). */
  @Input({ required: true }) textKey = '';
  /** The item shown; the menu and the confirmations close when it changes. */
  @Input() itemId?: string;
  /** The route of the edit page of the item: the menu gets an Edit entry that opens it in a new tab. */
  @Input() editPath?: string;
  /** The text of that entry when it is not "Edit": an item that cannot be changed is only "View"-ed, though the entry opens the same page. A key. */
  @Input() editLabel?: string;
  @Input() canPublish = false;
  /** Only the three dots menu, with the publish action inside it too, for a row of a table: no button beside it, and the menu is fixed to the window. */
  @Input() compact = false;
  @Input() canDelete = false;
  /** An action is under way. */
  @Input() busy = false;
  /** A message for the delete confirmation instead of the generic one (a key, or a text already translated). */
  @Input() deleteMessage?: string;
  /** Holds the delete confirmation back, for the items that have to be checked before they can be deleted. */
  @Input() deleteDisabled = false;
  /** What else the menu offers, between Edit and Delete. */
  @Input() extraActions: LifecycleExtraAction[] = [];
  /** An extra action was chosen: its id. */
  @Output() extra = new EventEmitter<string>();
  /** Publishing was confirmed. */
  @Output() publish = new EventEmitter<void>();
  /** Deleting was confirmed. */
  @Output() delete = new EventEmitter<void>();
  /** The delete confirmation was opened, for whoever has to check something to say whether it can go ahead. */
  @Output() deleteOpened = new EventEmitter<void>();

  showPublishConfirm = false;
  showDeleteConfirm = false;
  menuOpen = false;
  protected readonly faTrash = faTrash;
  protected readonly faEdit = faPenToSquare;
  protected readonly faView = faEye;
  protected readonly faPublish = faRocketLaunch;
  protected menuTop: number | null = null;
  protected menuBottom: number | null = null;
  protected menuRight = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['itemId']) {
      this.menuOpen = false;
      this.showPublishConfirm = false;
      this.showDeleteConfirm = false;
    }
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
    // A native listener: Angular does not know it ran
    this.cdr.markForCheck();
    document.removeEventListener('scroll', this.closeOnScroll, true);
  };

  ngOnDestroy(): void {
    document.removeEventListener('scroll', this.closeOnScroll, true);
  }

  /** The link must still be in the page when the click ends, or the browser does not follow it: the menu closes a tick later. */
  protected closeMenuAfterLink() {
    setTimeout(() => {
      this.menuOpen = false;
      this.cdr.markForCheck();
    });
  }

  askDelete() {
    this.menuOpen = false;
    this.showDeleteConfirm = true;
    this.deleteOpened.emit();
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

  onPublishResolved(confirmed: boolean) {
    this.showPublishConfirm = false;
    if (confirmed) this.publish.emit();
  }

  onDeleteResolved(confirmed: boolean) {
    this.showDeleteConfirm = false;
    if (confirmed) this.delete.emit();
  }
}
