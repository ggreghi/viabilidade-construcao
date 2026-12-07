import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { dinheiro, pct } from '@construcao/calculo';

import { Campo } from '../../../compartilhado/campo/campo';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { ReferenciasService } from '../../../nucleo/referencias.service';

@Component({
  selector: 'app-terreno',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Campo, MatIconModule, MatCheckboxModule],
  template: `
    @let p = projeto();
    @let r = resultado();
    @if (p && r) {
      <div class="conteudo secao">
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Compra do terreno</h2></div>
            <p class="cartao__apoio">
              O preço pedido é só o começo: ITBI, cartório e registro somam de 3% a 4,5% em cima,
              e entram na conta da viabilidade do mesmo jeito.
            </p>
          </header>

          <div class="modo">
            <mat-checkbox
              [checked]="p.terrenoProcurando"
              [disabled]="!podeEditar()"
              (change)="alternarProcurando()"
            >
              Ainda estou procurando terreno — calcule o máximo que eu posso pagar
            </mat-checkbox>

            @if (p.terrenoProcurando) {
              <div class="teto">
                <span class="teto__rotulo">Máximo a pagar por este terreno</span>
                <strong class="teto__valor">{{ dinheiro(r.tetoDoTerreno) }}</strong>
                <p class="teto__nota">
                  @if (r.tetoDoTerreno === 0) {
                    Com {{ dinheiro(r.precoVendaPorM2) }} por m² de venda, nem terreno de graça
                    entrega a margem de {{ pct(r.margemDesejada) }}. Reveja o preço de venda do
                    bairro ou o padrão de acabamento.
                  } @else {
                    Avaliação pelo método residual: partindo de
                    {{ dinheiro(r.precoVenda) }} de venda e {{ pct(r.margemDesejada) }} de margem,
                    é o que sobra para o terreno depois de obra, legalização, indiretos,
                    contingência, corretagem e imposto — já descontando ITBI e cartório.
                  }
                </p>
              </div>
            }
          </div>

          <fieldset class="grupo">
            <legend class="grupo__titulo">Preço e tamanho</legend>
            <div class="grade-campos">
              <app-campo
                rotulo="Preço do terreno"
                [valor]="p.terreno.preco"
                [referencia]="p.terrenoProcurando ? (r.tetoDoTerreno ?? 0) : 0"
                [nomeReferencia]="
                  p.terrenoProcurando ? 'Máximo que você pode pagar' : 'Referência de mercado'
                "
                dica="O valor pedido pelo vendedor."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.terreno.preco = $event))"
              />
              <app-campo
                rotulo="Área do terreno"
                tipo="area"
                sufixo="m²"
                [valor]="p.areaTerreno"
                [referencia]="250"
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.areaTerreno = $event))"
              />
            </div>
          </fieldset>

          <fieldset class="grupo">
            <legend class="grupo__titulo">
              Impostos e cartório <span class="grupo__nota">sobre o preço</span>
            </legend>
            <div class="grade-campos">
              <app-campo
                rotulo="ITBI"
                tipo="percentual"
                sufixo="%"
                [valor]="p.terreno.pctItbi"
                [referencia]="referencias().pctItbi"
                dica="Imposto da prefeitura na transferência. Varia por município: confirme o seu."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.terreno.pctItbi = $event))"
              />
              <app-campo
                rotulo="Escritura e registro"
                tipo="percentual"
                sufixo="%"
                [valor]="p.terreno.pctRegistro"
                [referencia]="referencias().pctRegistro"
                dica="Cartório de notas e registro de imóveis."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.terreno.pctRegistro = $event))"
              />
              <app-campo
                rotulo="Corretagem na compra"
                tipo="percentual"
                sufixo="%"
                [valor]="p.terreno.pctCorretagemCompra"
                [referencia]="referencias().pctCorretagemCompra"
                dica="Normalmente quem paga é o vendedor. Preencha só se for seu caso."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.terreno.pctCorretagemCompra = $event))"
              />
            </div>
          </fieldset>

          <fieldset class="grupo">
            <legend class="grupo__titulo">Antes da obra</legend>
            <div class="grade-campos">
              <app-campo
                rotulo="Certidões e advogado"
                [valor]="p.terreno.certidoes"
                [referencia]="1500"
                dica="Due diligence do terreno. Economizar aqui é como comprar carro sem olhar o motor."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.terreno.certidoes = $event))"
              />
              <app-campo
                rotulo="Demolição e limpeza"
                [valor]="p.terreno.demolicaoLimpeza"
                [referencia]="0"
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.terreno.demolicaoLimpeza = $event))"
              />
              <app-campo
                rotulo="Terraplanagem e arrimo"
                [valor]="p.terreno.terraplanagem"
                [referencia]="0"
                dica="Terreno em declive pode custar mais em arrimo do que o desconto no preço."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.terreno.terraplanagem = $event))"
              />
              <app-campo
                rotulo="Sondagem do solo (SPT)"
                [valor]="p.terreno.sondagem"
                [referencia]="2800"
                dica="Define o tipo de fundação. Sem ela, você orça fundação no escuro."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.terreno.sondagem = $event))"
              />
            </div>
          </fieldset>

          <div class="aquisicao">
            <h3 class="grupo__titulo">Custo de aquisição</h3>
            @if (linhas().length) {
              <div class="rolagem">
                <table class="tabela">
                  <tbody>
                    @for (l of linhas(); track l.rotulo) {
                      <tr>
                        <td>{{ l.rotulo }}</td>
                        <td class="num">{{ dinheiro(l.valor) }}</td>
                      </tr>
                    }
                    <tr class="aquisicao__total">
                      <td><strong>Custo total de aquisição</strong></td>
                      <td class="num"><strong>{{ dinheiro(r.custoTerreno) }}</strong></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            } @else {
              <p class="aquisicao__vazio">
                Ainda sem preço. Quando você digitar o preço do terreno, ITBI, cartório e os
                outros custos aparecem aqui, somados.
              </p>
            }
          </div>
        </section>

        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Zoneamento</h2></div>
            <p class="cartao__apoio">
              Guarde aqui o que a prefeitura permite neste lote. Se o coeficiente não comportar a
              área que você quer construir, nada mais da conta importa.
            </p>
          </header>
          <div class="grade-campos">
            <app-campo
              rotulo="Taxa de ocupação"
              tipo="percentual"
              sufixo="%"
              [valor]="p.taxaOcupacao"
              [referencia]="50"
              dica="Quanto do terreno pode ficar coberto pela projeção da casa."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.taxaOcupacao = $event))"
            />
            <app-campo
              rotulo="Coeficiente de aproveitamento"
              tipo="numero"
              [valor]="p.coefAproveitamento"
              [referencia]="1"
              dica="Multiplique pela área do terreno para achar o máximo que pode construir."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.coefAproveitamento = $event))"
            />
          </div>

          @if (limiteConstrutivo() !== null) {
            <p
              class="aviso"
              [class.aviso--atencao]="estourouZoneamento()"
              [class.aviso--info]="!estourouZoneamento()"
            >
              <mat-icon>{{ estourouZoneamento() ? 'warning_amber' : 'info_outline' }}</mat-icon>
              <span>
                O zoneamento informado permite construir até
                <strong>{{ limiteConstrutivo() }} m²</strong> neste terreno.
                @if (estourouZoneamento()) {
                  Você está planejando {{ p.areaConstruida }} m², acima do permitido — confirme na
                  prefeitura antes de contar com essa área.
                } @else {
                  Sua área planejada de {{ p.areaConstruida ?? 0 }} m² cabe.
                }
              </span>
            </p>
          }
        </section>
      </div>
    }
  `,
  styles: `
    /* Cada cartão é uma pilha de blocos com o mesmo respiro entre eles. */
    .bloco {
      display: flex;
      flex-direction: column;
      gap: var(--espaco-6);
    }
    .bloco__cabecalho {
      display: flex;
      flex-direction: column;
      gap: var(--espaco-1);
    }
    .bloco__cabecalho .cartao__titulo,
    .bloco__cabecalho .cartao__apoio {
      margin-bottom: 0;
    }

    .modo {
      display: flex;
      flex-direction: column;
      gap: var(--espaco-3);
    }

    /* Grupo de campos: um título curto e a grade. O título fica fora da
       borda do fieldset (float) para o espaçamento ser o mesmo em todo
       navegador. */
    .grupo {
      border: 0;
      margin: 0;
      padding: 0;
      min-width: 0;
    }
    .grupo__titulo {
      margin: 0 0 var(--espaco-3);
      padding: 0;
      font-size: var(--t-apoio);
      font-weight: 600;
      letter-spacing: 0;
      line-height: 1.4;
      color: var(--texto);
    }
    legend.grupo__titulo {
      float: left;
      width: 100%;
    }
    legend.grupo__titulo + * {
      clear: both;
    }
    .grupo__nota {
      font-weight: 400;
      color: var(--texto-suave);
    }

    .teto {
      display: flex;
      flex-direction: column;
      gap: var(--espaco-1);
      padding: var(--espaco-3) var(--espaco-4);
      border-radius: var(--raio-aviso);
      border: 1px solid color-mix(in srgb, var(--serie-0) 45%, transparent);
      background: color-mix(in srgb, var(--serie-0) 8%, var(--superficie));
    }
    /* Texto em --texto: o cinza suave perde contraste no fundo azulado. */
    .teto__rotulo {
      font-size: var(--t-apoio);
      font-weight: 600;
      color: var(--texto);
    }
    .teto__valor {
      font-size: var(--t-numero);
      font-weight: 650;
      line-height: 1.2;
      color: var(--serie-0);
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
    }
    .teto__nota {
      font-size: var(--t-apoio);
      color: var(--texto);
      line-height: 1.5;
      max-width: 70ch;
    }

    /* Duas colunas não precisam da largura toda: o olho perde a linha. */
    .aquisicao .rolagem {
      max-width: 520px;
    }
    .aquisicao table.tabela {
      min-width: 300px;
    }
    .aquisicao__total td {
      border-bottom: 0;
      border-top: 2px solid var(--borda-forte);
      padding-top: var(--espaco-2);
    }
    .aquisicao__vazio {
      max-width: 520px;
      padding: var(--espaco-3) var(--espaco-4);
      border: 1px dashed var(--borda-forte);
      border-radius: var(--raio-aviso);
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
  `,
})
export class TerrenoPagina {
  private readonly servico = inject(ProjetoAtivoService);
  private readonly refs = inject(ReferenciasService);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;

