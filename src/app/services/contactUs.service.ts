import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { delay, Observable, of } from 'rxjs';
import { environment } from 'src/environments/environment';
import { IContactUs } from '../pages/contact-us/contact-us-form.component';

export interface ISendEmail {
  form: IContactUs
}


@Injectable({
  providedIn: 'root'
})
export class ContactUsService {
  private http = inject(HttpClient);

  protected BASE_URL = environment.BASE_URL;

  sendEmail(form: IContactUs): Observable<ISendEmail> {
    return this.http.post<ISendEmail>(`${this.BASE_URL}/contact-us`, form);
  }
}
