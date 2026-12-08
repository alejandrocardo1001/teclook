import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from './auth.service';

/** Protege las rutas privadas y redirige al login si no hay sesión. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = await auth.me();
  return user ? true : router.createUrlTree(['/auth/login']);
};

/** Evita mostrar login/registro cuando ya hay una sesión activa. */
export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = await auth.me();
  return user ? router.createUrlTree(['/feed']) : true;
};