  protected readonly projeto = this.servico.projeto;
  protected readonly resultado = this.servico.resultado;
  protected readonly podeEditar = this.servico.podeEditar;
  protected readonly referencias = this.refs.referencias;

  protected readonly linhas = computed(() => {
    const p = this.projeto();
    const refs = this.refs.referencias();
    if (!p) return [];
    const preco = p.terreno.preco ?? 0;
    const porcentagem = (valor: number | null, padrao: number) =>
      preco * ((valor ?? padrao) / 100);

    return [
      { rotulo: 'Preço do terreno', valor: preco },
      { rotulo: 'ITBI', valor: porcentagem(p.terreno.pctItbi, refs.pctItbi) },
      { rotulo: 'Escritura e registro', valor: porcentagem(p.terreno.pctRegistro, refs.pctRegistro) },
      {
        rotulo: 'Corretagem na compra',
        valor: porcentagem(p.terreno.pctCorretagemCompra, refs.pctCorretagemCompra),
      },
      { rotulo: 'Certidões e advogado', valor: p.terreno.certidoes ?? 0 },
      { rotulo: 'Demolição e limpeza', valor: p.terreno.demolicaoLimpeza ?? 0 },
      { rotulo: 'Terraplanagem e arrimo', valor: p.terreno.terraplanagem ?? 0 },
      { rotulo: 'Sondagem do solo', valor: p.terreno.sondagem ?? 0 },
    ].filter((l) => l.valor > 0.5);
  });

  protected readonly limiteConstrutivo = computed(() => {
    const p = this.projeto();
    if (!p?.areaTerreno || !p.coefAproveitamento) return null;
    return Math.round(p.areaTerreno * p.coefAproveitamento);
  });

  protected readonly estourouZoneamento = computed(() => {
    const limite = this.limiteConstrutivo();
    const area = this.projeto()?.areaConstruida;
    return limite !== null && !!area && area > limite;
  });

  protected alterar(mutacao: Parameters<ProjetoAtivoService['alterar']>[0]): void {
    this.servico.alterar(mutacao);
  }

  protected alternarProcurando(): void {
    this.servico.alterar((p) => {
      p.terrenoProcurando = !p.terrenoProcurando;
      if (p.terrenoProcurando) p.terreno.preco = null;
    });
  }
}
