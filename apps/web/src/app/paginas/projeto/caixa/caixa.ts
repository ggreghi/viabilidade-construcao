import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { dinheiro, meses as fmtMeses, pct } from '@construcao/calculo';

import { Campo } from '../../../compartilhado/campo/campo';
import { Indicador } from '../../../compartilhado/indicador/indicador';
import { GraficoCaixa } from '../../../compartilhado/graficos/grafico-caixa';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';

@Component({
  selector: 'app-caixa',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Campo, Indicador, GraficoCaixa, MatIconModule],
  template: `
    @let p = projeto();
    @let r = resultado();
    @if (p && r) {
      <div class="conteudo secao">
        <div class="grade-indicadores">
          <app-indicador
            rotulo="Caixa máximo necessário"
            [valor]="dinheiro(r.picoDeCaixa)"
            [explicacao]="'no mês ' + r.mesDoPico + ' do projeto'"
            dica="O momento de maior exposição. É este valor que você precisa ter disponível, não o custo total."
            [tom]="faltaCaixa() ? 'vermelho' : 'neutro'"
          />
          <app-indicador
            rotulo="Capital próprio informado"
            [valor]="p.capitalProprio ? dinheiro(p.capitalProprio) : '—'"
            [explicacao]="p.capitalProprio ? (faltaCaixa() ? 'não cobre o pico' : 'cobre o pico da obra') : 'informe abaixo'"
            [tom]="faltaCaixa() ? 'vermelho' : p.capitalProprio ? 'verde' : 'neutro'"
          />
          <app-indicador
            rotulo="Retorno do capital"
            [valor]="r.paybackMeses ? fmtMeses(r.paybackMeses) : '—'"
            explicacao="quando o dinheiro volta"
            dica="Payback: o mês em que o saldo acumulado volta a ficar positivo."
          />
          <app-indicador
            rotulo="Entrada líquida na venda"
            [valor]="dinheiro(entradaLiquida())"
            explicacao="já sem corretagem e imposto"
          />
        </div>

        @if (faltaCaixa()) {
          <p class="aviso aviso--erro">
            <mat-icon>error_outline</mat-icon>
            <span>
              <strong>O seu capital não cobre o pico da obra.</strong>
              No mês {{ r.mesDoPico }} o projeto vai exigir {{ dinheiro(r.picoDeCaixa) }}, e você
              informou ter {{ dinheiro(p.capitalProprio ?? 0) }}. Faltam
              {{ dinheiro(r.picoDeCaixa - (p.capitalProprio ?? 0)) }}. Obra que para no meio custa
              mais caro do que obra cara: ou você alonga o cronograma, ou garante o financiamento
              antes de começar.
            </span>
          </p>
        }

        <section class="cartao">
          <div class="cartao__titulo"><h2>Quanto dinheiro você precisa ter, e quando</h2></div>
          <p class="cartao__apoio">
            A área abaixo da linha é o capital exposto. O desembolso é distribuído pelas etapas
            conforme o cronograma de obra — por isso a curva começa devagar, acelera no meio e
            desacelera no acabamento.
          </p>
          <app-grafico-caixa [fluxo]="r.fluxo" />
        </section>

        <section class="cartao">
          <div class="cartao__titulo"><h2>Prazos</h2></div>
          <div class="grade-campos">
            <app-campo
              rotulo="Capital próprio disponível"
              [valor]="p.capitalProprio"
              [referencia]="0"
              dica="Quanto você tem para colocar na obra."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.capitalProprio = $event))"
            />
            <app-campo
              rotulo="Prazo de obra"
              tipo="meses"
              sufixo="meses"
              [valor]="p.prazoObraMeses"
              [referencia]="12"
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.prazoObraMeses = $event))"
            />
            <app-campo
              rotulo="Prazo até vender"
              tipo="meses"
              sufixo="meses"
              [valor]="p.prazoVendaMeses"
              [referencia]="6"
              dica="Depois do habite-se, quanto tempo até fechar com o comprador."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.prazoVendaMeses = $event))"
            />
          </div>
        </section>

        <section class="cartao">
          <div class="cartao__titulo"><h2>Mês a mês</h2></div>
          <div class="rolagem">
            <table class="tabela">
              <thead>
                <tr>
                  <th class="num">Mês</th>
                  <th class="num">Saída</th>
                  <th class="num">Entrada</th>
                  <th class="num">Saldo do mês</th>
                  <th class="num">Acumulado</th>
                  <th class="num">Obra prevista</th>
                </tr>
              </thead>
              <tbody>
                @for (f of r.fluxo; track f.mes) {
                  <tr [class.pico]="f.mes === r.mesDoPico" [class.venda]="f.entrada > 0">
                    <td class="num">{{ f.mes }}</td>
                    <td class="num">{{ f.saida > 0 ? dinheiro(f.saida) : '—' }}</td>
                    <td class="num">{{ f.entrada > 0 ? dinheiro(f.entrada) : '—' }}</td>
                    <td class="num" [class.num-vermelho]="f.saldo < 0">{{ dinheiro(f.saldo) }}</td>
                    <td class="num" [class.num-vermelho]="f.acumulado < 0" [class.num-verde]="f.acumulado > 0">
                      <strong>{{ dinheiro(f.acumulado) }}</strong>
                    </td>
                    <td class="num suave">{{ pct(f.avancoAcumulado, 0) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p class="legenda-tabela">
            A linha destacada em vermelho é o mês de maior necessidade de caixa; a em verde é o
            recebimento da venda.
          </p>
        </section>
      </div>
    }
  `,
  styles: `
    .cartao {
      display: flex;
      flex-direction: column;
      gap: 0.7rem;
    }
    .cartao__titulo h2 {
      font-size: 1rem;
    }
    .cartao__apoio {
      margin-bottom: 0;
    }
    .suave {
      color: var(--texto-suave);
    }
    tr.pico td {
      background: color-mix(in srgb, var(--vermelho-fundo) 55%, transparent);
    }
    tr.venda td {
      background: color-mix(in srgb, var(--verde-fundo) 55%, transparent);
    }
    .legenda-tabela {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
    }
  `,
})
export class Caixa {
  private readonly servico = inject(ProjetoAtivoService);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;
  protected readonly fmtMeses = fmtMeses;

  protected readonly projeto = this.servico.projeto;
  protected readonly resultado = this.servico.resultado;
  protected readonly podeEditar = this.servico.podeEditar;

  protected readonly faltaCaixa = computed(() => {
    const p = this.projeto();
    const r = this.resultado();
    return !!p?.capitalProprio && !!r && r.picoDeCaixa > p.capitalProprio;
  });

  protected readonly entradaLiquida = computed(() => {
    const r = this.resultado();
    if (!r) return 0;
    return r.precoVenda - r.corretagem - r.custoVendaFixo - r.tributo.total;
  });

  protected alterar(mutacao: Parameters<ProjetoAtivoService['alterar']>[0]): void {
    this.servico.alterar(mutacao);
  }
}
