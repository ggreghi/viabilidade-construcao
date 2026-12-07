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
import { pct, type FluxoMes } from '@construcao/calculo';

const L = 40;
const R = 14;
const T = 16;
const B = 26;

/**
 * Curva S planejada contra o andamento real.
 *
 * A linha é o desembolso previsto da obra, acumulado mês a mês. As duas
 * marcações horizontais são onde a obra está hoje: quanto já foi pago e quanto
 * está fisicamente pronto. Quando a marca do dinheiro fica acima da marca da
 * obra, é o primeiro sinal de orçamento furado — e é por isso que as duas
 * aparecem na mesma escala.
 *
 * O desenho acompanha a largura real do quadro (1 unidade = 1 px): o texto
 * fica em 11 e 13 px em qualquer tela, em vez de encolher junto com o
 * gráfico até sumir no celular.
 */
@Component({
  selector: 'app-grafico-curva-s',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let g = geometria();
    @let d = dims();
    @if (!g) {
      <p class="vazio">Informe a área construída e o prazo de obra para ver a curva.</p>
    } @else {
      <figure class="moldura">
        <svg
          [attr.viewBox]="'0 0 ' + d.w + ' ' + d.h"
          [attr.height]="d.h"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          [attr.aria-label]="descricao()"
        >
          @for (t of g.marcasY; track t.valor) {
            <line class="grade" [attr.x1]="L" [attr.x2]="d.w - R" [attr.y1]="t.y" [attr.y2]="t.y" />
            <text class="rotulo-eixo" [attr.x]="L - 7" [attr.y]="t.y + 4" text-anchor="end">{{ t.valor }}%</text>
          }

          <path class="area" [attr.d]="g.area" />
          <path class="linha" [attr.d]="g.linha" />

          <g class="marca marca--financeiro">
            <line [attr.x1]="L" [attr.x2]="d.w - R" [attr.y1]="g.yFinanceiro" [attr.y2]="g.yFinanceiro" />
            <text [attr.x]="d.w - R" [attr.y]="g.yFinanceiro - 6" text-anchor="end">
              pago: {{ pct(financeiroAtual()) }}
            </text>
          </g>

          <g class="marca marca--fisico">
            <line [attr.x1]="L" [attr.x2]="d.w - R" [attr.y1]="g.yFisico" [attr.y2]="g.yFisico" />
            <text [attr.x]="d.w - R" [attr.y]="g.yFisico + 16" text-anchor="end">
              obra pronta: {{ pct(fisicoAtual()) }}
            </text>
          </g>

          @for (m of g.mesesEixo; track m.mes) {
            <text class="rotulo-eixo" [attr.x]="m.x" [attr.y]="d.h - 8" text-anchor="middle">{{ m.mes }}</text>
          }
        </svg>

        <figcaption class="legenda">
          <span class="chave chave--previsto">Desembolso previsto</span>
          <span class="chave chave--financeiro">Já pago</span>
          <span class="chave chave--fisico">Obra pronta</span>
        </figcaption>
      </figure>
    }
  `,
  styles: `
    :host { display: block; }
    .moldura { margin: 0; width: 100%; }
    svg { width: 100%; display: block; overflow: visible; }
    .grade { stroke: var(--borda); stroke-width: 1; stroke-dasharray: 3 4; }
    .area { fill: var(--serie-0); opacity: 0.14; }
    .linha { fill: none; stroke: var(--serie-0); stroke-width: 2.4; stroke-linejoin: round; }
    .marca line { stroke-width: 1.6; stroke-dasharray: 5 4; }
    .marca text { font-size: var(--t-apoio); font-weight: 600; }
    .marca--financeiro line { stroke: var(--serie-3); }
    .marca--financeiro text { fill: var(--serie-3); }
    .marca--fisico line { stroke: var(--verde); }
    .marca--fisico text { fill: var(--verde); }
    .rotulo-eixo { fill: var(--texto-suave); font-size: var(--t-rotulo); font-variant-numeric: tabular-nums; }
    .legenda {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem 1rem;
      margin-top: 0.5rem;
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
    }
    .chave { display: inline-flex; align-items: center; gap: 0.35rem; }
    .chave::before {
      content: '';
      width: 14px;
      height: 3px;
      border-radius: 2px;
      background: currentColor;
    }
    .chave--previsto { color: var(--serie-0); }
    .chave--financeiro { color: var(--serie-3); }
    .chave--fisico { color: var(--verde); }
    .vazio { margin: 0; font-size: var(--t-apoio); color: var(--texto-suave); }
  `,
})
export class GraficoCurvaS {
  readonly fluxo = input.required<FluxoMes[]>();
  readonly fisicoAtual = input<number>(0);
  readonly financeiroAtual = input<number>(0);

  protected readonly L = L;
  protected readonly R = R;
  protected readonly pct = pct;

  /** Largura medida do quadro; 760 só até a primeira medição. */
  private readonly largura = signal(760);

  /** Altura proporcional, entre 200 px (celular) e 300 px (desktop largo). */
  protected readonly dims = computed(() => {
    const w = Math.max(260, this.largura());
    return { w, h: Math.round(Math.min(300, Math.max(200, w * 0.28))) };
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
    // Só os meses de obra interessam aqui; o período de venda não tem desembolso.
    const fluxo = this.fluxo().filter((f) => f.mes > 0 && f.avancoAcumulado < 100.0001);
    const pontosFluxo = fluxo.length >= 2 ? fluxo : this.fluxo().filter((f) => f.mes > 0);
    if (pontosFluxo.length < 2) return null;

    const { w, h } = this.dims();
    const interna = w - L - R;
    const altura = h - T - B;
    const x = (i: number) => L + (i / (pontosFluxo.length - 1)) * interna;
    const y = (v: number) => T + altura - (Math.min(100, Math.max(0, v)) / 100) * altura;

    const pontos = pontosFluxo.map(
      (f, i) => `${x(i).toFixed(1)},${y(f.avancoAcumulado).toFixed(1)}`,
    );
    const linha = `M ${pontos.join(' L ')}`;
    const base = y(0);
    const area = `${linha} L ${x(pontosFluxo.length - 1).toFixed(1)},${base.toFixed(1)} L ${x(0).toFixed(1)},${base.toFixed(1)} Z`;

    // Um rótulo de mês a cada 44 px, no mínimo, para não encavalar.
    const cabem = Math.max(2, Math.floor(interna / 44));
    const passo = Math.max(1, Math.ceil(pontosFluxo.length / cabem));
    const ultimo = pontosFluxo.length - 1;
    const mesesEixo = pontosFluxo
      .map((f, i) => ({ mes: f.mes, x: x(i), i }))
      // O último mês sempre aparece; o rótulo que cairia colado nele sai.
      .filter(({ i, x: xi }) => i === ultimo || (i % passo === 0 && x(ultimo) - xi >= 28));

    return {
      linha,
      area,
      marcasY: [0, 25, 50, 75, 100].map((valor) => ({ valor, y: y(valor) })),
      mesesEixo,
      yFisico: y(this.fisicoAtual()),
      yFinanceiro: y(this.financeiroAtual()),
    };
  });

  protected readonly descricao = computed(
    () =>
      `Curva S da obra. Já foram pagos ${pct(this.financeiroAtual())} do orçamento e ${pct(this.fisicoAtual())} da obra está pronta.`,
  );
}
