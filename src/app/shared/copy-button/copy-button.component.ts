import { Component, Input, OnDestroy, ChangeDetectionStrategy } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCheck, faCopy } from '@fortawesome/pro-solid-svg-icons';
import { TranslateModule } from '@ngx-translate/core';
import { NotificationService } from 'src/app/services/notification.service';

/** Icon-only "copy to clipboard" button, as small as the text next to it, meant to go in front of an id
 * (or any value the user may need to paste) that the page shows under a friendlier name. The icon turns
 * into a check for a moment once copied. */
@Component({
    selector: 'app-copy-button',
    imports: [FaIconComponent, TranslateModule],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <button type="button" class="inline-flex shrink-0 items-center text-xs leading-none"
      [class]="copied ? 'text-success' : 'text-content-muted hover:text-content'"
      [attr.aria-label]="(copied ? 'COPY_BUTTON._copied' : 'COPY_BUTTON._copy') | translate"
      [attr.title]="(copied ? 'COPY_BUTTON._copied' : 'COPY_BUTTON._copy') | translate"
      (click)="copy($event)">
      <fa-icon [icon]="copied ? faCheck : faCopy"></fa-icon>
    </button>
  `
})
export class CopyButtonComponent implements OnDestroy {
  /** The text that goes to the clipboard. */
  @Input({ required: true }) value = '';

  protected readonly faCopy = faCopy;
  protected readonly faCheck = faCheck;
  protected copied = false;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private notifications: NotificationService) { }

  protected async copy(event: Event): Promise<void> {
    // Usually sits inside a clickable row or link: copying must not trigger it.
    event.stopPropagation();
    event.preventDefault();
    try {
      await navigator.clipboard.writeText(this.value);
      this.copied = true;
      this.notifications.showSuccess('COPY_BUTTON._copied_notification');
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.copied = false, 1500);
    } catch {
      this.notifications.showError('COPY_BUTTON._error');
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }
}
