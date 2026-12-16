import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './services/auth.service';

/** Admin console: only a signed-in admin gets in. */
export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService), router = inject(Router);
  if (!auth.loggedIn()) return router.createUrlTree(['/login'], { queryParams: { role: 'admin' } });
  return auth.isAdmin() ? true : router.createUrlTree([auth.homeUrl()]);
};

/** Agent area: only a signed-in agent gets in (an admin is sent back to the admin console). */
export const agentGuard: CanActivateFn = () => {
  const auth = inject(AuthService), router = inject(Router);
  if (!auth.loggedIn()) return router.createUrlTree(['/login'], { queryParams: { role: 'agent' } });
  return auth.isAgent() ? true : router.createUrlTree([auth.homeUrl()]);
};

/** Admin sign-up page is for visitors who are not signed in yet (the login page is always open). */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.loggedIn() ? inject(Router).parseUrl(auth.homeUrl()) : true;
};
