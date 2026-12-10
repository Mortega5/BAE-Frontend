import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import {LocalStorageService} from "./local-storage.service";

@Injectable({
  providedIn: 'root'
})
export class FeedbackServiceService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);

  public static BASE_URL: string = environment.BASE_URL;

  sendFeedback(feedback: Record<string, unknown>) {
    const url = `${FeedbackServiceService.BASE_URL}/feedback`;
    return this.http.post<unknown>(url, feedback);
  }
}
