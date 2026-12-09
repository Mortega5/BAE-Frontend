import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { lastValueFrom, map } from 'rxjs';
import { environment } from 'src/environments/environment';
import {LocalStorageService} from "./local-storage.service";

@Injectable({
  providedIn: 'root'
})
export class StatsServiceService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);

  public static BASE_URL: String = environment.BASE_URL;

  getStats() {
    const url = `${StatsServiceService.BASE_URL}/stats`;
    return lastValueFrom(this.http.get<any>(url));
  }
}
