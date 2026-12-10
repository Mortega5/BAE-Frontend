import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { finalize, lastValueFrom, Observable, shareReplay } from 'rxjs';
import { environment } from 'src/environments/environment';
import { LocalStorageService } from "./local-storage.service";
import { LoginInfo } from '../models/interfaces';

/** What the proxy answers to `/logintoken`. */
export interface LoginTokenResponse {
  id: string;
  username: string;
  email: string;
  accessToken: string;
  expire: number;
  partyId: string;
  roles: LoginInfo['roles'];
  organizations: LoginInfo['organizations'];
}

@Injectable({
  providedIn: 'root'
})
export class LoginServiceService {
  private http = inject(HttpClient);
  private localStorage = inject(LocalStorageService);

  public static BASE_URL: string = environment.BASE_URL;

  private loginRequest$: Observable<LoginTokenResponse> | null = null;

  getLogin(token: string) {
    // Share the in-flight request instead of firing a duplicate one if a
    // call is already pending; the cache is cleared once it settles.
    if (!this.loginRequest$) {
      const url = `${LoginServiceService.BASE_URL}/logintoken`;

      let header = {}

      // Adding the local token options for reading the profile
      // from session when the portal is served from proxy nodejs
      if (token != 'local') {
        header = {
          headers: new HttpHeaders()
            .set('Authorization', `Bearer ` + token)
        }
      }

      this.loginRequest$ = this.http.get<LoginTokenResponse>(url, header).pipe(
        shareReplay(1),
        finalize(() => { this.loginRequest$ = null; })
      );
    }

    return lastValueFrom(this.loginRequest$);
  }

  doLogin() {
    const url = `${LoginServiceService.BASE_URL}/login`;
    console.log('-- login --')
    this.http
      .get<unknown>(url, { observe: "response" })
      .subscribe({
        next: (v) => console.log(v),
        error: (e) => console.error(e),
        complete: () => console.info('complete')
      })

  }

  logout() {
    const url = `${LoginServiceService.BASE_URL}/logout`;
    console.log('-- logout --')
    return lastValueFrom(this.http.get<unknown>(url));
  }
}
