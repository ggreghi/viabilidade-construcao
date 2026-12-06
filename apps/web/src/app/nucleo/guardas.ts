import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { Auth, authState } from '@angular/fire/auth';
import { filter, firstValueFrom, take } from 'rxjs';

/**
 * Espera o Firebase restaurar a sessão antes de decidir.
 *
 * Sem essa espera, quem recarrega a página já logado é jogado para a tela de
 * entrada por uma fração de segundo — e no celular isso parece ter deslogado.
 */
export const guardaAutenticado: CanActivateFn = async (_rota, estado) => {
  const auth = inject(Auth);
  const router = inject(Router);

  const usuario = await firstValueFrom(
    authState(auth).pipe(
      filter((u) => u !== undefined),
      take(1),
    ),
  );

  if (usuario) return true;
  return router.createUrlTree(['/entrar'], {
    queryParams: estado.url === '/' ? {} : { destino: estado.url },
  });
};

/** O inverso: quem já está logado não precisa ver a tela de entrada. */
export const guardaVisitante: CanActivateFn = async () => {
  const auth = inject(Auth);
  const router = inject(Router);

  const usuario = await firstValueFrom(
    authState(auth).pipe(
      filter((u) => u !== undefined),
      take(1),
    ),
  );

  return usuario ? router.createUrlTree(['/projetos']) : true;
};
