import { Injectable, inject } from '@angular/core';
import { CanActivate, Router } from '@angular/router';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})

export class quoteGuardGuard implements CanActivate {
  private router = inject(Router);


  canActivate(): boolean {
    if (!environment.QUOTES_ENABLED) {
      this.router.navigate(['/']);  // redirect somewhere safe
      return false;
    }
    return true;
  }
}
