import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatSliderModule } from '@angular/material/slider';
import { dinheiro, meses as fmtMeses, pct } from '@construcao/calculo';

import { Indicador } from '../../../compartilhado/indicador/indicador';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';

@Component({
  selector: 'app-cenarios',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Indicador, MatIconModule, MatButtonModule, MatSliderModule],
  template: `
    @let r = resultado();
    @if (r) {
      <div class="conteudo secao">
        <!-- ----------------------------------------- ponto de ruptura -->
        <section class="cartao bloco ruptura" [attr.data-apertado]="apertado()">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Até onde dá para errar</h2></div>
          </header>
          @if (r.rupturaCustoPct === null) {
            <p class="ruptura__frase">
              Este projeto já não dá lucro nos números atuais, então não existe margem de erro a
              calcular. Ajuste o preço de venda, o terreno ou o padrão de acabamento.
            </p>
          } @else {
            <p class="ruptura__frase">
              O lucro zera se a obra estourar
              <strong>{{ pct(r.rupturaCustoPct) }}</strong>
              ou se o preço de venda cair
              <strong>{{ pct(r.rupturaPrecoPct) }}</strong
              >.
              @if (apertado()) {
                Isso é pouca folga: estouro de 10% em obra é rotina, não exceção.
              } @else {
                É uma folga razoável para uma obra residencial.
              }
            </p>
          }
        </section>

        <!-- ----------------------------------------- controles -->
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo">
              <h2>Mexa nos números e veja o que acontece</h2>
              @if (mexido()) {
                <button mat-button type="button" (click)="servico.zerarSensibilidade()">
                  <mat-icon>restart_alt</mat-icon>
                  Voltar ao previsto
                </button>
              }
            </div>
            <p class="cartao__apoio">
              Estes controles não alteram o seu projeto: servem para testar hipóteses. Todos os
              indicadores do app acompanham enquanto você arrasta.
            </p>
          </header>

          <div class="controles">
            <div class="controle">
              <label for="s-custo">
                Custo da obra
                <strong [class.num-vermelho]="sens().dCusto > 0" [class.num-verde]="sens().dCusto < 0">
                  {{ sens().dCusto > 0 ? '+' : '' }}{{ pct(sens().dCusto, 0) }}
                </strong>
              </label>
              <mat-slider class="centrado" min="-30" max="30" step="1" discrete>
                <input
                  id="s-custo"
                  matSliderThumb
                  [value]="sens().dCusto"
                  (valueChange)="servico.definirSensibilidade({ dCusto: $event })"
                />
              </mat-slider>
              <div class="escala" aria-hidden="true"><span>−30%</span><span>previsto</span><span>+30%</span></div>
            </div>

            <div class="controle">
              <label for="s-preco">
                Preço de venda
                <strong [class.num-vermelho]="sens().dPreco < 0" [class.num-verde]="sens().dPreco > 0">
                  {{ sens().dPreco > 0 ? '+' : '' }}{{ pct(sens().dPreco, 0) }}
                </strong>
              </label>
              <mat-slider class="centrado" min="-30" max="30" step="1" discrete>
                <input
                  id="s-preco"
                  matSliderThumb
                  [value]="sens().dPreco"
                  (valueChange)="servico.definirSensibilidade({ dPreco: $event })"
                />
              </mat-slider>
              <div class="escala" aria-hidden="true"><span>−30%</span><span>previsto</span><span>+30%</span></div>
            </div>

            <div class="controle">
              <label for="s-prazo">
                Atraso até vender
                <strong [class.num-vermelho]="sens().dPrazoMeses > 0">
                  @switch (sens().dPrazoMeses) {
                    @case (0) { nenhum }
                    @case (1) { +1 mês }
                    @default { +{{ sens().dPrazoMeses }} meses }
                  }
                </strong>
              </label>
              <mat-slider min="0" max="12" step="1" discrete>
                <input
                  id="s-prazo"
                  matSliderThumb
                  [value]="sens().dPrazoMeses"
                  (valueChange)="servico.definirSensibilidade({ dPrazoMeses: $event })"
                />
              </mat-slider>
              <div class="escala" aria-hidden="true"><span>no prazo</span><span>+12 meses</span></div>
            </div>
          </div>

          <div class="grade-indicadores">
            <app-indicador
              rotulo="Custo total"
              [valor]="dinheiro(r.custoTotal)"
              [explicacao]="comparar(r.custoTotal, base().custoTotal, true)"
            />
            <app-indicador
              rotulo="Lucro líquido"
              [valor]="dinheiro(r.lucroLiquido)"
              [explicacao]="comparar(r.lucroLiquido, base().lucroLiquido, false)"
              [tom]="r.lucroLiquido > 0 ? 'neutro' : 'vermelho'"
            />
            <app-indicador
              rotulo="Margem líquida"
              [valor]="pct(r.margemLiquida)"
              [explicacao]="'previsto: ' + pct(base().margemLiquida)"
              [tom]="r.semaforo === 'vermelho' ? 'vermelho' : r.semaforo === 'verde' ? 'verde' : 'amarelo'"
            />
            <app-indicador
              rotulo="Retorno anualizado"
              [valor]="pct(r.roiAnualizado)"
              [explicacao]="'previsto: ' + pct(base().roiAnualizado)"
            />
            <app-indicador
              rotulo="Caixa máximo"
              [valor]="dinheiro(r.picoDeCaixa)"
              [explicacao]="'no mês ' + r.mesDoPico"
            />
            <app-indicador
              rotulo="Prazo total"
              [valor]="fmtMeses(r.prazoTotalMeses)"
              [explicacao]="'previsto: ' + fmtMeses(base().prazoTotalMeses)"
            />
          </div>
        </section>

        <!-- ----------------------------------------- três cenários -->
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Pessimista, realista e otimista</h2></div>
            <p class="cartao__apoio">
              Gerados automaticamente a partir das referências. O pessimista é o que costuma
              acontecer de verdade quando é a primeira obra.
            </p>
          </header>

          <div class="rolagem">
            <table class="tabela tabela-cartoes tabela-cenarios">
              <thead>
                <tr>
                  <th>Cenário</th>
                  <th>Premissas</th>
                  <th class="num">Custo total</th>
                  <th class="num">Venda</th>
                  <th class="num">Lucro líquido</th>
                  <th class="num">Margem</th>
                </tr>
              </thead>
              <tbody>
                @for (c of cenarios(); track c.nome) {
                  <tr>
                    <td class="celula-principal">
                      <span class="etiqueta" [class]="'etiqueta--' + c.semaforo">{{ c.nome }}</span>
                    </td>
                    <td class="premissas">{{ premissas(c.sensibilidade) }}</td>
                    <td class="num valor" data-rotulo="Custo total">{{ dinheiro(c.custoTotal) }}</td>
                    <td class="num valor" data-rotulo="Venda">{{ dinheiro(c.precoVenda) }}</td>
                    <td class="num valor" data-rotulo="Lucro líquido" [class.num-vermelho]="c.lucroLiquido < 0">
                      {{ dinheiro(c.lucroLiquido) }}
                    </td>
                    <td class="num celula-canto margem" data-rotulo="Margem">
                      <strong>{{ pct(c.margemLiquida) }}</strong>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          @if (pessimistaNegativo()) {
            <p class="aviso aviso--atencao">
              <mat-icon>warning_amber</mat-icon>
              <span>
                No cenário pessimista este projeto dá prejuízo. Isso não significa que ele é ruim,
                mas significa que não há espaço para erro: ou você trava o custo da obra em
                contrato, ou negocia melhor o terreno antes de comprar.
              </span>
            </p>
          }
        </section>
      </div>
    }
  `,
  styles: `
    /* Uma frase só: o respiro de bloco (24 px) ficaria maior que ela. */
    .ruptura.bloco {
      gap: var(--espaco-2);
    }
    .ruptura {
      border-left: 4px solid var(--verde);
    }
    .ruptura[data-apertado='true'] {
      border-left-color: var(--amarelo);
    }
    .ruptura__frase {
      margin: 0;
      font-size: var(--t-corpo);
      line-height: 1.55;
    }
    .ruptura__frase strong {
      font-size: var(--t-secao);
      font-variant-numeric: tabular-nums;
    }
    .controles {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
      gap: var(--espaco-4) var(--espaco-6);
    }
    .controle {
      display: flex;
      flex-direction: column;
    }
    .controle label {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 0.5rem;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
    .controle label strong {
      font-size: var(--t-corpo);
      color: var(--texto);
      font-variant-numeric: tabular-nums;
    }
    /* O Material põe 8 px de margem dos lados; com width: 100% o trilho
       passava da coluna. Em bloco, ele ocupa a coluna menos as margens. */
    mat-slider {
      display: block;
      width: auto;
    }
    /* Nos dois controles de ±30% o meio é o previsto: o trilho todo neutro,
       para o azul até o meio não parecer "metade". */
    .centrado {
      --mat-slider-active-track-color: var(--mat-sys-surface-variant);
    }
    .escala {
      display: flex;
      justify-content: space-between;
      margin: -6px 8px 0;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      font-variant-numeric: tabular-nums;
    }
    .premissas {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
    @media (max-width: 680px) {
      /* Cartão: nome e margem em cima, premissas embaixo, e os três valores
         lado a lado. */
      .tabela-cenarios .celula-principal {
        align-items: flex-start;
      }
      .tabela-cenarios .celula-canto {
        order: 1;
      }
      .tabela-cenarios .premissas {
        order: 2;
        flex-basis: 100%;
      }
      .tabela-cenarios .valor {
        order: 3;
        flex: 1 1 calc(33% - var(--espaco-3));
      }
      .tabela-cenarios .margem strong {
        font-size: var(--t-secao);
      }
    }
  `,
})
export class Cenarios {
  protected readonly servico = inject(ProjetoAtivoService);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;
  protected readonly fmtMeses = fmtMeses;

