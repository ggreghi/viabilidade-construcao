import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { ErrorStateMatcher } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInput, MatInputModule } from '@angular/material/input';
import {
  dinheiro,
  formatarDigitavel,
  meses,
  metrosQuadrados,
  numero,
  pct,
  type TipoNumero,
} from '@construcao/calculo';

import { ValorDigitado } from './valor-digitado';

export type TipoCampo = TipoNumero;

/** Unidade mostrada ao lado do número quando a página não diz outra. */
const UNIDADE: Record<TipoCampo, string> = {
  moeda: '',
  numero: '',
  percentual: '%',
  area: 'm²',
  meses: 'meses',
};

/** O que sugerir na mensagem de erro, por tipo. */
const EXEMPLO: Record<TipoCampo, string> = {
  moeda: '200 mil',
  area: '250',
  percentual: '6,5',
  meses: '12',
  numero: '2',
};

let sequencia = 0;

/**
 * Campo numérico do app.
 *
 * Concentra quatro decisões de produto que aparecem em toda tela:
 *
 * 1. Vazio não é erro, é "não sei" — e aí vale a referência, que aparece em
 *    roxo no lugar do número. Nunca vira zero por engano.
 * 2. Formata enquanto a pessoa digita (`1.234.567,89`) e aceita o que ela
 *    realmente escreve: `450k`, `450 mil`, `1,2mi`, `R$ 1.234,56`.
 * 3. Embaixo do campo vai uma linha só: de onde vem o número, o atalho que
 *    foi entendido ou o erro. Explicação longa abre no botão de ajuda e
 *    empurra a grade para baixo — nada fica por cima do campo seguinte.
 * 4. Mostra se o número é estimativa ou foi informado, porque decidir com
 *    estimativa e decidir com orçamento fechado são coisas diferentes.
 */
@Component({
  selector: 'app-campo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatFormFieldModule, MatInputModule, MatIconModule, MatButtonModule, ValorDigitado],
  template: `
    <mat-form-field
      class="campo"
      [class.campo--estimado]="usaReferencia()"
      floatLabel="always"
      subscriptSizing="dynamic"
    >
      <mat-label>{{ rotulo() }}</mat-label>

      @if (prefixo()) {
        <span matTextPrefix class="campo__unidade">{{ prefixo() }}&nbsp;</span>
      }

      <input
        matInput
        type="text"
        [id]="id"
        [appValor]="tipo()"
        [valor]="valor()"
        (valorChange)="alterado.emit($event)"
        [placeholder]="placeholder()"
        [disabled]="desabilitado()"
        [errorStateMatcher]="erro"
        [aria-describedby]="ajudaAberta() ? idAjuda : ''"
      />

      @if (unidade()) {
        <span matTextSuffix class="campo__unidade">&nbsp;{{ unidade() }}</span>
      }

      @if (dica()) {
        <button
          mat-icon-button
          matIconSuffix
          type="button"
          class="campo__botao-ajuda"
          [class.campo__botao-ajuda--aberta]="ajudaAberta()"
          [attr.aria-expanded]="ajudaAberta()"
          [attr.aria-controls]="ajudaAberta() ? idAjuda : null"
          [attr.aria-label]="'Ajuda sobre ' + rotulo()"
          (click)="alternarAjuda($event)"
        >
          <mat-icon>{{ ajudaAberta() ? 'help' : 'help_outline' }}</mat-icon>
        </button>
      }

      <mat-hint class="campo__apoio" [class.campo__apoio--estimado]="apoio().estimado">
        @if (apoio().estimado) {
          <mat-icon class="campo__icone" aria-hidden="true">auto_awesome</mat-icon>
        }
        <span>{{ apoio().texto }}</span>
      </mat-hint>
      <mat-error class="campo__apoio">
        <mat-icon class="campo__icone" aria-hidden="true">error_outline</mat-icon>
        <span>Não entendi. Use números: {{ exemplo() }}</span>
      </mat-error>
    </mat-form-field>

    @if (ajudaAberta() && dica()) {
      <div class="campo__ajuda" [id]="idAjuda" role="note">
        <p>{{ dica() }}</p>
        <p>{{ explicacaoOrigem() }}</p>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .campo {
      width: 100%;
    }
    .campo input {
      font-variant-numeric: tabular-nums;
    }
    /* Vazio sem referência é zero: placeholder cinza. Com referência, ela
       aparece no lugar do número, na cor de estimativa. */
    .campo input::placeholder {
      color: var(--texto-suave);
      opacity: 1;
    }
    .campo--estimado input::placeholder {
      color: var(--cor-estimado);
    }
    .campo__unidade {
      color: var(--texto-suave);
      /* "% ao mês" numa linha só: unidade partida no meio não se lê. */
      white-space: nowrap;
    }
    /* Sem gap: o Material põe um ::before de largura zero na dica, e o gap
       empurraria o texto 4 px para dentro, desalinhado do número. */
    .campo__apoio {
      display: inline-flex;
      align-items: center;
    }
    mat-hint.campo__apoio {
      color: var(--texto-suave);
    }
    mat-hint.campo__apoio--estimado {
      color: var(--cor-estimado);
    }
    .campo__icone {
      flex: none;
      width: 14px;
      height: 14px;
      margin-right: var(--espaco-1);
      font-size: 14px;
    }
    .campo__botao-ajuda {
      --mat-icon-button-state-layer-size: 44px;
      --mat-icon-button-icon-size: 20px;
      --mat-icon-button-icon-color: var(--texto-suave);
      margin-right: 2px;
    }
    .campo__botao-ajuda--aberta {
      --mat-icon-button-icon-color: var(--serie-0);
    }
    .campo__ajuda {
      margin: var(--espaco-1) 0 var(--espaco-2);
      padding: var(--espaco-2) var(--espaco-3);
      border-radius: var(--raio-aviso);
      background: var(--superficie-2);
      color: var(--texto);
      font-size: var(--t-apoio);
      line-height: 1.5;
    }
    .campo__ajuda p + p {
      margin-top: var(--espaco-1);
    }
  `,
})
export class Campo {
  readonly rotulo = input.required<string>();
  /** `null` significa "usar a referência". */
  readonly valor = input.required<number | null>();
  readonly referencia = input<number>(0);
  /** Como chamar a referência enquanto ela está valendo. */
  readonly nomeReferencia = input('Referência de mercado');
  /**
   * Com número digitado, a linha de apoio mostra sempre "<este nome>: valor"
   * (na tela de referências, "Original: R$ 3.000"). Sem ele, "Igual à
   * referência" ou "Referência: valor".
   */
  readonly rotuloComparacao = input<string | null>(null);
  readonly tipo = input<TipoCampo>('moeda');
  /** Explicação em linguagem de leigo, com a ordem de grandeza esperada. Abre no botão de ajuda. */
  readonly dica = input<string>('');
  /** Unidade ao lado do número. Por padrão vem do tipo: `%`, `m²`, `meses`. */
  readonly sufixo = input<string>('');
  readonly desabilitado = input<boolean>(false);

