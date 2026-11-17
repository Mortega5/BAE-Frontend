import { DatePipe } from '@angular/common';
import { inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';

/**
 * The `date` pipe of Angular, which follows the language of the app while it is on screen. Angular's own pipe is pure: it
 * formats again only when its value changes, so a date already shown would keep the weekday and the month of the language
 * the page was opened in. This one is checked every time and formats with the language the app has at that moment
 * (the `LOCALE_ID` of the app is that language). The formats and the arguments are the ones of `date`.
 */
@Pipe({ name: 'localeDate', standalone: true, pure: false })
export class LocaleDatePipe implements PipeTransform {
  private readonly datePipe = new DatePipe(inject(LOCALE_ID));

  transform(value: Date | string | number | null | undefined, format?: string, timezone?: string): string | null {
    return this.datePipe.transform(value as any, format, timezone);
  }
}
