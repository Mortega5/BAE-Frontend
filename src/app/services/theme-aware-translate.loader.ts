import { HttpClient } from '@angular/common/http';
import { TranslateLoader, TranslationObject } from '@ngx-translate/core';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, filter, map, shareReplay, switchMap, take } from 'rxjs/operators';
import { ThemeService } from './theme.service';

export class ThemeAwareTranslateLoader implements TranslateLoader {

  private cache = new Map<string, Observable<TranslationObject>>();

  constructor(
    private http: HttpClient,
    private themeService: ThemeService
  ) {}

  public getTranslation(lang: string): Observable<TranslationObject> {
    return this.themeService.currentTheme$.pipe(
      filter(theme => theme !== null),
      take(1),
      switchMap(theme => {
        const themeName = theme?.name;
        const cacheKey = themeName ? `${lang}-${themeName}` : lang;

        if (this.cache.has(cacheKey)) {
          return this.cache.get(cacheKey)!;
        }

        const common$ = this.http.get<TranslationObject>(`assets/i18n/${lang}.json`);
        const translation$ = themeName
          ? forkJoin([
              common$,
              this.http.get<TranslationObject>(`assets/i18n/themes/${lang}-${themeName}.json`).pipe(catchError(() => of({} as TranslationObject)))
            ]).pipe(map(([common, theme]) => this.deepMerge(common, theme)))
          : common$;

        const cached$ = translation$.pipe(shareReplay(1));
        this.cache.set(cacheKey, cached$);
        return cached$;
      })
    );
  }

  private deepMerge(target: TranslationObject, source: TranslationObject): TranslationObject {
    const output: TranslationObject = { ...target };
    for (const key of Object.keys(source)) {
      const sourceValue = source[key];
      const targetValue = target?.[key];
      output[key] = this.isObject(sourceValue) && this.isObject(targetValue)
        ? this.deepMerge(targetValue, sourceValue)
        : sourceValue;
    }
    return output;
  }

  private isObject(value: unknown): value is TranslationObject {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
}
