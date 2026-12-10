import { Component, OnDestroy, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { EventMessageService } from 'src/app/services/event-message.service';
import { LocalStorageService } from 'src/app/services/local-storage.service';
import { UserInfoComponent } from '../user-info/user-info.component';
import { OrgInfoComponent } from '../org-info/org-info.component';

@Component({
    selector: 'app-profile-general',
    templateUrl: './profile-general.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UserInfoComponent, OrgInfoComponent]
})
export class ProfileGeneralComponent implements OnInit, OnDestroy {
  private localStorage = inject(LocalStorageService);
  private eventMessage = inject(EventMessageService);
  private cdr = inject(ChangeDetectorRef);

  loggedAsUser = true;

  private destroy$ = new Subject<void>();

  ngOnInit() {
    this.refreshLoggedAsUser();

    this.eventMessage.messages$
      .pipe(takeUntil(this.destroy$))
      .subscribe(ev => {
        if (ev.type === 'ChangedSession') {
          this.refreshLoggedAsUser();
        }
      });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private refreshLoggedAsUser() {
    const aux = this.localStorage.getValidLoginInfo();
    if (aux) {
      this.loggedAsUser = aux.logged_as == aux.id;
      this.cdr.markForCheck();
    }
  }
}
