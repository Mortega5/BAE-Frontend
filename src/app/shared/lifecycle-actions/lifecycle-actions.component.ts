import { CommonModule } from '@angular/common';
import { Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faPenToSquare, faTrash } from '@fortawesome/pro-solid-svg-icons';
import { RouterLink } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { ButtonComponent } from '../button/button.component';
import { ConfirmModalComponent } from '../confirm-modal/confirm-modal.component';
import { DropdownPanelComponent } from '../dropdown-panel/dropdown-panel.component';

/** The publish and delete actions of an item open in a dock, for the actions slot of its header: a Publish button and, behind an overflow
 * menu so that deleting is not one stray click away, Delete, both asking for confirmation first. It only asks and tells (`publish`, `delete`);
 * what they do is the dock's. The texts are the ones of the edit page of the item: `textKey` is its namespace, which has `_publish`, `_delete`
 * and `_publish_confirm_title`/`_message` and `_delete_confirm_title`/`_message`. */
@Component({
  selector: 'app-lifecycle-actions',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslateModule, FaIconComponent, ButtonComponent, ConfirmModalComponent, DropdownPanelComponent],
  template: `
    @if (canPublish || canDelete || editPath) {
      <div class="flex items-center gap-1">
        @if (canPublish) {
          <app-button variant="primary" size="sm" prefixIcon="rocket-launch" dataCy="publishAction"
            [disabled]="busy" (click)="showPublishConfirm = true">
            {{ textKey + '._publish' | translate }}
          </app-button>
        }

        @if (canDelete || editPath) {
          <div class="relative">
            <app-button variant="ghost" size="sm" prefixIcon="ellipsis-vertical" dataCy="actionsMenu"
              [disabled]="busy" [attr.aria-label]="'OFFERINGS._more_actions' | translate"
              [attr.aria-expanded]="menuOpen" aria-haspopup="menu" (click)="toggleMenu($event)" />
            @if (menuOpen) {
              <app-dropdown-panel class="absolute right-0 top-full z-50 mt-2 w-44" role="menu">
              @if (editPath) {
                <a role="menuitem" data-cy="editAction" [routerLink]="editPath" target="_blank" rel="noopener" (click)="menuOpen = false"
                  class="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-content">
                  <fa-icon [icon]="faEdit" aria-hidden="true"></fa-icon>
                  <span>{{ 'OFFERINGS._detail_open' | translate }}</span>
                </a>
              }
              @if (editPath && canDelete) {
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
  `,
})
export class LifecycleActionsComponent implements OnChanges {
  /** The namespace of the texts (the one of the edit page of the item). */
  @Input({ required: true }) textKey = '';
  /** The item shown; the menu and the confirmations close when it changes. */
  @Input() itemId?: string;
  /** The route of the edit page of the item: the menu gets an Edit entry that opens it in a new tab. */
  @Input() editPath?: string;
  @Input() canPublish = false;
  @Input() canDelete = false;
  /** An action is under way. */
  @Input() busy = false;
  /** A message for the delete confirmation instead of the generic one (a key, or a text already translated). */
  @Input() deleteMessage?: string;
  /** Holds the delete confirmation back, for the items that have to be checked before they can be deleted. */
  @Input() deleteDisabled = false;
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

  constructor(private host: ElementRef<HTMLElement>) { }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['itemId']) {
      this.menuOpen = false;
      this.showPublishConfirm = false;
      this.showDeleteConfirm = false;
    }
  }

  toggleMenu(event: Event) {
    event.stopPropagation();
    this.menuOpen = !this.menuOpen;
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
