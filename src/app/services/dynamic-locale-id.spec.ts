import { DatePipe, registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { DynamicLocaleId, localeOfLang } from './dynamic-locale-id';
import { LocaleService } from './locale.service';

describe('DynamicLocaleId', () => {
  // A Tuesday
  const DATE = new Date(2026, 10, 17, 10, 52);
  let lang = 'en';
  let pipe: DatePipe;

  beforeAll(() => registerLocaleData(localeEs));

  beforeEach(() => {
    lang = 'en';
    TestBed.configureTestingModule({
      imports: [],
      providers: [provideTranslateService(), { provide: LOCALE_ID, useFactory: () => new DynamicLocaleId({ get currentLang() { return lang; } } as LocaleService) }],
    });
    // The same way a `date` pipe gets it from the injector
    pipe = new DatePipe(TestBed.inject(LOCALE_ID));
  });

  it('formats the dates in the language the app has now, without making a new pipe', () => {
    expect(pipe.transform(DATE, 'EEEE, dd/MM/yy')).toBe('Tuesday, 17/11/26');

    lang = 'es';

    expect(pipe.transform(DATE, 'EEEE, dd/MM/yy')).toBe('martes, 17/11/26');
    expect(pipe.transform(DATE, 'MMMM')).toBe('noviembre');
  });

  it('keeps the numeric formats the same in every language', () => {
    const english = pipe.transform(DATE, 'dd/MM/yyyy HH:mm');
    lang = 'es';

    expect(pipe.transform(DATE, 'dd/MM/yyyy HH:mm')).toBe(english!);
  });

  it('is the locale of the language when it is read as a text', () => {
    lang = 'es';
    const locale = TestBed.inject(LOCALE_ID);

    expect(`${locale}`).toBe('es');
    expect(String(locale)).toBe('es');
  });

  it('falls back to English for a language it has no locale for', () => {
    expect(localeOfLang('fr')).toBe('en-US');
    expect(localeOfLang('es')).toBe('es');
  });
});
