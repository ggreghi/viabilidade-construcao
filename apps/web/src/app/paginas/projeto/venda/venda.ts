import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  dinheiro,
  pct,
  type DetalheTributo,
  type RegimeTributario,
} from '@construcao/calculo';

import { Campo } from '../../../compartilhado/campo/campo';
import { Indicador } from '../../../compartilhado/indicador/indicador';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { ReferenciasService } from '../../../nucleo/referencias.service';

const NOME_REGIME: Record<RegimeTributario, string> = {
  pf: 'Pessoa física',
  presumido: 'Lucro Presumido',
  ret: 'RET / afetação',
};

const EXPLICACAO_REGIME: Record<RegimeTributario, string> = {
  pf: 'Imposto sobre o ganho de capital, em faixas de 15% a 22,5%. Incide sobre o lucro, então quanto mais apertada a margem, menos você paga.',
  presumido:
    'Empresa com atividade imobiliária. Os tributos incidem sobre a receita, não sobre o lucro — você paga o mesmo mesmo se a obra estourar.',
  ret: 'Alíquota única sobre a receita, para incorporação com patrimônio de afetação registrado. Exige constituir a afetação, o que tem custo e burocracia próprios.',
};

@Component({
  selector: 'app-venda',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Campo, Indicador, MatIconModule, MatButtonModule, MatTooltipModule],
  template: `
    @let p = projeto();
    @let r = resultado();
    @if (p && r) {
      <div class="conteudo secao">
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Preço de venda</h2></div>
            <p class="cartao__apoio">
              Informe o preço por m² praticado no bairro e o app calcula o total. Se você já tem um
              preço fechado, preencha o campo de valor cheio: ele manda sobre o cálculo por m².
            </p>
          </header>

          <fieldset class="grupo">
            <legend class="grupo__titulo">Preço e margem</legend>
            <div class="grade-campos">
              <app-campo
                rotulo="Preço por m² no bairro"
                sufixo="/m²"
                [valor]="p.venda.precoMercadoM2"
                [referencia]="precoMercadoReferencia()"
                dica="O número mais importante da conta toda."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.venda.precoMercadoM2 = $event))"
              />
              <app-campo
                rotulo="Preço de venda fechado"
                [valor]="p.venda.precoVenda"
                [referencia]="precoPorM2Total()"
                dica="Deixe em branco para o app calcular pela área e pelo preço por m²."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.venda.precoVenda = $event))"
              />
              <app-campo
                rotulo="Margem desejada"
                tipo="percentual"
                sufixo="%"
                [valor]="p.venda.margemDesejada"
                [referencia]="referencias().margemDesejada"
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.venda.margemDesejada = $event))"
              />
            </div>
          </fieldset>

          <fieldset class="grupo">
            <legend class="grupo__titulo">Custos da venda</legend>
            <div class="grade-campos">
              <app-campo
                rotulo="Corretagem"
                tipo="percentual"
                sufixo="%"
                [valor]="p.venda.pctCorretagem"
                [referencia]="referencias().pctCorretagemVenda"
                dica="De 5% a 6% é o usual para residencial."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.venda.pctCorretagem = $event))"
              />
              <app-campo
                rotulo="Marketing"
                [valor]="p.venda.marketing"
                [referencia]="referencias().marketing"
                dica="Fotos, anúncios, placa e decoração para a visita."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.venda.marketing = $event))"
              />
              <app-campo
                rotulo="Cartório e certidões da venda"
                [valor]="p.venda.cartorio"
                [referencia]="referencias().cartorioVenda"
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.venda.cartorio = $event))"
              />
            </div>
          </fieldset>

          <div class="grupo">
            <h3 class="grupo__titulo">Resultado da venda</h3>
            <div class="grade-indicadores">
              <app-indicador
                rotulo="Receita da venda"
                [valor]="dinheiro(r.precoVenda)"
                [explicacao]="dinheiro(r.precoVendaPorM2) + ' por m²'"
              />
              <app-indicador
                rotulo="Corretagem"
                [valor]="dinheiro(r.corretagem)"
                [explicacao]="pct(p.venda.pctCorretagem ?? referencias().pctCorretagemVenda) + ' do preço'"
              />
              <app-indicador
                rotulo="Imposto sobre a venda"
                [valor]="dinheiro(r.tributo.total)"
                [explicacao]="pct(r.tributo.pctSobreReceita) + ' da receita'"
              />
              <app-indicador
                rotulo="Sobra para você"
                [valor]="dinheiro(r.lucroLiquido)"
                [explicacao]="pct(r.margemLiquida) + ' de margem líquida'"
                [tom]="r.lucroLiquido > 0 ? 'verde' : 'vermelho'"
              />
            </div>
          </div>
        </section>

        <!-- ------------------------------------------- comparação de regimes -->
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Qual regime pagar menos imposto</h2></div>
            <p class="cartao__apoio">
              Esta escolha sozinha pode valer dezenas de milhares de reais. Note que a pessoa
              física paga sobre o <strong>lucro</strong> e os regimes de empresa pagam sobre a
              <strong>receita</strong> — por isso a ordem muda conforme a sua margem.
            </p>
          </header>

          <div class="rolagem">
            <table class="tabela tabela-cartoes tabela-regimes">
              <thead>
                <tr>
                  <th>Regime</th>
                  <th class="num">Imposto</th>
                  <th class="num">% da receita</th>
                  <th class="num">Lucro líquido</th>
                  <th class="num">Margem</th>
                  <th><span class="sr-only">Ação</span></th>
                </tr>
              </thead>
              <tbody>
                @for (c of comparativo(); track c.regime) {
                  <tr [class.escolhido]="c.regime === p.venda.regime" [class.melhor]="c.melhor">
                    <td class="celula-principal">
                      <div class="regime">
                        <span class="regime__nome">
                          {{ nomeRegime[c.regime] }}
                          @if (c.melhor) {
                            <span class="etiqueta etiqueta--verde">menor imposto</span>
                          }
                          @if (c.regime === p.venda.regime) {
                            <span class="etiqueta">em uso</span>
                          }
                        </span>
                        <span class="regime__nota">{{ explicacaoRegime[c.regime] }}</span>
                      </div>
                    </td>
                    <td class="num" data-rotulo="Imposto">{{ dinheiro(c.detalhe.total) }}</td>
                    <td class="num suave" data-rotulo="% da receita">
                      {{ pct(c.detalhe.pctSobreReceita) }}
                    </td>
                    <td class="num" data-rotulo="Lucro líquido">{{ dinheiro(c.lucro) }}</td>
                    <td class="num" data-rotulo="Margem">
                      <strong>{{ pct(c.margem) }}</strong>
                    </td>
                    <td class="num acao">
                      @if (podeEditar() && c.regime !== p.venda.regime) {
                        <button
                          mat-button
                          type="button"
                          [attr.aria-label]="'Usar ' + nomeRegime[c.regime]"
                          (click)="usarRegime(c.regime)"
                        >
                          Usar este
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          @if (diferenca() > 0) {
            <p class="aviso aviso--atencao">
              <mat-icon>savings</mat-icon>
              <span>
                Entre o regime mais caro e o mais barato deste projeto há
                <strong>{{ dinheiro(diferenca()) }}</strong> de diferença em imposto. Vale uma
                conversa com um contador antes de decidir como vender.
              </span>
            </p>
          }

          <p class="aviso aviso--info">
            <mat-icon>info_outline</mat-icon>
            <span>
              As alíquotas usadas aqui são referências editáveis, com base de
              {{ referencias().dataReferencia }}, e desconsideram particularidades da sua
              situação — outras receitas no ano, isenções de ganho de capital, custo de abrir e
              manter a empresa, e os requisitos do RET. <strong>Confirme com seu contador.</strong>
            </span>
          </p>
        </section>

        <!-- ------------------------------------------- detalhe do regime atual -->
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo">
              <h2>Como se chega a {{ dinheiro(r.tributo.total) }}</h2>
            </div>
            <p class="cartao__apoio">Decomposição do imposto no regime em uso.</p>
          </header>

          <div class="rolagem">
            <table class="tabela tabela-decomposicao">
              <tbody>
                @if (r.tributo.regime === 'pf') {
                  <tr>
                    <td>Preço de venda</td>
                    <td class="num">{{ dinheiro(r.precoVenda) }}</td>
                  </tr>
                  <tr>
                    <td>(−) Custo de aquisição e benfeitorias comprovadas</td>
                    <td class="num">− {{ dinheiro(r.custoTotal - r.custoFinanceiro) }}</td>
                  </tr>
                  <tr>
                    <td>(−) Corretagem paga na venda</td>
                    <td class="num">− {{ dinheiro(r.corretagem) }}</td>
                  </tr>
                  <tr class="destaque">
                    <td><strong>= Ganho de capital</strong></td>
                    <td class="num"><strong>{{ dinheiro(r.tributo.base ?? 0) }}</strong></td>
                  </tr>
                }
                @for (item of r.tributo.itens; track item.nome) {
                  <tr>
                    <td>{{ item.nome }}</td>
                    <td class="num">{{ dinheiro(item.valor) }}</td>
                  </tr>
                }
                <tr class="total">
                  <td><strong>Imposto total</strong></td>
                  <td class="num"><strong>{{ dinheiro(r.tributo.total) }}</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    }
  `,
  styles: `
    .cartao__apoio strong {
      color: var(--texto);
    }
    .regime {
      display: flex;
      flex-direction: column;
      gap: 2px;
      max-width: 440px;
    }
    .regime__nome {
      display: inline-flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.35rem;
      font-weight: 600;
    }
    .regime__nota {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.4;
    }
    tr.escolhido td {
      background: color-mix(in srgb, var(--serie-0) 7%, transparent);
    }
    tr.melhor strong {
      color: var(--verde);
    }
    .suave {
      color: var(--texto-suave);
    }
    tr.destaque td {
      border-top: 1px solid var(--borda-forte);
    }
    tr.total td {
      border-bottom: 0;
      border-top: 2px solid var(--borda-forte);
    }
    /* Duas colunas, texto e valor: cabe em qualquer largura, sem rolar. */
    table.tabela-decomposicao {
      min-width: 0;
    }
    table.tabela-decomposicao td.num {
      white-space: nowrap;
    }
    .tabela-regimes .acao {
      width: 1%;
      white-space: nowrap;
    }
    @media (max-width: 680px) {
      /* No celular cada regime é um cartão: nome e explicação em cima, os
         quatro números dois a dois e o botão no fim. */
      .tabela-regimes td.celula-principal {
        flex-basis: 100%;
      }
      .tabela-regimes td.acao {
        flex-basis: 100%;
        width: auto;
      }
      .tabela-regimes td.acao:not(:has(button)) {
        display: none;
      }
      /* O botão tem 48 px de toque; a margem negativa tira a folga extra
         em volta dele, sem diminuir o alvo. */
      .tabela-regimes td.acao button {
        align-self: flex-start;
        margin: calc(-1 * var(--espaco-2)) 0 calc(-1 * var(--espaco-2)) calc(-1 * var(--espaco-3));
      }
      .tabela-regimes tr.escolhido {
        margin: 0 calc(-1 * var(--espaco-3));
        padding-inline: var(--espaco-3);
        border-radius: var(--raio-campo);
        background: color-mix(in srgb, var(--serie-0) 7%, transparent);
      }
      .tabela-regimes tr.escolhido td {
        background: none;
      }
    }
  `,
})
export class VendaPagina {
  private readonly servico = inject(ProjetoAtivoService);
  private readonly refs = inject(ReferenciasService);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;
  protected readonly nomeRegime = NOME_REGIME;
  protected readonly explicacaoRegime = EXPLICACAO_REGIME;