  protected readonly resultado = this.servico.resultado;
  protected readonly cenarios = this.servico.cenarios;
  protected readonly sens = this.servico.sensibilidade;

  protected readonly mexido = computed(() => {
    const s = this.sens();
    return s.dCusto !== 0 || s.dPreco !== 0 || s.dPrazoMeses !== 0;
  });

  /** O cenário "Realista" é o projeto sem nenhuma sensibilidade aplicada. */
  protected readonly base = computed(() => {
    const realista = this.cenarios().find((c) => c.nome === 'Realista');
    const r = this.resultado();
    return {
      custoTotal: realista?.custoTotal ?? r?.custoTotal ?? 0,
      lucroLiquido: realista?.lucroLiquido ?? r?.lucroLiquido ?? 0,
      margemLiquida: realista?.margemLiquida ?? r?.margemLiquida ?? 0,
      roiAnualizado: realista?.roiAnualizado ?? r?.roiAnualizado ?? 0,
      prazoTotalMeses: (r?.prazoTotalMeses ?? 0) - this.sens().dPrazoMeses,
    };
  });

  protected readonly apertado = computed(() => {
    const r = this.resultado();
    return r?.rupturaCustoPct !== null && (r?.rupturaCustoPct ?? 0) < 10;
  });

  protected readonly pessimistaNegativo = computed(
    () => (this.cenarios().find((c) => c.nome === 'Pessimista')?.lucroLiquido ?? 0) < 0,
  );

  protected comparar(atual: number, referencia: number, custoEhRuim: boolean): string {
    const diferenca = atual - referencia;
    if (Math.abs(diferenca) < 1) return 'igual ao previsto';
    const sinal = diferenca > 0 ? '+' : '−';
    const direcao = custoEhRuim === diferenca > 0 ? 'pior' : 'melhor';
    return `${sinal}${dinheiro(Math.abs(diferenca)).replace('R$', 'R$')} que o previsto · ${direcao}`;
  }

  protected premissas(s: { dCusto: number; dPreco: number; dPrazoMeses: number }): string {
    const partes: string[] = [];
    if (s.dCusto) partes.push(`obra ${s.dCusto > 0 ? '+' : ''}${s.dCusto}%`);
    if (s.dPreco) partes.push(`preço ${s.dPreco > 0 ? '+' : ''}${s.dPreco}%`);
    if (s.dPrazoMeses) partes.push(`prazo ${s.dPrazoMeses > 0 ? '+' : ''}${s.dPrazoMeses} m`);
    return partes.length ? partes.join(' · ') : 'o que você planejou';
  }
}
