import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';

export type TomIndicador = 'neutro' | 'verde' | 'amarelo' | 'vermelho';

/**
 * `primario` é cartão com número grande; `secundario` é linha compacta.
 * A hierarquia se faz por tamanho e espaço — a cor já está comprometida
 * com o semáforo e não pode disputar.
 */
export type NivelIndicador = 'primario' | 'secundario';

/**
 * Cartão de indicador.
 *
 * Todo indicador carrega o nome, o valor e uma linha explicando o que ele
 * significa. A explicação não é enfeite: o usuário não tem formação em
 * finanças, e um número sem legenda não ajuda ninguém a decidir.
 */
@Component({
  selector: 'app-indicador',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatIconModule, MatTooltipModule],
  template: `
    <div class="indicador" [attr.data-tom]="tom()" [attr.data-nivel]="nivel()">
      <div class="indicador__topo">
        <span class="indicador__rotulo">{{ rotulo() }}</span>
        @if (dica()) {
          <mat-icon
            class="indicador__ajuda"
            [matTooltip]="dica()"
            matTooltipPosition="above"
            tabindex="0"
            role="button"
            [attr.aria-label]="'O que é ' + rotulo()"
            >help_outline</mat-icon
          >
        }
      </div>
      <strong class="indicador__valor">
        @if (moeda(); as m) {
          {{ m.sinal }}<span class="indicador__moeda">R$</span>{{ m.numero }}
        } @else {
          {{ valor() }}
        }
      </strong>
      @if (explicacao()) {
        <span class="indicador__nota">{{ explicacao() }}</span>
      }
    </div>
  `,
  styles: `
    /* O cartão mede a própria largura (container query): dois por linha no
       celular cabem com o número um degrau menor na escala. */
    :host {
      display: block;
      container-type: inline-size;
    }
    .indicador {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      padding: 0.85rem 0.9rem;
      border: 1px solid var(--borda);
      border-radius: 12px;
      background: var(--superficie);
      height: 100%;
      box-sizing: border-box;
    }
    .indicador__topo {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.35rem;
    }
    .indicador__rotulo {
      font-size: var(--t-rotulo);
      font-weight: 600;
      letter-spacing: 0.045em;
      text-transform: uppercase;
      color: var(--texto-suave);
      line-height: 1.3;
    }
    .indicador__ajuda {
      font-size: 1rem;
      width: 1rem;
      height: 1rem;
      color: var(--texto-suave);
      opacity: 0.6;
      cursor: help;
      flex: none;
      /* O glifo continua com 16px, mas a área de toque vira 40px. Sem isto,
         acertar a interrogação no celular é sorte. */
      box-sizing: content-box;
      padding: 14px;
      margin: -14px;
    }
    .indicador__ajuda:hover,
    .indicador__ajuda:focus-visible {
      opacity: 1;
    }
    .indicador__valor {
      font-size: var(--t-numero);
      font-weight: 650;
      letter-spacing: -0.02em;
      line-height: 1.12;
      color: var(--texto);
      font-variant-numeric: tabular-nums;
    }
    /* Frase de leitura, não rótulo: 13 px (11 fica para caixa-alta). */
    .indicador__nota {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.4;
    }
    /* O símbolo da moeda é contexto, o número é a informação: R$ menor
       deixa o número mais legível e cabe "R$ 1.234.567" em meia tela. */
    .indicador__moeda {
      font-size: var(--t-secao);
      font-weight: 600;
      letter-spacing: 0;
      margin-right: 0.2em;
    }
    @container (max-width: 168px) {
      .indicador {
        padding: var(--espaco-3);
      }
      .indicador__valor {
        font-size: var(--t-titulo);
      }
    }

    /* ----------------------------------------------------------------
       Nível secundário: mesma informação, menos presença.

       Sem caixa e sem borda, com o valor na altura do rótulo. Doze
       cartões idênticos não têm hierarquia nenhuma — e sem hierarquia o
       usuário lê "prazo total" com a mesma atenção que lê "margem".
    ---------------------------------------------------------------- */
    .indicador[data-nivel='secundario'] {
      border: 0;
      background: transparent;
      padding: 0.45rem 0;
      border-bottom: 1px solid var(--borda);
      border-radius: 0;
      gap: 0.05rem;
    }
    .indicador[data-nivel='secundario'] .indicador__valor {
      font-size: var(--t-secao);
      font-weight: 600;
    }
    .indicador[data-nivel='secundario'] .indicador__moeda {
      font-size: inherit;
      font-weight: inherit;
      margin-right: 0.25em;
    }
    .indicador[data-nivel='secundario'] .indicador__rotulo {
      text-transform: none;
      letter-spacing: 0;
      font-size: var(--t-apoio);
      font-weight: 500;
    }
    .indicador[data-tom='verde'] .indicador__valor {
      color: var(--verde);
    }
    .indicador[data-tom='amarelo'] .indicador__valor {
      color: var(--amarelo);
    }
    .indicador[data-tom='vermelho'] .indicador__valor {
      color: var(--vermelho);
    }
  `,
})
export class Indicador {
  readonly rotulo = input.required<string>();
  readonly valor = input.required<string>();
  readonly explicacao = input<string>('');
  /** Termo técnico traduzido para leigo. */
  readonly dica = input<string>('');
  readonly tom = input<TomIndicador>('neutro');
  readonly nivel = input<NivelIndicador>('primario');

  /** "R$ 1.234" separado em sinal e número, para o símbolo ir menor. */
  protected readonly moeda = computed(() => {
    const m = /^(-?)R\$\s*(\S.*)$/.exec(this.valor());
    return m ? { sinal: m[1], numero: m[2] } : null;
  });
}
