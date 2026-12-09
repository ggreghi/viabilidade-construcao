import {
  Directive,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  formatarDigitavel,
  lerDigitado,
  lerValorBR,
  mascararDigitacao,
  type TipoNumero,
} from '@construcao/calculo';

/**
 * Máscara pt-BR para os `<input>` numéricos do app.
 *
 * Formata a cada tecla (`1.234.567,89`) sem jogar o cursor para o fim, aceita
 * os atalhos de sempre (`450 mil`, `1,2mi`, `450k`) e converte tudo ao sair do
 * campo. O valor de fora só reescreve o texto quando não é eco da própria
 * digitação — assim a vírgula recém-digitada não some no meio da conta.
 *
 * Serve a qualquer `<input>`: ao `app-campo` e às células das tabelas.
 *
 *   <input [appValor]="'moeda'" [valor]="x" (valorChange)="x = $event" />
 */
@Directive({
  selector: 'input[appValor]',
  exportAs: 'appValor',
  host: {
    autocomplete: 'off',
    spellcheck: 'false',
    '[attr.inputmode]': "tipo() === 'meses' ? 'numeric' : 'decimal'",
    '(beforeinput)': 'antesDeDigitar($event)',
    '(input)': 'aoDigitar($event)',
    '(focus)': 'focado.set(true)',
    '(blur)': 'aoSair()',
  },
})
export class ValorDigitado {
  readonly tipo = input<TipoNumero>('moeda', { alias: 'appValor' });
  /** `null` é campo vazio — no app, "usar a referência". */
  readonly valor = input<number | null>(null);
  readonly valorChange = output<number | null>();

  private readonly campo: HTMLInputElement = inject(ElementRef).nativeElement;

  readonly focado = signal(false);
  readonly texto = signal('');
  /** Como o texto atual foi entendido — o `app-campo` usa para a linha de apoio. */
  readonly digitado = computed(() => lerDigitado(this.texto(), this.tipo()));
  /**
   * Texto que não deu para ler, depois que a pessoa saiu do campo. Enquanto
   * digita não conta: "450 m" ainda vai virar "450 mil". Nas células de
   * tabela vira `aria-invalid` e borda vermelha.
   */
  readonly invalido = computed(() => !this.focado() && this.digitado().situacao === 'invalido');

  /** O valor que, até onde este campo sabe, está do lado de fora. */
  private conhecido: number | null | undefined;

  /** A colagem em curso substitui o campo inteiro (nada fica do texto antigo). */
  private colagemInteira = false;

  constructor() {
    effect(() => {
      const valor = this.valor();
      const tipo = this.tipo();
      untracked(() => {
        const eco = this.focado() && Object.is(valor, this.conhecido);
        this.conhecido = valor;
        if (!eco) this.escrever(formatarDigitavel(valor, tipo));
      });
    });
  }

  /**
   * Apagar um ponto de milhar não adianta — a máscara o põe de volta e o
   * cursor só anda. Então apaga o dígito do outro lado do ponto.
   */
  protected antesDeDigitar(evento: InputEvent): void {
    const { selectionStart: inicio, selectionEnd: fim, value } = this.campo;
    if (evento.inputType === 'insertFromPaste' || evento.inputType === 'insertFromDrop') {
      this.colagemInteira = !value || (inicio === 0 && fim === value.length);
      return;
    }
    if (inicio === null || inicio !== fim) return;
    if (evento.inputType === 'deleteContentBackward' && inicio > 1 && value[inicio - 1] === '.') {
      evento.preventDefault();
      this.aplicar(value.slice(0, inicio - 2) + value.slice(inicio - 1), inicio - 2);
    } else if (evento.inputType === 'deleteContentForward' && value[inicio] === '.') {
      evento.preventDefault();
      this.aplicar(value.slice(0, inicio + 1) + value.slice(inicio + 2), inicio + 1);
    }
  }

  protected aoDigitar(evento: Event): void {
    const bruto = this.campo.value;
    const tipoEntrada = (evento as InputEvent).inputType ?? '';
    const colagem = tipoEntrada === 'insertFromPaste' || tipoEntrada === 'insertFromDrop';
    if (colagem && this.colagemInteira) {
      // Texto colado no campo todo dá para ler com contexto: "1234.56" é
      // decimal, "R$ 1.234,56" é dinheiro, "450 mil" é atalho. Colado no meio
      // de um número já formatado ("1.000" + "500"), vale a máscara, como se
      // fosse digitado; ler "1.000500" inteiro daria 1,0005.
      const lido = lerValorBR(bruto);
      if (lido !== null) {
        const texto = formatarDigitavel(lido, this.tipo());
        this.escrever(texto, texto.length);
        // O valor é o que o campo mostra: meses inteiros, dinheiro em centavos.
        this.emitir(lerDigitado(texto, this.tipo()).valor);
        return;
      }
    }
    this.aplicar(bruto, this.campo.selectionStart ?? bruto.length);
  }

  protected aoSair(): void {
    this.focado.set(false);
    const { situacao, valor } = this.digitado();
    // Ilegível fica como está, com erro, para a pessoa ver o que digitou.
    if (situacao !== 'invalido') this.escrever(formatarDigitavel(valor, this.tipo()));
  }

  private aplicar(bruto: string, cursor: number): void {
    const mascarado = mascararDigitacao(bruto, cursor, this.tipo());
    this.escrever(mascarado.texto, mascarado.cursor);
    const { situacao, valor } = lerDigitado(mascarado.texto, this.tipo());
    if (situacao !== 'invalido') this.emitir(valor);
  }

  private emitir(valor: number | null): void {
    if (Object.is(valor, this.conhecido)) return;
    this.conhecido = valor;
    this.valorChange.emit(valor);
  }

  private escrever(texto: string, cursor?: number): void {
    if (this.campo.value !== texto) this.campo.value = texto;
    if (cursor !== undefined && this.campo.ownerDocument.activeElement === this.campo) {
      this.campo.setSelectionRange(cursor, cursor);
    }
    this.texto.set(texto);
  }
}
