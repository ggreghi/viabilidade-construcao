import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatTooltipModule } from '@angular/material/tooltip';
import { dinheiro, lerValorBR, pct, type LinhaCusto } from '@construcao/calculo';

import { Campo } from '../../../compartilhado/campo/campo';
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
        <section class="cartao">
          <div class="cartao__titulo"><h2>Projetos e legalização</h2></div>
          <p class="cartao__apoio">
            O que precisa estar resolvido antes e depois da obra para a casa poder ser vendida.
            Os itens marcados com
            <mat-icon class="inline-icone">priority_high</mat-icon>
            são os que quase todo mundo esquece — e custam caro quando aparecem no fim.
          </p>
          <ng-container
            [ngTemplateOutlet]="tabela"
            [ngTemplateOutletContext]="{ grupo: 'preObra', linhas: linhasPreObra(), total: r.custoPreObra }"
          />
        </section>

        <!-- --------------------------------------------- indiretos -->
        <section class="cartao">
          <div class="cartao__titulo"><h2>Custos indiretos</h2></div>
          <p class="cartao__apoio">
            O que corre em paralelo à obra e não aparece em nenhuma etapa. São pequenos
            individualmente e somam bastante no fim.
          </p>
          <ng-container
            [ngTemplateOutlet]="tabela"
            [ngTemplateOutletContext]="{ grupo: 'indiretos', linhas: linhasIndiretos(), total: r.custoIndireto }"
          />
        </section>

        <!-- --------------------------------------------- contingência e capital -->
        <section class="cartao">
          <div class="cartao__titulo"><h2>Contingência e custo do capital</h2></div>
          <p class="cartao__apoio">
            Dois custos invisíveis que decidem se a obra chega ao fim: a reserva para o imprevisto
            e o preço do dinheiro parado.
          </p>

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

    <!-- Tabela reaproveitada pelos dois grupos de custo -->
    <ng-template #tabela let-grupo="grupo" let-linhas="linhas" let-total="total">
      <div class="rolagem">
        <table class="tabela">
          <thead>
            <tr>
              <th>Item</th>
              <th class="num">Previsto</th>
              <th class="num">Pago</th>
              <th class="aplica">Aplica?</th>
            </tr>
          </thead>
          <tbody>
            @for (l of linhas; track l.id) {
              <tr [class.desligada]="!l.aplicavel">
                <td>
                  <div class="item">
                    <span class="item__nome">
                      {{ l.nome }}
                      @if (l.destaque) {
                        <mat-icon class="inline-icone" matTooltip="Custo que iniciantes costumam esquecer">
                          priority_high
                        </mat-icon>
                      }
                    </span>
                    @if (l.nota) {
                      <span class="item__nota">{{ l.nota }}</span>
                    }
                  </div>
                </td>
                <td class="num">
                  <input
                    class="entrada"
                    type="text"
                    inputmode="decimal"
                    [disabled]="!podeEditar() || !l.aplicavel"
                    [value]="l.valor === null ? '' : l.valor"
                    [placeholder]="l.aplicavel ? redondo(l.referencia) : '—'"
                    [attr.aria-label]="'Previsto em ' + l.nome"
                    (input)="definir(grupo, l.id, 'valor', $event)"
                  />
                </td>
                <td class="num">
                  <input
                    class="entrada"
                    type="text"
                    inputmode="decimal"
                    [disabled]="!podeEditar() || !l.aplicavel"
                    [value]="l.pago || ''"
                    placeholder="0"
                    [attr.aria-label]="'Pago em ' + l.nome"
                    (input)="definir(grupo, l.id, 'pago', $event)"
                  />
                </td>
                <td class="aplica">
                  <mat-checkbox
                    [checked]="l.aplicavel"
                    [disabled]="!podeEditar()"
                    [attr.aria-label]="'Este projeto tem ' + l.nome"
                    (change)="alternarAplicavel(grupo, l.id)"
                  />
                </td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr>
              <td><strong>Total</strong></td>
              <td class="num"><strong>{{ dinheiro(total) }}</strong></td>
              <td class="num"><strong>{{ dinheiro(totalPago(grupo)) }}</strong></td>
              <td></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </ng-template>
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
    .inline-icone {
      font-size: 0.95rem;
      width: 0.95rem;
      height: 0.95rem;
      vertical-align: -0.17em;
      color: var(--amarelo);
    }
    .item {
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      min-width: 260px;
      max-width: 460px;
    }
    .item__nome {
      display: inline-flex;
      align-items: center;
      gap: 0.25rem;
    }
    .item__nota {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
      line-height: 1.35;
    }
    tr.desligada {
      opacity: 0.45;
    }
    .aplica {
      text-align: center;
      width: 64px;
    }
    .entrada {
      /* Alvo de toque: 24px era impossível de acertar com o polegar no
         canteiro. 36px no desktop, 44px no celular — o mínimo confortável. */
      min-height: 36px;
      width: 100%;
      min-width: 92px;
      max-width: 130px;
      padding: 0.3rem 0.4rem;
      border: 1px solid var(--borda);
      border-radius: 7px;
      background: var(--superficie);
      color: var(--texto);
      font: inherit;
      font-size: var(--t-apoio);
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .entrada::placeholder {
      color: var(--cor-estimado);
      opacity: 0.75;
    }
    .entrada:focus-visible {
      outline: 2px solid var(--serie-0);
      outline-offset: -1px;
      border-color: var(--serie-0);
    }
    .entrada:disabled {
      opacity: 0.6;
    }
    tfoot td {
      border-bottom: 0;
      border-top: 2px solid var(--borda-forte);
    }

    @media (max-width: 680px) {
      .entrada {
        min-height: 44px;
        font-size: var(--t-corpo);
      }
    }
  `,
})
export class Custos {
  private readonly servico = inject(ProjetoAtivoService);
  private readonly refs = inject(ReferenciasService);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;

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

  protected redondo(valor: number): string {
    return String(Math.round(valor));
  }

  protected alterar(mutacao: Parameters<ProjetoAtivoService['alterar']>[0]): void {
    this.servico.alterar(mutacao);
  }

  protected definir(grupo: Grupo, id: string, campo: 'valor' | 'pago', evento: Event): void {
    const lido = lerValorBR((evento.target as HTMLInputElement).value);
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
