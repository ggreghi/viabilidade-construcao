import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { dinheiro, type FluxoMes } from '@construcao/calculo';

const R = 14;
const T = 16;
const B = 26;

/**
 * Saldo de caixa acumulado, mês a mês.
 *
 * É o gráfico que responde à pergunta mais prática do negócio: quanto dinheiro
 * eu preciso ter, em que mês, e quando ele volta. A área abaixo de zero é o
 * capital exposto; o ponto mais fundo é o pico, marcado no gráfico e escrito
 * por extenso na legenda, porque é o número que determina se a obra para no
 * meio.
 *
 * O desenho acompanha a largura real do quadro (1 unidade = 1 px), como a
 * curva S: o texto fica em 11 e 13 px em qualquer tela, em vez de encolher
 * junto com o gráfico até sumir no celular.
 *
 * SVG escrito à mão, sem biblioteca de gráficos.
 */
@Component({
  selector: 'app-grafico-caixa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let g = geometria();
    @let d = dims();
    @if (!g) {
      <p class="vazio">Informe a área construída e o prazo para ver o fluxo de caixa.</p>
    } @else {
      <figure class="moldura">
        <svg
          [attr.viewBox]="'0 0 ' + d.w + ' ' + d.h"
          [attr.height]="d.h"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          [attr.aria-label]="descricao()"
        >
          <!-- faixas de referência -->
          @for (t of g.marcas; track t.valor) {
            <line class="grade" [attr.x1]="g.esquerda" [attr.x2]="d.w - R" [attr.y1]="t.y" [attr.y2]="t.y" />
            <text class="rotulo-eixo" [attr.x]="g.esquerda - 8" [attr.y]="t.y + 4" text-anchor="end">
              {{ t.texto }}
            </text>
          }

          <!-- capital exposto -->
          <path class="area" [attr.d]="g.area" />
          <path class="linha" [attr.d]="g.linha" />

          <!-- linha do zero -->
          <line class="zero" [attr.x1]="g.esquerda" [attr.x2]="d.w - R" [attr.y1]="g.yZero" [attr.y2]="g.yZero" />

          <!-- pico de necessidade de caixa: o valor vai na legenda -->
          <g class="pico" [attr.display]="g.pico.valor < 0 ? null : 'none'">
            <line [attr.x1]="g.pico.x" [attr.x2]="g.pico.x" [attr.y1]="g.yZero" [attr.y2]="g.pico.y" />
            <circle [attr.cx]="g.pico.x" [attr.cy]="g.pico.y" r="4.5" />
            <text [attr.x]="g.pico.rotuloX" [attr.y]="g.pico.y - 10" [attr.text-anchor]="g.pico.ancora">
              pico
            </text>
          </g>

          <!-- meses -->
          @for (m of g.mesesEixo; track m.mes) {
            <text class="rotulo-eixo" [attr.x]="m.x" [attr.y]="d.h - 8" text-anchor="middle">
              {{ m.mes }}
            </text>
          }
        </svg>

        <figcaption class="legenda">
          <span class="chave chave--saldo">Saldo acumulado, por mês do projeto</span>
          @if (g.pico.valor < 0) {
            <span class="chave chave--pico">
              Pico: {{ dinheiro(-g.pico.valor) }} no mês {{ g.pico.mes }}
            </span>
          }
        </figcaption>
      </figure>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .moldura {
      margin: 0;
      width: 100%;
    }
    svg {
      width: 100%;
      display: block;
      overflow: visible;
    }
    .grade {
      stroke: var(--borda);
      stroke-width: 1;
      stroke-dasharray: 3 4;
    }
    .zero {
      stroke: var(--texto-suave);
      stroke-width: 1.2;
    }
    .area {
      fill: var(--serie-0);
      opacity: 0.16;
    }
    .linha {
      fill: none;
      stroke: var(--serie-0);
      stroke-width: 2.4;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    .pico line {
      stroke: var(--vermelho);
      stroke-width: 1.2;
      stroke-dasharray: 2 3;
    }
    .pico circle {
      fill: var(--vermelho);
    }
    .pico text {
      fill: var(--vermelho);
      font-size: var(--t-apoio);
      font-weight: 650;
    }
    .rotulo-eixo {
      fill: var(--texto-suave);
      font-size: var(--t-rotulo);
      font-variant-numeric: tabular-nums;
    }
    .legenda {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espaco-1) var(--espaco-4);
      margin-top: var(--espaco-3);
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
    .chave {
      display: inline-flex;
      align-items: center;
      gap: var(--espaco-2);
    }
    .chave::before {
      content: '';
      flex: none;
    }
    .chave--saldo::before {
      width: 14px;
      height: 3px;
      border-radius: 2px;
      background: var(--serie-0);
    }
    .chave--pico {
      color: var(--vermelho);
      font-weight: 600;
    }
    .chave--pico::before {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--vermelho);
    }
    .vazio {
      margin: 0;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
  `,
})
export class GraficoCaixa {
  readonly fluxo = input.required<FluxoMes[]>();

  protected readonly R = R;
  protected readonly dinheiro = dinheiro;

  /** Largura medida do quadro; 760 só até a primeira medição. */
  private readonly largura = signal(760);

  /** Altura proporcional, entre 200 px (celular) e 300 px (desktop largo). */
  protected readonly dims = computed(() => {
    const w = Math.max(260, this.largura());
    return { w, h: Math.round(Math.min(300, Math.max(200, w * 0.3))) };
  });

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const observador = new ResizeObserver(([entrada]) => {
        const w = Math.round(entrada?.contentRect.width ?? 0);
        if (w > 0) this.largura.set(w);
      });
      observador.observe(host);
      destroyRef.onDestroy(() => observador.disconnect());
    });
  }

  protected readonly geometria = computed(() => {
    const fluxo = this.fluxo();
    if (fluxo.length < 2) return null;

    const { w, h } = this.dims();
    const valores = fluxo.map((f) => f.acumulado);
    const minimo = Math.min(0, ...valores);
    const maximo = Math.max(0, ...valores);
    const amplitude = maximo - minimo || 1;

    // Margem esquerda do tamanho do maior rótulo de valor (≈ 6,2 px por
    // caractere a 11 px), para "-R$ 1.250.000" não sair do quadro.
    const textos = [maximo, minimo].map((v) => dinheiro(v));
    const L = Math.max(48, Math.ceil(Math.max(...textos.map((t) => t.length)) * 6.2) + 14);

    const interna = w - L - R;
    const altura = h - T - B;
    const x = (i: number) => L + (i / (fluxo.length - 1)) * interna;
    const y = (v: number) => T + altura - ((v - minimo) / amplitude) * altura;

    const pontos = fluxo.map((f, i) => `${x(i).toFixed(1)},${y(f.acumulado).toFixed(1)}`);
    const linha = `M ${pontos.join(' L ')}`;
    const yZero = y(0);
    const area = `${linha} L ${x(fluxo.length - 1).toFixed(1)},${yZero.toFixed(1)} L ${x(0).toFixed(1)},${yZero.toFixed(1)} Z`;

    const indicePico = valores.indexOf(minimo);
    const iPico = indicePico >= 0 ? indicePico : 0;
    const xPico = x(iPico);
    // "pico" à direita do ponto; perto da borda direita, à esquerda.
    const perto = xPico > w - R - 48;

    // Máximo, zero e mínimo; um rótulo a menos de 16 px do zero sairia
    // encavalado com ele.
    const marcas = [
      { valor: 0, y: yZero, texto: dinheiro(0) },
      ...[maximo, minimo]
        .filter((v) => v !== 0 && Math.abs(y(v) - yZero) >= 16)
        .map((valor) => ({ valor, y: y(valor), texto: dinheiro(valor) })),
    ];

    // Um rótulo de mês a cada 44 px, no mínimo; o último sempre aparece e o
    // que cairia colado nele sai.
    const cabem = Math.max(2, Math.floor(interna / 44));
    const passo = Math.max(1, Math.ceil(fluxo.length / cabem));
    const ultimo = fluxo.length - 1;
    const mesesEixo = fluxo
      .map((f, i) => ({ mes: f.mes, x: x(i), i }))
      .filter(({ i, x: xi }) => i === ultimo || (i % passo === 0 && x(ultimo) - xi >= 28));

    return {
      esquerda: L,
      linha,
      area,
      yZero,
      marcas,
      mesesEixo,
      pico: {
        x: xPico,
        y: y(minimo),
        valor: minimo,
        mes: fluxo[iPico]?.mes ?? 0,
        ancora: (perto ? 'end' : 'start') as 'start' | 'end',
        rotuloX: perto ? xPico - 8 : xPico + 8,
      },
    };
  });

  protected readonly descricao = computed(() => {
    const fluxo = this.fluxo();
    if (!fluxo.length) return 'Fluxo de caixa';
    const minimo = Math.min(0, ...fluxo.map((f) => f.acumulado));
    const fim = fluxo[fluxo.length - 1]?.acumulado ?? 0;
    // Saldo que nunca fica negativo não tem pico; e dinheiro(-0) sairia "-R$ 0".
    const pico = minimo < 0 ? ` Necessidade máxima de ${dinheiro(-minimo)},` : ' O saldo não fica negativo;';
    return `Saldo de caixa acumulado ao longo de ${fluxo.length - 1} meses.${pico} saldo final de ${dinheiro(fim)}.`;
  });
}