  protected readonly projeto = this.servico.projeto;
  protected readonly resultado = this.servico.resultado;
  protected readonly podeEditar = this.servico.podeEditar;
  protected readonly referencias = this.refs.referencias;

  protected readonly precoMercadoReferencia = computed(() => {
    const p = this.projeto();
    return p ? this.refs.referencias().precoVendaM2Padrao[p.padrao] : 0;
  });

  protected readonly precoPorM2Total = computed(() => {
    const p = this.projeto();
    if (!p) return 0;
    const porM2 = p.venda.precoMercadoM2 ?? this.precoMercadoReferencia();
    return (p.areaConstruida ?? 0) * porM2;
  });

  /**
   * Os três regimes sobre o mesmo projeto. O lucro é recalculado para cada um
   * porque o imposto muda, e é o lucro depois do imposto que interessa — não
   * o imposto isolado.
   */
  protected readonly comparativo = computed(() => {
    const r = this.resultado();
    if (!r) return [];
    const detalhes: DetalheTributo[] = this.servico.regimes();

    const linhas = detalhes.map((detalhe) => {
      const lucro =
        r.precoVenda - r.corretagem - r.custoVendaFixo - r.custoTotal - detalhe.total;
      return {
        regime: detalhe.regime,
        detalhe,
        lucro,
        margem: r.precoVenda > 0 ? (lucro / r.precoVenda) * 100 : 0,
        melhor: false,
      };
    });

    const menor = Math.min(...linhas.map((l) => l.detalhe.total));
    for (const l of linhas) l.melhor = Math.abs(l.detalhe.total - menor) < 0.5;
    return linhas;
  });

  protected readonly diferenca = computed(() => {
    const totais = this.comparativo().map((c) => c.detalhe.total);
    if (totais.length < 2) return 0;
    return Math.max(...totais) - Math.min(...totais);
  });

  protected alterar(mutacao: Parameters<ProjetoAtivoService['alterar']>[0]): void {
    this.servico.alterar(mutacao);
  }

  protected usarRegime(regime: RegimeTributario): void {
    this.servico.alterar((p) => (p.venda.regime = regime));
  }
}
