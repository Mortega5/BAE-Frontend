import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { lastValueFrom, map } from 'rxjs';
import { environment } from 'src/environments/environment';
import {LocalStorageService} from "./local-storage.service";

@Injectable({
  providedIn: 'root'
})
export class FeedbackServiceService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);

  public static BASE_URL: string = environment.BASE_URL;

  sendFeedback(feedback:any) {
    const url = `${FeedbackServiceService.BASE_URL}/feedback`;
    return this.http.post<any>(url, feedback);
  }
}
