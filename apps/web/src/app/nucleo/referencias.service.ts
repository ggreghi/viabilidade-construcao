import { Injectable, inject, signal } from '@angular/core';
import {
  RemoteConfig,
  fetchAndActivate,
  getString,
} from '@angular/fire/remote-config';
import {
  REFERENCIAS_PADRAO,
  mesclarReferencias,
  type Referencias,
} from '@construcao/calculo';

import { usarEmuladores } from '../../environments/environment';

const CHAVE = 'referencias_mercado';

/**
 * Referências de mercado — CUB por padrão, percentuais por etapa, alíquotas,
 * ITBI, corretagem.
 *
 * Vêm do Remote Config, com o padrão embutido do pacote de cálculo como
 * fallback. É isso que permite atualizar o benchmark quando o mercado mexe,
 * sem publicar versão nova do app. Se o Remote Config não responder — primeiro
 * acesso offline, chave ainda não criada — o app simplesmente usa o padrão e
 * continua funcionando.
 */
@Injectable({ providedIn: 'root' })
export class ReferenciasService {
  private readonly remoteConfig = inject(RemoteConfig, { optional: true });

  readonly referencias = signal<Referencias>(REFERENCIAS_PADRAO);
  readonly origem = signal<'padrao' | 'remoto' | 'local'>('padrao');

  constructor() {
    this.carregarDoNavegador();
    void this.carregarDoRemoteConfig();
  }

  /** Ajuste local do usuário na tela de referências, só para a máquina dele. */
  salvarLocal(parcial: Partial<Referencias>): void {
    const mescladas = mesclarReferencias({ ...this.referencias(), ...parcial });
    this.referencias.set(mescladas);
    this.origem.set('local');
    try {
      localStorage.setItem('referencias', JSON.stringify(parcial));
    } catch {
      // Navegador sem armazenamento: vale só para a sessão.
    }
  }

  restaurarPadrao(): void {
    this.referencias.set(REFERENCIAS_PADRAO);
    this.origem.set('padrao');
    try {
      localStorage.removeItem('referencias');
    } catch {
      /* nada a fazer */
    }
  }

  private carregarDoNavegador(): void {
    try {
      const bruto = localStorage.getItem('referencias');
      if (!bruto) return;
      this.referencias.set(mesclarReferencias(JSON.parse(bruto) as Partial<Referencias>));
      this.origem.set('local');
    } catch {
      /* JSON corrompido: fica no padrão */
    }
  }

  private async carregarDoRemoteConfig(): Promise<void> {
    // No emulador o Remote Config não é servido; não vale gastar requisição.
    if (!this.remoteConfig || usarEmuladores()) return;
    // Um ajuste local feito pelo usuário tem precedência sobre o benchmark.
    if (this.origem() === 'local') return;

    try {
      this.remoteConfig.settings.minimumFetchIntervalMillis = 60 * 60 * 1000;
      this.remoteConfig.defaultConfig = { [CHAVE]: '{}' };
      await fetchAndActivate(this.remoteConfig);
      const bruto = getString(this.remoteConfig, CHAVE);
      if (!bruto || bruto === '{}') return;
      this.referencias.set(mesclarReferencias(JSON.parse(bruto) as Partial<Referencias>));
      this.origem.set('remoto');
    } catch {
      // Offline ou chave inexistente: o padrão embutido já está valendo.
    }
  }
}
