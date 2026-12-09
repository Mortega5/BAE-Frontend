import { Component, Input, OnDestroy, ChangeDetectionStrategy, inject, signal } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faCopy } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { NotificationService } from 'src/app/services/notification.service';

/** Icon-only "copy to clipboard" button, as small as the text next to it, meant to go in front of an id
 * (or any value the user may need to paste) that the page shows under a friendlier name. The icon turns
 * into a check for a moment once copied. */
@Component({
    selector: 'app-copy-button',
    imports: [FaIconComponent, TranslatePipe],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
    <button type="button" class="inline-flex shrink-0 items-center text-xs leading-none"
      [class]="copied() ? 'text-success' : 'text-content-muted hover:text-content'"
      [attr.aria-label]="(copied() ? 'COPY_BUTTON._copied' : 'COPY_BUTTON._copy') | translate"
      [attr.title]="(copied() ? 'COPY_BUTTON._copied' : 'COPY_BUTTON._copy') | translate"
      (click)="copy($event)">
      <fa-icon [icon]="copied() ? faCheck : faCopy"></fa-icon>
    </button>
  `
})
export class CopyButtonComponent implements OnDestroy {
  private notifications = inject(NotificationService);

  /** The text that goes to the clipboard. */
  @Input({ required: true }) value = '';

  protected readonly faCopy = faCopy;
  protected readonly faCheck = faCheck;
  /** A signal: it is set after the clipboard answers and cleared by a timer. */
  protected readonly copied = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected async copy(event: Event): Promise<void> {
    // Usually sits inside a clickable row or link: copying must not trigger it.
    event.stopPropagation();
    event.preventDefault();
    try {
      await navigator.clipboard.writeText(this.value);
      this.copied.set(true);
      this.notifications.showSuccess('COPY_BUTTON._copied_notification');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.copied.set(false), 1500);
    } catch {
      this.notifications.showError('COPY_BUTTON._error');
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }
}
