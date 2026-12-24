import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { catchError, map, of, throwError } from 'rxjs';
import { Loja } from '../../models/loja.model';
import { ehLojaSuspensa } from './loja-suspensa';
import { TenantService } from './tenant.service';

export const tenantResolver: ResolveFn<Loja | RedirectCommand> = (route) => {
  const tenants = inject(TenantService);
  const router = inject(Router);
  const slug = route.paramMap.get('loja') ?? '';

  return tenants.carregar(slug).pipe(
    map((loja) => loja ?? new RedirectCommand(router.parseUrl('/nao-encontrada'))),
    catchError((erro: unknown) =>
      ehLojaSuspensa(erro)
        ? of(
            new RedirectCommand(
              router.createUrlTree(['/loja-indisponivel'], { queryParams: { loja: slug } }),
            ),
          )
        : throwError(() => erro),
    ),
  );
};