import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { dinheiro, type FluxoMes } from '@construcao/calculo';

const L = 56;
const R = 14;
const T = 16;
const B = 28;
const LARGURA = 760;
const ALTURA = 250;

/**
 * Saldo de caixa acumulado, mês a mês.
 *
 * É o gráfico que responde à pergunta mais prática do negócio: quanto dinheiro
 * eu preciso ter, em que mês, e quando ele volta. A área abaixo de zero é o
 * capital exposto; o ponto mais fundo é o pico, anotado no gráfico porque é o
 * número que determina se a obra para no meio.
 *
 * SVG escrito à mão, sem biblioteca de gráficos.
 */
@Component({
  selector: 'app-grafico-caixa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let g = geometria();
    @if (!g) {
      <p class="vazio">Informe a área construída e o prazo para ver o fluxo de caixa.</p>
    } @else {
      <figure class="moldura">
        <svg
          [attr.viewBox]="'0 0 ' + LARGURA + ' ' + ALTURA"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          [attr.aria-label]="descricao()"
        >
          <!-- faixas de referência -->
          @for (t of g.marcas; track t.valor) {
            <line class="grade" [attr.x1]="g.esquerda" [attr.x2]="LARGURA - R" [attr.y1]="t.y" [attr.y2]="t.y" />
            <text class="rotulo-eixo" [attr.x]="g.esquerda - 8" [attr.y]="t.y + 3.5" text-anchor="end">
              {{ t.texto }}
            </text>
          }

          <!-- capital exposto -->
          <path class="area" [attr.d]="g.area" />
          <path class="linha" [attr.d]="g.linha" />

          <!-- linha do zero -->
          <line class="zero" [attr.x1]="g.esquerda" [attr.x2]="LARGURA - R" [attr.y1]="g.yZero" [attr.y2]="g.yZero" />

          <!-- pico de necessidade de caixa -->
          <g class="pico">
            <line [attr.x1]="g.pico.x" [attr.x2]="g.pico.x" [attr.y1]="g.yZero" [attr.y2]="g.pico.y" />
            <circle [attr.cx]="g.pico.x" [attr.cy]="g.pico.y" r="4" />
            <text
              [attr.x]="g.pico.ancoraX"
              [attr.y]="g.pico.y + 16"
              [attr.text-anchor]="g.pico.ancora"
            >
              pico: {{ dinheiro(-g.pico.valor) }} (mês {{ g.pico.mes }})
            </text>
          </g>

          <!-- meses -->
          @for (m of g.mesesEixo; track m.mes) {
            <text class="rotulo-eixo" [attr.x]="m.x" [attr.y]="ALTURA - 9" text-anchor="middle">
              {{ m.mes }}
            </text>
          }
          <text class="rotulo-eixo rotulo-eixo--titulo" [attr.x]="LARGURA - R" [attr.y]="ALTURA - 9" text-anchor="end">
            mês
          </text>
        </svg>
      </figure>
    }
  `,
  styles: `
    .moldura {
      margin: 0;
      width: 100%;
    }
    svg {
      width: 100%;
      height: auto;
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
      font-size: 11px;
      font-weight: 600;
    }
    .rotulo-eixo {
      fill: var(--texto-suave);
      font-size: 10px;
      font-variant-numeric: tabular-nums;
    }
    .rotulo-eixo--titulo {
      font-style: italic;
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

  protected readonly LARGURA = LARGURA;
  protected readonly ALTURA = ALTURA;
  protected readonly R = R;
  protected readonly dinheiro = dinheiro;

  protected readonly geometria = computed(() => {
    const fluxo = this.fluxo();
    if (fluxo.length < 2) return null;

    const interna = LARGURA - L - R;
    const altura = ALTURA - T - B;

    const valores = fluxo.map((f) => f.acumulado);
    const minimo = Math.min(0, ...valores);
    const maximo = Math.max(0, ...valores);
    const amplitude = maximo - minimo || 1;

    const x = (i: number) => L + (i / (fluxo.length - 1)) * interna;
    const y = (v: number) => T + altura - ((v - minimo) / amplitude) * altura;

    const pontos = fluxo.map((f, i) => `${x(i).toFixed(1)},${y(f.acumulado).toFixed(1)}`);
    const linha = `M ${pontos.join(' L ')}`;
    const yZero = y(0);
    const area = `${linha} L ${x(fluxo.length - 1).toFixed(1)},${yZero.toFixed(1)} L ${x(0).toFixed(1)},${yZero.toFixed(1)} Z`;

    const indicePico = valores.indexOf(minimo);
    const iPico = indicePico >= 0 ? indicePico : 0;
    const xPico = x(iPico);
    // Aproxima o rótulo da borda sem deixá-lo sair do gráfico.
    const perto = xPico > LARGURA - 180;
    const ancora: 'start' | 'end' = perto ? 'end' : 'start';

    const marcas = [maximo, minimo].filter((v) => Math.abs(v) > 0.5).map((valor) => ({
      valor,
      y: y(valor),
      texto: dinheiro(valor),
    }));

    // No máximo 13 rótulos de mês, senão vira borrão no celular.
    const passo = Math.max(1, Math.ceil(fluxo.length / 13));
    const mesesEixo = fluxo
      .map((f, i) => ({ mes: f.mes, x: x(i), i }))
      .filter(({ i }) => i % passo === 0 || i === fluxo.length - 1);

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
        ancora,
        ancoraX: perto ? xPico - 8 : xPico + 8,
      },
    };
  });

  protected readonly descricao = computed(() => {
    const fluxo = this.fluxo();
    if (!fluxo.length) return 'Fluxo de caixa';
    const minimo = Math.min(0, ...fluxo.map((f) => f.acumulado));
    const fim = fluxo[fluxo.length - 1]?.acumulado ?? 0;
    return `Saldo de caixa acumulado ao longo de ${fluxo.length - 1} meses. Necessidade máxima de ${dinheiro(-minimo)}, saldo final de ${dinheiro(fim)}.`;
  });
}
