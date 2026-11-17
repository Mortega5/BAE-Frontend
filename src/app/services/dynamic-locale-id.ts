import { LocaleService } from './locale.service';

/** The locale Angular formats dates, numbers and currencies with, for each language of the app. The data of every locale
 * but the default one (`en-US`) must be registered (`registerLocaleData`) for it to be found. */
const LOCALE_OF_LANG: Record<string, string> = { en: 'en-US', es: 'es' };

export function localeOfLang(lang: string): string {
  return LOCALE_OF_LANG[lang] ?? LOCALE_OF_LANG['en'];
}

/**
 * The `LOCALE_ID` of the app: not a fixed text but the language the user has chosen, read every time Angular asks for the
 * locale. A pipe like `date` keeps this object and formats with whatever language is active when it runs, so the weekdays
 * and months of every date follow the language without changing a template. What Angular needs from a locale is to turn it
 * to lower case, which is the only thing that is answered here besides the text itself.
 */
export class DynamicLocaleId extends String {
  constructor(private readonly localeService: LocaleService) {
    super('');
  }

  private current(): string {
    return localeOfLang(this.localeService.currentLang);
  }

  override toString(): string {
    return this.current();
  }

  override valueOf(): string {
    return this.current();
  }

  override toLowerCase(): string {
    return this.current().toLowerCase();
  }
}
