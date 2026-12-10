import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, EventEmitter, HostListener, inject, Input, OnDestroy, Output } from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faTrash } from '@fortawesome/pro-solid-svg-icons';
import { TranslatePipe } from '@ngx-translate/core';
import { ButtonComponent } from 'src/app/shared/button/button.component';
import { DropdownPanelComponent } from 'src/app/shared/dropdown-panel/dropdown-panel.component';
import { placeFixedMenu } from 'src/app/shared/dropdown-panel/fixed-menu-placement';

/** The three dots of a row of the table of plugins: the menu with what can be done to the plugin, which is to remove it. */
@Component({
  selector: 'admin-plugin-actions',
  standalone: true,
  imports: [TranslatePipe, FaIconComponent, ButtonComponent, DropdownPanelComponent],
  templateUrl: './plugin-actions.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PluginActionsComponent implements OnDestroy {
  @Input() disabled = false;
  @Output() delete = new EventEmitter<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly cdr = inject(ChangeDetectorRef);

  menuOpen = false;
  protected menuTop: number | null = null;
  protected menuBottom: number | null = null;
  protected menuRight = 0;
  protected readonly faTrash = faTrash;

  toggleMenu(event: Event): void {
    this.menuOpen = !this.menuOpen;
    if (this.menuOpen) {
      // The table scrolls and would cut off a menu that is not fixed to the window
      const place = placeFixedMenu(event.currentTarget as HTMLElement);
      this.menuTop = place.top;
      this.menuBottom = place.bottom;
      this.menuRight = place.right;
      document.addEventListener('scroll', this.closeOnScroll, true);
    } else {
      this.stopWatchingScroll();
    }
  }

  askDelete(): void {
    this.close();
    this.delete.emit();
  }

  /** A fixed menu would stay behind when the table scrolls under it. */
  private readonly closeOnScroll = (): void => {
    this.close();
    this.cdr.markForCheck();
  };

  private close(): void {
    this.menuOpen = false;
    this.stopWatchingScroll();
  }

  private stopWatchingScroll(): void {
    document.removeEventListener('scroll', this.closeOnScroll, true);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.close();
  }

  /** A click anywhere else closes the menu. */
  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: Event): void {
    if (this.menuOpen && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  ngOnDestroy(): void {
    this.stopWatchingScroll();
  }
}
