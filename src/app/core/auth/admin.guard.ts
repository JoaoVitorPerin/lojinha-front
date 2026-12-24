import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminAuthService } from './admin-auth.service';

/** Apenas UX: a API valida o papel de administrador em cada chamada. */
export const adminGuard: CanActivateFn = (route) => {
  const slug = (route.paramMap.get('loja') ?? '').trim().toLowerCase();
  return (
    inject(AdminAuthService).temSessao(slug) ||
    inject(Router).createUrlTree(['/', slug, 'admin', 'login'])
  );
};
