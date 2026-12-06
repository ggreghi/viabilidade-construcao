import {
  Component,
  computed,
  effect,
  input,
  output,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { dinheiro, lerValorBR, numero, pct } from '@construcao/calculo';

export type TipoCampo = 'moeda' | 'numero' | 'percentual' | 'area' | 'meses';

/**
 * Campo numérico do app.
 *
 * Concentra três decisões de produto que aparecem em toda tela:
 *
 * 1. Vazio não é erro, é "não sei" — e aí vale a referência de mercado, que
 *    aparece como texto de apoio no lugar do valor.
 * 2. Aceita o que uma pessoa realmente digita: `450k`, `450 mil`, `1,2mi`,
 *    `450.000`, `R$ 1.234,56`.
 * 3. Mostra se o número é estimativa ou foi informado, porque decidir com
 *    estimativa e decidir com orçamento fechado são coisas diferentes.
 */
@Component({
  selector: 'app-campo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatFormFieldModule, MatInputModule, MatIconModule, MatTooltipModule],
  template: `
    <mat-form-field class="campo" [class.campo--estimado]="estimado()">
      <mat-label>{{ rotulo() }}</mat-label>

      @if (tipo() === 'moeda') {
        <span matTextPrefix>R$&nbsp;</span>
      }

      <input
        matInput
        type="text"
        inputmode="decimal"
        autocomplete="off"
        [disabled]="desabilitado()"
        [value]="texto()"
        [placeholder]="textoReferencia()"
        [attr.aria-describedby]="rotulo() + '-apoio'"
        (focus)="aoFocar()"
        (blur)="aoDesfocar()"
        (input)="aoDigitar($event)"
      />

      @if (sufixo()) {
        <span matTextSuffix>{{ sufixo() }}</span>
      }

      <mat-icon
        matIconSuffix
        class="marca"
        [class.marca--estimado]="estimado()"
        [matTooltip]="explicacaoOrigem()"
        matTooltipPosition="left"
      >
        {{ estimado() ? 'auto_awesome' : 'edit' }}
      </mat-icon>

      <mat-hint [id]="rotulo() + '-apoio'">{{ apoio() }}</mat-hint>
    </mat-form-field>
  `,
  styles: `
    .campo {
      width: 100%;
    }
    .marca {
      font-size: 1.05rem;
      width: 1.05rem;
      height: 1.05rem;
      opacity: 0.45;
    }
    .marca--estimado {
      color: var(--cor-estimado);
      opacity: 0.9;
    }
  `,
})
export class Campo {
  readonly rotulo = input.required<string>();
  /** `null` significa "usar a referência". */
  readonly valor = input.required<number | null>();
  readonly referencia = input<number>(0);
  readonly tipo = input<TipoCampo>('moeda');
  /** Explicação em linguagem de leigo, com a ordem de grandeza esperada. */
  readonly dica = input<string>('');
  readonly sufixo = input<string>('');
  readonly desabilitado = input<boolean>(false);

  readonly alterado = output<number | null>();

  protected readonly focado = signal(false);
  protected readonly texto = signal('');

  protected readonly estimado = computed(() => this.valor() === null);

  protected readonly textoReferencia = computed(() => this.formatar(this.referencia()));

  protected readonly apoio = computed(() => {
    const dica = this.dica();
    if (!this.estimado()) return dica;
    const ref = `Referência: ${this.formatar(this.referencia())}`;
    return dica ? `${ref} · ${dica}` : ref;
  });

  protected readonly explicacaoOrigem = computed(() =>
    this.estimado()
      ? `Estimado pela referência de mercado (${this.formatar(this.referencia())}). Digite para usar o seu número.`
      : 'Valor informado por você. Apague o campo para voltar à referência de mercado.',
  );

  constructor() {
    // Mantém o texto alinhado com o valor que vem de fora — exceto enquanto o
    // usuário digita, para não embaralhar o cursor no meio da palavra.
    effect(() => {
      const valor = this.valor();
      if (this.focado()) return;
      this.texto.set(valor === null ? '' : this.formatarParaEdicao(valor));
    });
  }

  protected aoFocar(): void {
    this.focado.set(true);
    const valor = this.valor();
    this.texto.set(valor === null ? '' : this.formatarParaEdicao(valor));
  }

  protected aoDesfocar(): void {
    this.focado.set(false);
    const valor = this.valor();
    this.texto.set(valor === null ? '' : this.formatarParaEdicao(valor));
  }

  protected aoDigitar(evento: Event): void {
    const bruto = (evento.target as HTMLInputElement).value;
    this.texto.set(bruto);
    this.alterado.emit(lerValorBR(bruto));
  }

  /** Formato de leitura, com símbolo e separadores. */
  private formatar(x: number): string {
    switch (this.tipo()) {
      case 'moeda':
        return dinheiro(x);
      case 'percentual':
        return pct(x);
      case 'area':
        return `${numero(x, 0)} m²`;
      case 'meses':
        return `${numero(x, 0)} ${x === 1 ? 'mês' : 'meses'}`;
      default:
        return numero(x, 2);
    }
  }

  /** Formato de edição: número puro, sem símbolo, com vírgula decimal. */
  private formatarParaEdicao(x: number): string {
    return Number.isInteger(x) ? String(x) : String(x).replace('.', ',');
  }
}
