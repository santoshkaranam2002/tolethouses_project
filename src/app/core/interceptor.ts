import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { ApiError } from './services/api.service';
import { AuthService } from './services/auth.service';

function readable(err: HttpErrorResponse, body: any): ApiError {
  let message = 'Something went wrong. Please try again.';
  if (err.status === 0) message = 'Can’t reach the server. Check your connection and try again.';
  else if (typeof body?.Result === 'string') message = body.Result;
  else if (err.status === 413) message = 'The upload is too large.';
  else if (err.status === 429) message = 'Too many attempts. Please wait a moment and try again.';
  else if (err.status >= 500) message = 'The server had a problem. Please try again in a moment.';
  return new ApiError(message, err.status);
}

/** Adds the bearer token and turns every transport/HTTP failure into a readable ApiError. */
export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  // The customer's agreement link is public: never send (or expire) a staff login because of it.
  const isPublic = req.url.includes('/agreement_public');
  const token = isPublic ? null : auth.token();
  const authed = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(authed).pipe(catchError((err: HttpErrorResponse) => {
    if (err.status === 401 && token) auth.expire();
    // File downloads ask for a Blob, so an error message arrives as a Blob of JSON — read it.
    if (err.error instanceof Blob) {
      return from(err.error.text()).pipe(
        switchMap(text => { let body: any = null; try { body = JSON.parse(text); } catch { /* not JSON */ } return throwError(() => readable(err, body)); }),
        catchError(e => throwError(() => e instanceof ApiError ? e : readable(err, null))));
    }
    return throwError(() => readable(err, err.error));
  }));
};
