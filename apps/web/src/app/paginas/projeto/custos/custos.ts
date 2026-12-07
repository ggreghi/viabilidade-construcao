import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { dinheiro, formatarDigitavel, pct, type LinhaCusto } from '@construcao/calculo';

import { Campo } from '../../../compartilhado/campo/campo';
import { ValorDigitado } from '../../../compartilhado/campo/valor-digitado';
import { Indicador } from '../../../compartilhado/indicador/indicador';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { ReferenciasService } from '../../../nucleo/referencias.service';

type Grupo = 'preObra' | 'indiretos';

@Component({
  selector: 'app-custos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    Campo,
    ValorDigitado,
    Indicador,
    MatIconModule,
    MatCheckboxModule,
    MatTooltipModule,
  ],
  template: `
    @let p = projeto();
    @let r = resultado();
    @if (p && r) {
      <div class="conteudo secao">
        <div class="grade-indicadores">
          <app-indicador
            rotulo="Projetos e legalização"
            [valor]="dinheiro(r.custoPreObra)"
            [explicacao]="pct(participacao(r.custoPreObra)) + ' do custo total'"
          />
          <app-indicador
            rotulo="Custos indiretos"
            [valor]="dinheiro(r.custoIndireto)"
            [explicacao]="pct(participacao(r.custoIndireto)) + ' do custo total'"
          />
          <app-indicador
            rotulo="Contingência"
            [valor]="dinheiro(r.contingencia)"
            [explicacao]="pct(p.pctContingencia ?? referencias().pctContingencia) + ' sobre obra e indiretos'"
          />
          <app-indicador
            rotulo="Juros do capital"
            [valor]="dinheiro(r.custoFinanceiro)"
            [explicacao]="r.custoFinanceiro > 0 ? 'sobre o valor financiado' : 'sem financiamento'"
          />
        </div>

        <!-- --------------------------------------------- pré-obra -->
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Projetos e legalização</h2></div>
            <p class="cartao__apoio">
              O que precisa estar resolvido antes e depois da obra para a casa poder ser vendida.
              Os itens marcados com
              <mat-icon class="marca-esquecido" aria-hidden="true">priority_high</mat-icon
              ><span class="sr-only">um ponto de exclamação</span>
              são os que quase todo mundo esquece — e custam caro quando aparecem no fim.
            </p>
          </header>
          <ng-container
            [ngTemplateOutlet]="tabela"
            [ngTemplateOutletContext]="{ grupo: 'preObra', linhas: linhasPreObra(), total: r.custoPreObra }"
          />
        </section>

        <!-- --------------------------------------------- indiretos -->
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Custos indiretos</h2></div>
            <p class="cartao__apoio">
              O que corre em paralelo à obra e não aparece em nenhuma etapa. São pequenos
              individualmente e somam bastante no fim.
            </p>
          </header>
          <ng-container
            [ngTemplateOutlet]="tabela"
            [ngTemplateOutletContext]="{ grupo: 'indiretos', linhas: linhasIndiretos(), total: r.custoIndireto }"
          />
        </section>

        <!-- --------------------------------------------- contingência e capital -->
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Contingência e custo do capital</h2></div>
            <p class="cartao__apoio">
              Dois custos invisíveis que decidem se a obra chega ao fim: a reserva para o
              imprevisto e o preço do dinheiro parado.
            </p>
          </header>

          <div class="grade-campos">
            <app-campo
              rotulo="Contingência"
              tipo="percentual"
              sufixo="%"
              [valor]="p.pctContingencia"
              [referencia]="referencias().pctContingencia"
              dica="De 8% a 12% sobre obra e indiretos. Obra sem reserva é a causa número um de obra parada."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.pctContingencia = $event))"
            />
            <app-campo
              rotulo="Valor financiado"
              [valor]="p.financiamento.valor"
              [referencia]="0"
              dica="Capital de terceiros. Deixe em branco se é tudo seu."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.financiamento.valor = $event))"
            />
            <app-campo
              rotulo="Juros"
              tipo="percentual"
              sufixo="% ao mês"
              [valor]="p.financiamento.taxaMensal"
              [referencia]="1.2"
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.financiamento.taxaMensal = $event))"
            />
            <app-campo
              rotulo="Prazo do financiamento"
              tipo="meses"
              sufixo="meses"
              [valor]="p.financiamento.meses"
              [referencia]="r.prazoTotalMeses"
              nomeReferencia="Prazo total do projeto"
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.financiamento.meses = $event))"
            />
          </div>

          @if ((p.financiamento.valor ?? 0) > 0 && r.custoFinanceiro > 0) {
            <p class="aviso aviso--info">
              <mat-icon>info_outline</mat-icon>
              <span>
                Os juros somam <strong>{{ dinheiro(r.custoFinanceiro) }}</strong> ao custo do
                projeto — {{ pct(participacao(r.custoFinanceiro)) }} do total. Em compensação, seu
                capital próprio exposto cai para {{ dinheiro(r.capitalInvestido) }}, o que melhora
                o retorno sobre o que é seu.
              </span>
            </p>
          }
        </section>
      </div>
    }

    <!--
      Tabela reaproveitada pelos dois grupos de custo. A caixa "Aplica?" vem
      primeiro, como numa lista de conferência: no celular ela fica ao lado do
      nome, e a ordem do Tab é a mesma da leitura.
    -->
    <ng-template #tabela let-grupo="grupo" let-linhas="linhas" let-total="total">
      <div class="rolagem">
        <table class="tabela tabela-custos tabela-cartoes">
          <thead>
            <tr>
              <th class="aplica">Aplica?</th>
              <th>Item</th>
              <th class="num">Previsto</th>
              <th class="num">Pago</th>
            </tr>
          </thead>
          <tbody>
            @for (l of linhas; track l.id) {
              <tr [class.desligada]="!l.aplicavel">
                <td class="aplica">
                  <mat-checkbox
                    [checked]="l.aplicavel"
                    [disabled]="!podeEditar()"
                    [attr.aria-label]="'Este projeto tem ' + l.nome"
                    (change)="alternarAplicavel(grupo, l.id)"
                  />
                </td>
                <td class="celula-principal">
                  <span class="item__nome">
                    {{ l.nome }}
                    @if (l.destaque) {
                      <mat-icon
                        class="marca-esquecido"
                        aria-hidden="true"
                        matTooltip="Custo que iniciantes costumam esquecer"
                        >priority_high</mat-icon
                      >
                      <span class="sr-only">(custo que iniciantes costumam esquecer)</span>
                    }
                  </span>
                  @if (l.nota) {
                    <span class="item__nota">{{ l.nota }}</span>
                  }
                </td>
                <td class="num" data-rotulo="Previsto">
                  @if (l.aplicavel) {
                    <label
                      class="campo-compacto"
                      [class.campo-compacto--estimado]="l.valor === null && redondo(l.referencia) !== 0"
                    >
                      <input
                        appValor="moeda"
                        #previsto="appValor"
                        [valor]="l.valor"
                        [placeholder]="formatarDigitavel(redondo(l.referencia), 'moeda')"
                        [disabled]="!podeEditar()"
                        [attr.aria-label]="'Previsto em ' + l.nome"
                        [attr.aria-invalid]="previsto.invalido() || null"
                        (valorChange)="definir(grupo, l.id, 'valor', $event)"
                      />
                    </label>
                  } @else {
                    <span class="suave" aria-hidden="true">—</span><span class="sr-only">Não se aplica</span>
                  }
                </td>
                <td class="num" data-rotulo="Pago">
                  @if (l.aplicavel) {
                    <label class="campo-compacto">
                      <input
                        appValor="moeda"
                        #pago="appValor"
                        [valor]="l.pago || null"
                        placeholder="0"
                        [disabled]="!podeEditar()"
                        [attr.aria-label]="'Pago em ' + l.nome"
                        [attr.aria-invalid]="pago.invalido() || null"
                        (valorChange)="definir(grupo, l.id, 'pago', $event)"
                      />
                    </label>
                  } @else {
                    <span class="suave" aria-hidden="true">—</span><span class="sr-only">Não se aplica</span>
                  }
                </td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr>
              <td class="aplica so-desktop"></td>
              <td class="celula-principal"><strong>Total</strong></td>
              <td class="num" data-rotulo="Previsto">
                <strong>{{ dinheiro(total) }}</strong>
              </td>
              <td class="num" data-rotulo="Pago">
                <strong>{{ dinheiro(totalPago(grupo)) }}</strong>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </ng-template>
  `,
  styles: `
    .marca-esquecido {
      font-size: 16px;
      width: 16px;
      height: 16px;
      vertical-align: -0.2em;
      color: var(--amarelo);
      flex: none;
    }
    .suave {
      color: var(--texto-suave);
    }

    /* Colunas de valor com largura fixa: as duas tabelas da página alinham
       Previsto e Pago na mesma vertical. */
    .tabela-custos .aplica {
      width: 68px;
      text-align: center;
    }
    .tabela-custos .num {
      width: 164px;
    }
    /* O "!" acompanha a última palavra quando o nome quebra. */
    .item__nome {
      display: block;
    }
    .item__nome .marca-esquecido {
      margin-left: 2px;
    }
    .item__nota {
      display: block;
      max-width: 60ch;
      margin-top: 2px;
      font-size: var(--t-apoio);
      line-height: 1.4;
      color: var(--texto-suave);
    }
    /* Item que não se aplica: nome em cinza e só um traço no lugar dos
       valores. Sem opacidade, que derrubaria o contraste do texto. */
    tr.desligada .item__nome {
      color: var(--texto-suave);
    }
    tfoot td {
      border-bottom: 0;
      border-top: 2px solid var(--borda-forte);
      font-variant-numeric: tabular-nums;
    }

    @media (max-width: 680px) {
      /* A caixa fica no começo da primeira linha do cartão, alinhada ao nome;
         a margem negativa compensa o respiro interno do checkbox. */
      table.tabela-cartoes td.aplica {
        flex: 0 0 auto;
        width: auto;
        align-self: flex-start;
        margin: -10px -8px 0 -11px;
      }
      table.tabela-cartoes td.celula-principal {
        align-self: flex-start;
      }
      /* No celular, item desligado é só a caixa e o nome. */
      tr.desligada td.num {
        display: none;
      }
      tfoot td {
        border-top: 0;
      }
    }
  `,
})
export class Custos {
  private readonly servico = inject(ProjetoAtivoService);
  private readonly refs = inject(ReferenciasService);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;
  protected readonly formatarDigitavel = formatarDigitavel;

