import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { TokenService } from '../services/token.service';

export const authGuard: CanActivateFn = (route) => {
  const token  = inject(TokenService);
  const router = inject(Router);

  // Token absent ou expiré → rediriger vers login
  if (!token.isLoggedIn()) {
    token.remove(); // nettoyer tout résidu corrompu
    return router.createUrlTree(['/login'], {
      queryParams: { reason: 'session_expired', returnUrl: route.url.join('/') }
    });
  }

  return true;
};

/**
 * Garde inverse : empêche un utilisateur DÉJÀ connecté d'accéder
 * aux pages publiques (login, register) et évite le flash de redirection.
 * Si le token est valide, on redirige immédiatement vers le bon espace.
 */
export const guestGuard: CanActivateFn = () => {
  const token  = inject(TokenService);
  const router = inject(Router);

  if (token.isLoggedIn()) {
    const target = token.isAdmin() ? '/admin' : '/dashboard';
    return router.createUrlTree([target]);
  }

  return true;
};
