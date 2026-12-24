import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { MasterAuthService } from './master-auth.service';

/** Apenas UX: a API confere a conta master em cada chamada. */
export const masterGuard: CanActivateFn = () =>
  inject(MasterAuthService).temSessao() || inject(Router).createUrlTree(['/master/login']);
