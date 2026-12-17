import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { EmptyStateComponent } from './empty-state.component';

@Component({
    imports: [EmptyStateComponent],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `
    <app-empty-state heading="LIST._empty" [description]="description()">
      @if (withAction()) { <button class="cta">Go</button> }
    </app-empty-state>`
})
class HostComponent {
  description = signal<string | undefined>('LIST._empty_desc');
  withAction = signal(true);
}

describe('EmptyStateComponent', () => {
  let fixture: ComponentFixture<HostComponent>;
  const el = (selector: string) => fixture.nativeElement.querySelector(selector) as HTMLElement | null;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
    providers: [provideTranslateService()]
}).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('should render the heading, description and projected actions', () => {
    expect(el('.app-empty-state__title')?.textContent).toContain('LIST._empty');
    expect(el('.app-empty-state__description')?.textContent).toContain('LIST._empty_desc');
    expect(el('.app-empty-state__actions .cta')).not.toBeNull();
  });

  it('should omit the description when none is given', () => {
    fixture.componentInstance.description.set(undefined);
    fixture.detectChanges();
    expect(el('.app-empty-state__description')).toBeNull();
  });
});
