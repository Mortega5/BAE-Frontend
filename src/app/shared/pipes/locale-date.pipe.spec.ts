import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { Component, LOCALE_ID, ChangeDetectionStrategy } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DynamicLocaleId } from 'src/app/services/dynamic-locale-id';
import { LocaleService } from 'src/app/services/locale.service';
import { LocaleDatePipe } from './locale-date.pipe';

@Component({
    imports: [LocaleDatePipe],
    changeDetection: ChangeDetectionStrategy.Eager,
    template: `<p data-cy="date">{{ date | localeDate:'EEEE, dd/MM/yy' }}</p>`
})
class HostComponent {
  // A Tuesday
  date = new Date(2026, 10, 17, 10, 52);
}

describe('LocaleDatePipe', () => {
  let lang = 'en';

  beforeAll(() => registerLocaleData(localeEs));

  beforeEach(() => {
    lang = 'en';
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [{ provide: LOCALE_ID, useFactory: () => new DynamicLocaleId({ get currentLang() { return lang; } } as LocaleService) }],
    });
  });

  it('changes a date that is already on screen when the language changes', () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const text = () => fixture.nativeElement.querySelector('[data-cy="date"]').textContent;
    expect(text()).toBe('Tuesday, 17/11/26');

    lang = 'es';
    // The language lives outside the component tree, so mark the (zoneless) host dirty as a real app event would
    fixture.componentRef.changeDetectorRef.markForCheck();
    fixture.detectChanges();

    expect(text()).toBe('martes, 17/11/26');
  });

  it('has the arguments of the date pipe, and nothing for no date', () => {
    const pipe = TestBed.runInInjectionContext(() => new LocaleDatePipe());

    expect(pipe.transform(new Date(2026, 10, 17, 10, 52), 'dd/MM/yyyy HH:mm')).toBe('17/11/2026 10:52');
    expect(pipe.transform(null, 'dd/MM/yyyy')).toBeNull();
    expect(pipe.transform(undefined)).toBeNull();
  });
});
