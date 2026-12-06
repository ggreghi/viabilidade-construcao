import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { ProjetoAtivoService } from './projeto-ativo.service';

export type EstadoSincronizacao = 'sincronizado' | 'salvando' | 'aguardandoSinal';

/**
 * Estado da sincronização, sempre visível na barra do app.
 *
 * Quem está no canteiro precisa saber se o lançamento já subiu ou se ainda
 * está só no aparelho. Esconder isso é pedir para a pessoa lançar duas vezes.
 */
@Injectable({ providedIn: 'root' })
export class SincronizacaoService {
  private readonly projetoAtivo = inject(ProjetoAtivoService);
  private readonly destroyRef = inject(DestroyRef);

  readonly online = signal(typeof navigator === 'undefined' ? true : navigator.onLine);

  readonly estado = computed<EstadoSincronizacao>(() => {
    if (!this.online()) return 'aguardandoSinal';
    return this.projetoAtivo.salvando() ? 'salvando' : 'sincronizado';
  });

  readonly rotulo = computed(() => {
    switch (this.estado()) {
      case 'aguardandoSinal':
        return 'Salvo no aparelho, aguardando sinal';
      case 'salvando':
        return 'Salvando...';
      default:
        return 'Tudo sincronizado';
    }
  });

  readonly icone = computed(() => {
    switch (this.estado()) {
      case 'aguardandoSinal':
        return 'cloud_off';
      case 'salvando':
        return 'cloud_sync';
      default:
        return 'cloud_done';
    }
  });

  constructor() {
    if (typeof window === 'undefined') return;
    const subiu = () => this.online.set(true);
    const caiu = () => this.online.set(false);
    window.addEventListener('online', subiu);
    window.addEventListener('offline', caiu);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('online', subiu);
      window.removeEventListener('offline', caiu);
    });
  }
}
