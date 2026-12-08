import { Injectable, computed, inject, signal } from '@angular/core';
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
const CHAVE_LOCAL = 'referencias';

/** Só o que a pessoa mudou na tela de referências, no mesmo formato aninhado. */
type Ajustes = Record<string, unknown>;

/**
 * Referências de mercado — CUB por padrão, percentuais por etapa, alíquotas,
 * ITBI, corretagem.
 *
 * Vêm do Remote Config, com o padrão embutido do pacote de cálculo como
 * fallback. É isso que permite atualizar o benchmark quando o mercado mexe,
 * sem publicar versão nova do app. Se o Remote Config não responder — primeiro
 * acesso offline, chave ainda não criada — o app simplesmente usa o padrão e
 * continua funcionando.
 *
 * Por cima disso vão os ajustes que a pessoa faz na tela de referências,
 * guardados neste aparelho campo a campo: apagar um campo desfaz só aquele
 * ajuste, e um ajuste novo não apaga os anteriores.
 */
@Injectable({ providedIn: 'root' })
export class ReferenciasService {
  private readonly remoteConfig = inject(RemoteConfig, { optional: true });

  /** Valores sem os ajustes locais: o que "voltar ao original" restaura. */
  readonly base = signal<Referencias>(REFERENCIAS_PADRAO);
  private readonly origemBase = signal<'padrao' | 'remoto'>('padrao');
  private readonly ajustes = signal<Ajustes>({});

  readonly referencias = computed(() => sobrepor(this.base(), this.ajustes()));
  readonly origem = computed(() =>
    this.quantidadeAjustes() > 0 ? 'local' : this.origemBase(),
  );
  /** Quantos campos a pessoa ajustou. */
  readonly quantidadeAjustes = computed(() => contarFolhas(this.ajustes()));

  constructor() {
    this.carregarDoNavegador();
    void this.carregarDoRemoteConfig();
  }

  /**
   * O ajuste local de um campo, pelo caminho (`'pctItbi'`,
   * `'custoM2Padrao.normal'`), ou `null` quando vale o valor original.
   */
  ajuste(caminho: string): number | null {
    const valor = ler(this.ajustes(), caminho);
    return typeof valor === 'number' ? valor : null;
  }

  /** O valor original de um campo, sem o ajuste local. */
  original(caminho: string): number {
    return ler(this.base(), caminho) as number;
  }

  /** Grava o ajuste de um campo; `null` desfaz e volta ao valor original. */
  ajustar(caminho: string, valor: number | null): void {
    const ajustes = structuredClone(this.ajustes());
    const partes = caminho.split('.');
    const ultima = partes.pop() as string;
    let alvo = ajustes;
    for (const parte of partes) {
      alvo[parte] = typeof alvo[parte] === 'object' && alvo[parte] ? alvo[parte] : {};
      alvo = alvo[parte] as Ajustes;
    }
    if (valor === null) delete alvo[ultima];
    else alvo[ultima] = valor;
    this.gravar(podar(ajustes));
  }

  /** Desfaz todos os ajustes deste aparelho. */
  restaurarPadrao(): void {
    this.gravar({});
  }

  private gravar(ajustes: Ajustes): void {
    this.ajustes.set(ajustes);
    try {
      if (contarFolhas(ajustes) > 0) localStorage.setItem(CHAVE_LOCAL, JSON.stringify(ajustes));
      else localStorage.removeItem(CHAVE_LOCAL);
    } catch {
      // Navegador sem armazenamento: vale só para a sessão.
    }
  }

  private carregarDoNavegador(): void {
    try {
      const bruto = localStorage.getItem(CHAVE_LOCAL);
      if (!bruto) return;
      const ajustes = JSON.parse(bruto) as Ajustes;
      // Versões anteriores gravavam o bloco de tributos inteiro. As faixas do
      // IR da pessoa física terminam em Infinity, que o JSON grava como null,
      // e nenhum desses valores é editável no app: só a alíquota do RET fica.
      const tributos = ajustes['tributos'] as Ajustes | undefined;
      if (tributos) {
        delete tributos['pf'];
        delete tributos['presumido'];
      }
      // Também gravavam o bloco todo de um grupo (todos os padrões, todas as
      // metas): o que é igual ao valor original não é ajuste.
      this.ajustes.set(podar(semIguais(ajustes, REFERENCIAS_PADRAO)));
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
      this.base.set(mesclarReferencias(JSON.parse(bruto) as Partial<Referencias>));
      this.origemBase.set('remoto');
    } catch {
      // Offline ou chave inexistente: o padrão embutido já está valendo.
    }
  }
}

/** Valor pelo caminho com pontos, em objetos aninhados. */
function ler(objeto: unknown, caminho: string): unknown {
  return caminho
    .split('.')
    .reduce<unknown>((atual, parte) => (atual as Ajustes | undefined)?.[parte], objeto);
}

const ehObjeto = (x: unknown): x is Ajustes =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/** Ajustes por cima da base, nível a nível; listas são trocadas inteiras. */
function sobrepor<T>(base: T, ajustes: Ajustes): T {
  const saida: Ajustes = { ...(base as Ajustes) };
  for (const [chave, valor] of Object.entries(ajustes)) {
    const original = saida[chave];
    saida[chave] = ehObjeto(valor) && ehObjeto(original) ? sobrepor(original, valor) : valor;
  }
  return saida as T;
}

/** Tira do ajuste as folhas iguais à base. */
function semIguais(ajustes: Ajustes, base: unknown): Ajustes {
  for (const [chave, valor] of Object.entries(ajustes)) {
    const original = ehObjeto(base) ? base[chave] : undefined;
    if (ehObjeto(valor)) semIguais(valor, original);
    else if (typeof valor === 'number' && valor === original) delete ajustes[chave];
  }
  return ajustes;
}

/** Tira os grupos que ficaram vazios depois de desfazer um ajuste. */
function podar(ajustes: Ajustes): Ajustes {
  for (const [chave, valor] of Object.entries(ajustes)) {
    if (!ehObjeto(valor)) continue;
    podar(valor);
    if (Object.keys(valor).length === 0) delete ajustes[chave];
  }
  return ajustes;
}

function contarFolhas(ajustes: Ajustes): number {
  return Object.values(ajustes).reduce<number>(
    (total, valor) => total + (ehObjeto(valor) ? contarFolhas(valor) : 1),
    0,
  );
}
