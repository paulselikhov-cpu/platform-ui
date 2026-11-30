import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/backend-services/base/auth.service';
import { Router } from '@angular/router';
import { environment } from '../../environments/environment';

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = auth.getToken();
  const isApiRequest = /^\/api(?:\/|$)/.test(req.url);

  if (environment.mobile && isApiRequest && !environment.apiBaseUrl) {
    const error = new Error('Set apiBaseUrl in environment.mobile.ts before building the mobile app.');
    console.error(error);
    return throwError(() => error);
  }

  const apiReq = isApiRequest && environment.apiBaseUrl
    ? req.clone({ url: new URL(req.url, environment.apiBaseUrl).toString() })
    : req;

  const authReq = token
    ? apiReq.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : apiReq;

  return next(authReq).pipe(
    catchError(error => {
      if (error.status === 401) { // || error.status === 403
        auth.clearSession();
        router.navigate(['/login']);
      }
      return throwError(() => error);
    })
  );
};