  protected readonly projeto = this.servico.projeto;
  protected readonly resultado = this.servico.resultado;
  protected readonly podeEditar = this.servico.podeEditar;
  protected readonly referencias = this.refs.referencias;

  /**
   * As linhas vêm do resultado já com a referência resolvida — o motor sabe se
   * a referência é percentual da obra, do terreno, mensal ou fixa, e a tela não
   * precisa repetir essa regra.
   */
  protected readonly linhasPreObra = computed(() => this.resolver('preObra'));
  protected readonly linhasIndiretos = computed(() => this.resolver('indiretos'));

  private resolver(grupo: Grupo) {
    const p = this.projeto();
    const r = this.resultado();
    if (!p || !r) return [];
    const origem = grupo === 'preObra' ? p.preObra : p.indiretos;
    const obraEfetiva = r.custoObraDireta + r.ajusteMaoObra;
    const precoTerreno = p.terreno.preco ?? 0;
    const meses = r.prazoObraMeses;

    return origem.map((l) => ({
      ...l,
      referencia: this.referenciaDe(l, obraEfetiva, precoTerreno, meses),
    }));
  }

  private referenciaDe(l: LinhaCusto, obra: number, terreno: number, meses: number): number {
    switch (l.modo) {
      case 'pctObra':
        return obra * (l.ref / 100);
      case 'pctTerreno':
        return terreno * (l.ref / 100);
      case 'mensal':
        return l.ref * meses;
      default:
        return l.ref;
    }
  }

