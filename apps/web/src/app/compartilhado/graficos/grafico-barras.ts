import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { dinheiro, pct } from '@construcao/calculo';

export interface FatiaBarra {
  rotulo: string;
  valor: number;
  /** Índice da paleta, de 0 a 5. */
  cor?: number;
}

/**
 * Barras horizontais com rótulo, valor e participação.
 *
 * Escolhi barra horizontal em vez de rosca porque o que o usuário precisa ler
 * aqui é "qual item é o maior" e "quanto ele representa" — e barra ordenada
 * responde isso num relance, inclusive em tela de celular. SVG próprio, sem
 * biblioteca de gráficos.
 */
@Component({
  selector: 'app-grafico-barras',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (fatiasVisiveis().length === 0) {
      <p class="vazio">Sem valores para mostrar ainda.</p>
    } @else {
      <ul class="barras" role="list">
        @for (f of fatiasVisiveis(); track f.rotulo) {
          <li class="barra">
            <div class="barra__cabecalho">
              <span class="barra__rotulo">{{ f.rotulo }}</span>
              <span class="barra__valor">{{ dinheiro(f.valor) }}</span>
            </div>
            <div class="barra__trilho">
              <div
                class="barra__preenchimento"
                [style.width.%]="f.largura"
                [attr.data-cor]="f.cor"
                role="img"
                [attr.aria-label]="f.rotulo + ': ' + dinheiro(f.valor) + ', ' + pct(f.participacao)"
              ></div>
            </div>
            <span class="barra__participacao">{{ pct(f.participacao) }}</span>
          </li>
        }
      </ul>
    }
  `,
  styles: `
    .barras {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }
    .barra {
      display: grid;
      grid-template-columns: 1fr auto;
      grid-template-areas: 'cabecalho cabecalho' 'trilho participacao';
      gap: 0.2rem 0.5rem;
      align-items: center;
    }
    .barra__cabecalho {
      grid-area: cabecalho;
      display: flex;
      justify-content: space-between;
      gap: 0.75rem;
      align-items: baseline;
    }
    .barra__rotulo {
      font-size: var(--t-apoio);
      color: var(--texto);
    }
    .barra__valor {
      font-size: var(--t-apoio);
      font-weight: 600;
      color: var(--texto);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .barra__trilho {
      grid-area: trilho;
      height: 8px;
      border-radius: 999px;
      background: var(--trilho);
      overflow: hidden;
    }
    .barra__preenchimento {
      height: 100%;
      border-radius: 999px;
      min-width: 2px;
      transition: width 180ms ease-out;
      background: var(--serie-0);
    }
    .barra__preenchimento[data-cor='1'] { background: var(--serie-1); }
    .barra__preenchimento[data-cor='2'] { background: var(--serie-2); }
    .barra__preenchimento[data-cor='3'] { background: var(--serie-3); }
    .barra__preenchimento[data-cor='4'] { background: var(--serie-4); }
    .barra__preenchimento[data-cor='5'] { background: var(--serie-5); }
    .barra__participacao {
      grid-area: participacao;
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
      font-variant-numeric: tabular-nums;
      min-width: 3.2rem;
      text-align: right;
    }
    .vazio {
      margin: 0;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
  `,
})
export class GraficoBarras {
  readonly fatias = input.required<FatiaBarra[]>();
  /** Base do percentual. Vazio = soma das fatias. */
  readonly total = input<number | null>(null);
  readonly ocultarZeros = input<boolean>(true);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;

  protected readonly fatiasVisiveis = computed(() => {
    const fatias = this.fatias().filter((f) => !this.ocultarZeros() || Math.abs(f.valor) > 0.5);
    const base = this.total() ?? fatias.reduce((s, f) => s + Math.abs(f.valor), 0);
    const maior = fatias.reduce((m, f) => Math.max(m, Math.abs(f.valor)), 0);

    return fatias.map((f, i) => ({
      ...f,
      cor: String(f.cor ?? i % 6),
      // A largura é relativa ao maior item, não ao total: com um item de 60% e
      // cinco de 2%, comparar contra o total deixaria os cinco invisíveis.
      largura: maior > 0 ? (Math.abs(f.valor) / maior) * 100 : 0,
      participacao: base > 0 ? (f.valor / base) * 100 : 0,
    }));
  });
}