  readonly alterado = output<number | null>();

  protected readonly id = `campo-${++sequencia}`;
  protected readonly idAjuda = `${this.id}-ajuda`;
  protected readonly ajudaAberta = signal(false);
  private readonly digitacao = viewChild(ValorDigitado);
  private readonly entrada = viewChild(MatInput);

  constructor() {
    // Sem formulário reativo o Material não reavalia o erro sozinho: avisa
    // a ele sempre que o foco ou a leitura do texto mudam.
    effect(() => {
      const digitacao = this.digitacao();
      const entrada = this.entrada();
      if (!digitacao || !entrada) return;
      digitacao.focado();
      digitacao.digitado();
      entrada.updateErrorState();
    });
  }

  protected readonly estimado = computed(() => this.valor() === null);
  /** Vazio e com referência: é a estimativa que está valendo (roxo). */
  protected readonly usaReferencia = computed(() => this.estimado() && !!this.referencia());
  protected readonly prefixo = computed(() => (this.tipo() === 'moeda' ? 'R$' : ''));
  protected readonly unidade = computed(() => this.sufixo() || UNIDADE[this.tipo()]);
  /** Referência é estimativa: em dinheiro, centavo só atrapalha a leitura. */
  protected readonly placeholder = computed(() => {
    const ref = this.referencia();
    return formatarDigitavel(this.tipo() === 'moeda' ? Math.round(ref) : ref, this.tipo());
  });
  protected readonly exemplo = computed(() => EXEMPLO[this.tipo()]);

  /** Uma linha, sempre: o que está valendo e de onde vem. */
  protected readonly apoio = computed((): { texto: string; estimado: boolean } => {
    const digitacao = this.digitacao();
    const lido = digitacao?.digitado();
    const focado = digitacao?.focado() ?? false;

    if (lido?.situacao === 'atalho' && lido.valor !== null) {
      return { texto: `Entendi: ${this.formatar(lido.valor)}`, estimado: false };
    }
    if (focado && (lido?.situacao === 'invalido' || this.estimado())) {
      return {
        texto: this.tipo() === 'moeda' ? 'Aceita 450 mil ou 1,2 mi' : 'Use só números',
        estimado: false,
      };
    }

    const ref = this.referencia();
    if (this.estimado()) {
      return ref
        ? { texto: this.nomeReferencia(), estimado: true }
        : { texto: 'Em branco, conta como zero', estimado: false };
    }
    if (!ref) return { texto: 'Informado por você', estimado: false };
    const comparacao = this.rotuloComparacao();
    if (comparacao) return { texto: `${comparacao}: ${this.formatar(ref)}`, estimado: false };
    if (Math.abs(ref - (this.valor() ?? 0)) < 1e-9) {
      return { texto: 'Igual à referência', estimado: false };
    }
    return { texto: `Referência: ${this.formatar(ref)}`, estimado: false };
  });

  protected readonly explicacaoOrigem = computed(() => {
    const ref = this.referencia();
    const nome = this.nomeReferencia().toLowerCase();
    if (this.estimado()) {
      return ref
        ? `Em branco, o app usa ${this.formatar(ref)} (${nome}). Digite para usar o seu número.`
        : 'Em branco, conta como zero.';
    }
    return ref
      ? `Apague o campo para voltar a ${this.formatar(ref)} (${nome}).`
      : 'Apague o campo para voltar a zero.';
  });

  /**
   * Erro só depois de sair do campo: no meio da digitação, "450 m" ainda
   * vai virar "450 mil". Enquanto isso, a linha de apoio dá a dica.
   */
  protected readonly erro: ErrorStateMatcher = {
    isErrorState: () => {
      const digitacao = this.digitacao();
      return !!digitacao && !digitacao.focado() && digitacao.digitado().situacao === 'invalido';
    },
  };

  /**
   * O clique não sobe até o contorno do campo: lá o Material foca o input,
   * e no celular isso abriria o teclado para quem só queria ler a ajuda.
   */
  protected alternarAjuda(evento: MouseEvent): void {
    evento.stopPropagation();
    this.ajudaAberta.update((aberta) => !aberta);
  }

  /** Formato de leitura, com símbolo e separadores. */
  private formatar(x: number): string {
    switch (this.tipo()) {
      case 'moeda':
        return dinheiro(x);
      case 'percentual':
        return pct(x);
      case 'area':
        return metrosQuadrados(x);
      case 'meses':
        return meses(x);
      default:
        return numero(x, 2);
    }
  }
}