  protected participacao(valor: number): number {
    const total = this.resultado()?.custoTotal ?? 0;
    return total > 0 ? (valor / total) * 100 : 0;
  }

  protected totalPago(grupo: Grupo): number {
    const p = this.projeto();
    if (!p) return 0;
    const origem = grupo === 'preObra' ? p.preObra : p.indiretos;
    return origem.reduce((s, l) => s + (l.aplicavel ? l.pago : 0), 0);
  }

  /** Arredonda o placeholder: centavos em valor estimado só poluem a tabela. */
  protected redondo(valor: number): number {
    return Math.round(valor);
  }

  protected alterar(mutacao: Parameters<ProjetoAtivoService['alterar']>[0]): void {
    this.servico.alterar(mutacao);
  }

  /** `lido` já vem da máscara: `null` é célula vazia (usar a referência). */
  protected definir(grupo: Grupo, id: string, campo: 'valor' | 'pago', lido: number | null): void {
    this.servico.alterar((p) => {
      const linha = (grupo === 'preObra' ? p.preObra : p.indiretos).find((l) => l.id === id);
      if (!linha) return;
      if (campo === 'valor') linha.valor = lido;
      else linha.pago = lido ?? 0;
    });
  }

  protected alternarAplicavel(grupo: Grupo, id: string): void {
    this.servico.alterar((p) => {
      const linha = (grupo === 'preObra' ? p.preObra : p.indiretos).find((l) => l.id === id);
      if (linha) linha.aplicavel = !linha.aplicavel;
    });
  }
}
