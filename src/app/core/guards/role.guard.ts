import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TokenService } from '../services/token.service';

export const adminGuard: CanActivateFn = () => {
  const token  = inject(TokenService);
  const router = inject(Router);

  if (!token.isLoggedIn()) {
    token.remove();
    return router.createUrlTree(['/login'], { queryParams: { reason: 'session_expired' } });
  }
  if (token.isAdmin()) return true;

  // Authentifié mais pas admin → retour dashboard
  return router.createUrlTree(['/dashboard']);
};
