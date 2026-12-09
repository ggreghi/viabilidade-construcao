import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { dinheiro, formatarDigitavel, numero, pct } from '@construcao/calculo';

import { Campo } from '../../../compartilhado/campo/campo';
import { ValorDigitado } from '../../../compartilhado/campo/valor-digitado';
import { Dialogos } from '../../../compartilhado/dialogo/dialogos';
import { Indicador } from '../../../compartilhado/indicador/indicador';
import { GraficoCurvaS } from '../../../compartilhado/graficos/grafico-curva-s';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { ReferenciasService } from '../../../nucleo/referencias.service';

type CampoEtapa = 'orcado' | 'comprometido' | 'realizado' | 'fisico';
type CampoEquipe = 'qtd' | 'valor' | 'diasMes' | 'meses';

@Component({
  selector: 'app-obra',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    Campo,
    ValorDigitado,
    Indicador,
    GraficoCurvaS,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  template: `
    @let p = projeto();
    @let r = resultado();
    @if (p && r) {
      <div class="conteudo secao">
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Base do orçamento</h2></div>
            <p class="cartao__apoio">
              O orçamento das 15 etapas sai da área construída multiplicada pelo custo por m² do
              padrão escolhido — material e mão de obra juntos, como no R$/m² de mercado. Você
              substitui etapa por etapa conforme os orçamentos chegam.
            </p>
          </header>

          <div class="grade-campos">
            <app-campo
              rotulo="Área construída"
              tipo="area"
              sufixo="m²"
              [valor]="p.areaConstruida"
              [referencia]="120"
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.areaConstruida = $event))"
            />
            <app-campo
              rotulo="Custo de obra por m²"
              sufixo="/m²"
              [valor]="p.custoM2Ref"
              [referencia]="custoM2Padrao()"
              dica="Referência do padrão. Ajuste se você já tem uma cotação melhor."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.custoM2Ref = $event))"
            />
            <app-campo
              rotulo="Prazo de obra"
              tipo="meses"
              sufixo="meses"
              [valor]="p.prazoObraMeses"
              [referencia]="referencias().prazoObraMeses"
              dica="Distribui o desembolso no tempo e monta a curva S."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.prazoObraMeses = $event))"
            />
            <app-campo
              rotulo="Contingência"
              tipo="percentual"
              sufixo="%"
              [valor]="p.pctContingencia"
              [referencia]="referencias().pctContingencia"
              dica="Reserva para o imprevisto. De 8% a 12%. Obra sem reserva é a causa número um de obra parada."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.pctContingencia = $event))"
            />
          </div>

          <div class="grade-indicadores">
            <app-indicador
              rotulo="Orçamento da obra"
              [valor]="dinheiro(r.custoObraDireta)"
              [explicacao]="'em ' + p.etapas.length + ' etapas'"
            />
            <app-indicador
              rotulo="Já pago"
              [valor]="dinheiro(totais().pago)"
              [explicacao]="pct(totais().avancoFinanceiro) + ' do orçamento'"
            />
            <app-indicador
              rotulo="Comprometido"
              [valor]="dinheiro(totais().comprometido)"
              explicacao="contratado e ainda não pago"
            />
            <app-indicador
              rotulo="Obra pronta"
              [valor]="pct(totais().avancoFisico)"
              explicacao="avanço físico ponderado"
              [tom]="totais().descolou ? 'amarelo' : 'neutro'"
            />
            <app-indicador
              rotulo="Falta pagar"
              [valor]="dinheiro(r.custoObraDireta - totais().pago)"
              explicacao="do orçamento atual"
            />
            <app-indicador
              rotulo="Custo por m²"
              [valor]="dinheiro(r.custoPorM2)"
              [explicacao]="'CUB de referência: ' + dinheiro(cubReferencia())"
            />
          </div>

          @if (totais().descolou) {
            <p class="aviso aviso--atencao">
              <mat-icon>warning_amber</mat-icon>
              <span>
                <strong>O dinheiro está saindo na frente da obra.</strong>
                {{ pct(totais().avancoFinanceiro) }} do orçamento já foi pago, mas só
                {{ pct(totais().avancoFisico) }} da obra está pronta. Normalmente é o primeiro
                sinal de que o orçamento está furado — vale revisar as etapas em aberto antes de
                continuar comprando.
              </span>
            </p>
          }
        </section>

        <section class="cartao bloco">
          <div class="cartao__titulo"><h2>Curva S: previsto contra realizado</h2></div>
          <app-grafico-curva-s
            [fluxo]="r.fluxo"
            [fisicoAtual]="totais().avancoFisico"
            [financeiroAtual]="totais().avancoFinanceiro"
          />
        </section>

        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo">
              <h2>Orçamento por etapa</h2>
              @if (podeEditar()) {
                <button mat-button type="button" (click)="voltarParaReferencia()">
                  <mat-icon>restart_alt</mat-icon>
                  Voltar à referência
                </button>
              }
            </div>
            <p class="cartao__apoio">
              <strong>Orçado</strong> é o que você planeja gastar. <strong>Comprometido</strong> é
              o que já contratou mas não pagou. <strong>Pago</strong> é o que saiu da conta.
              <strong>Pronta</strong> é quanto da etapa está fisicamente concluída.
            </p>
          </header>

          <div class="rolagem">
            <table class="tabela tabela-etapas tabela-cartoes">
              <thead>
                <tr>
                  <th>Etapa</th>
                  <th class="num">%</th>
                  <th class="num">Orçado</th>
                  <th class="num">Comprometido</th>
                  <th class="num">Pago</th>
                  <th class="num">Pronta</th>
                  <th class="num">Situação</th>
                </tr>
              </thead>
              <tbody>
                @for (e of r.etapas; track e.id) {
                  <ng-template #situacao>
                    @if (e.estourou) {
                      <span
                        class="etiqueta etiqueta--vermelho"
                        [matTooltip]="
                          'Pago ' +
                          dinheiro(e.realizado) +
                          ' contra ' +
                          dinheiro(e.orcadoSensibilizado) +
                          ' orçados'
                        "
                      >
                        +{{ dinheiro(e.desvio) }}
                      </span>
                    } @else if (e.alertaRitmo) {
                      <span
                        class="etiqueta etiqueta--amarelo"
                        matTooltip="Pagamento adiantado em relação ao avanço da obra"
                      >
                        ritmo
                      </span>
                    } @else if (e.fisico >= 100) {
                      <span class="etiqueta etiqueta--verde">pronta</span>
                    } @else if (e.fisico > 0) {
                      <span class="etiqueta">em andamento</span>
                    } @else {
                      <span class="suave situacao-vazia">—</span>
                    }
                  </ng-template>
                  <tr [class.estourou]="e.estourou">
                    <td class="etapa celula-principal">
                      <span class="etapa__nome">
                        {{ e.nome }}
                        @if (e.estimado) {
                          <mat-icon
                            class="marca-estimado"
                            matTooltip="Valor estimado pela referência de mercado. Digite para usar o seu orçamento."
                            >auto_awesome</mat-icon
                          >
                        }
                      </span>
                      <span class="etapa__peso so-celular"
                        >{{ numero(e.pct, 1) }}% do orçamento</span
                      >
                    </td>
                    <td class="celula-canto so-celular">
                      <ng-container [ngTemplateOutlet]="situacao" />
                    </td>
                    <td class="num suave so-desktop">{{ numero(e.pct, 1) }}%</td>
                    <td class="num" data-rotulo="Orçado">
                      <label class="campo-compacto" [class.campo-compacto--estimado]="e.orcado === null">
                        <input
                          appValor="moeda"
                          #orcado="appValor"
                          [valor]="e.orcado"
                          [placeholder]="formatarDigitavel(redondo(e.orcadoEfetivo), 'moeda')"
                          [disabled]="!podeEditar()"
                          [attr.aria-label]="'Orçado em ' + e.nome"
                          [attr.aria-invalid]="orcado.invalido() || null"
                          (valorChange)="definirEtapa(e.id, 'orcado', $event)"
                        />
                      </label>
                    </td>
                    <td class="num" data-rotulo="Comprometido">
                      <label class="campo-compacto">
                        <input
                          appValor="moeda"
                          #comprometido="appValor"
                          [valor]="e.comprometido || null"
                          placeholder="0"
                          [disabled]="!podeEditar()"
                          [attr.aria-label]="'Comprometido em ' + e.nome"
                          [attr.aria-invalid]="comprometido.invalido() || null"
                          (valorChange)="definirEtapa(e.id, 'comprometido', $event)"
                        />
                      </label>
                    </td>
                    <td class="num" data-rotulo="Pago">
                      <label class="campo-compacto">
                        <input
                          appValor="moeda"
                          #pago="appValor"
                          [valor]="e.realizado || null"
                          placeholder="0"
                          [disabled]="!podeEditar()"
                          [attr.aria-label]="'Pago em ' + e.nome"
                          [attr.aria-invalid]="pago.invalido() || null"
                          (valorChange)="definirEtapa(e.id, 'realizado', $event)"
                        />
                      </label>
                    </td>
                    <td class="num" data-rotulo="Pronta">
                      <label class="campo-compacto campo-compacto--curto">
                        <input
                          appValor="percentual"
                          #fisico="appValor"
                          [valor]="e.fisico || null"
                          placeholder="0"
                          [disabled]="!podeEditar()"
                          [attr.aria-label]="'Avanço físico de ' + e.nome + ', em %'"
                          [attr.aria-invalid]="fisico.invalido() || null"
                          (valorChange)="definirEtapa(e.id, 'fisico', $event)"
                        />
                        <span class="campo-compacto__sufixo" aria-hidden="true">%</span>
                      </label>
                    </td>
                    <td class="num so-desktop">
                      <ng-container [ngTemplateOutlet]="situacao" />
                    </td>
                  </tr>
                }
              </tbody>
              <tfoot>
                <tr>
                  <td class="celula-principal"><strong>Total</strong></td>
                  <td class="num suave so-desktop">100%</td>
                  <td class="num" data-rotulo="Orçado">
                    <strong>{{ dinheiro(r.custoObraDireta) }}</strong>
                  </td>
                  <td class="num" data-rotulo="Comprometido">
                    <strong>{{ dinheiro(totais().comprometido) }}</strong>
                  </td>
                  <td class="num" data-rotulo="Pago">
                    <strong>{{ dinheiro(totais().pago) }}</strong>
                  </td>
                  <td class="num" data-rotulo="Pronta">
                    <strong>{{ pct(totais().avancoFisico) }}</strong>
                  </td>
                  <td class="so-desktop"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Mão de obra</h2></div>
            <p class="cartao__apoio">
              O orçamento por etapa já embute mão de obra. O que você informa aqui é
              <strong>comparado</strong> com ela, e só a diferença entra no custo — somar seria
              contar duas vezes.
            </p>
          </header>

          <div class="grade-campos">
            <mat-form-field class="selecao" floatLabel="always">
              <mat-label>Modelo de execução</mat-label>
              <mat-select
                [value]="p.maoObra.modelo"
                [disabled]="!podeEditar()"
                (selectionChange)="definirModelo($event.value)"
              >
                <mat-option value="empreitada">Empreitada global</mat-option>
                <mat-option value="direta">Administração direta</mat-option>
                <mat-option value="mista">Mista</mat-option>
              </mat-select>
            </mat-form-field>

            @if (p.maoObra.modelo !== 'direta') {
              <app-campo
                rotulo="Valor da empreitada"
                [valor]="p.maoObra.empreitadaValor"
                [referencia]="r.maoObraImplicita"
                dica="Só a mão de obra, fechada com o empreiteiro."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.maoObra.empreitadaValor = $event))"
              />
              <app-campo
                rotulo="Acréscimo de INSS repassado"
                tipo="percentual"
                sufixo="%"
                [valor]="p.maoObra.pctAcrescimoInss"
                [referencia]="0"
                dica="Preencha se o empreiteiro cobra a retenção de 11% por fora."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.maoObra.pctAcrescimoInss = $event))"
              />
            }

            @if (p.maoObra.modelo !== 'empreitada') {
              <app-campo
                rotulo="Encargos sobre a folha"
                tipo="percentual"
                sufixo="%"
                [valor]="p.maoObra.pctEncargos"
                [referencia]="referencias().pctEncargosFolha"
                dica="Em cima do salário. De 70% a 100% — quem orça só o salário erra em quase o dobro."
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.maoObra.pctEncargos = $event))"
              />
              <app-campo
                rotulo="Mestre de obras por mês"
                [valor]="p.maoObra.mestreMensal"
                [referencia]="0"
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.maoObra.mestreMensal = $event))"
              />
              <app-campo
                rotulo="EPI, alimentação e transporte"
                [valor]="p.maoObra.epiAlimentacaoTransporte"
                [referencia]="0"
                [desabilitado]="!podeEditar()"
                (alterado)="alterar((x) => (x.maoObra.epiAlimentacaoTransporte = $event))"
              />
            }
          </div>

          @if (p.maoObra.modelo !== 'empreitada') {
            <div class="equipe">
              <h3 class="grupo__titulo">Equipe própria</h3>
              <div class="rolagem">
                <table class="tabela tabela-equipe tabela-cartoes">
                  <thead>
                    <tr>
                      <th>Função</th>
                      <th class="num">Qtd.</th>
                      <th>Tipo</th>
                      <th class="num">Valor</th>
                      <th class="num">Dias/mês</th>
                      <th class="num">Meses</th>
                      <th class="num">Com encargos</th>
                      <th><span class="sr-only">Remover</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (pessoa of p.maoObra.equipe; track pessoa.id) {
                      <tr>
                        <td class="celula-principal">
                          <label class="campo-compacto campo-compacto--texto">
                            <input
                              type="text"
                              [disabled]="!podeEditar()"
                              [value]="pessoa.funcao"
                              placeholder="Pedreiro"
                              aria-label="Função"
                              (input)="definirEquipeTexto(pessoa.id, $event)"
                            />
                          </label>
                        </td>
                        <td class="num" data-rotulo="Qtd.">
                          <label class="campo-compacto campo-compacto--curto">
                            <input
                              appValor="numero"
                              #qtd="appValor"
                              [valor]="pessoa.qtd"
                              [disabled]="!podeEditar()"
                              aria-label="Quantidade"
                              [attr.aria-invalid]="qtd.invalido() || null"
                              (valorChange)="definirEquipe(pessoa.id, 'qtd', $event)"
                            />
                          </label>
                        </td>
                        <td data-rotulo="Tipo">
                          <label class="campo-compacto campo-compacto--texto">
                            <select
                              [disabled]="!podeEditar()"
                              [value]="pessoa.tipo"
                              aria-label="Tipo de pagamento"
                              (change)="definirEquipeTipo(pessoa.id, $event)"
                            >
                              <option value="diaria">Diária</option>
                              <option value="mensal">Mensal</option>
                            </select>
                          </label>
                        </td>
                        <td class="num" data-rotulo="Valor">
                          <label class="campo-compacto">
                            <input
                              appValor="moeda"
                              #valor="appValor"
                              [valor]="pessoa.valor || null"
                              placeholder="0"
                              [disabled]="!podeEditar()"
                              aria-label="Valor"
                              [attr.aria-invalid]="valor.invalido() || null"
                              (valorChange)="definirEquipe(pessoa.id, 'valor', $event)"
                            />
                          </label>
                        </td>
                        <td class="num" data-rotulo="Dias/mês">
                          @if (pessoa.tipo === 'diaria') {
                            <label class="campo-compacto campo-compacto--curto">
                              <input
                                appValor="numero"
                                #dias="appValor"
                                [valor]="pessoa.diasMes"
                                placeholder="22"
                                [disabled]="!podeEditar()"
                                aria-label="Dias por mês"
                                [attr.aria-invalid]="dias.invalido() || null"
                                (valorChange)="definirEquipe(pessoa.id, 'diasMes', $event)"
                              />
                            </label>
                          } @else {
                            <span class="suave">—</span>
                          }
                        </td>
                        <td class="num" data-rotulo="Meses">
                          <label class="campo-compacto campo-compacto--curto">
                            <input
                              appValor="meses"
                              #meses="appValor"
                              [valor]="pessoa.meses"
                              [placeholder]="String(r.prazoObraMeses)"
                              [disabled]="!podeEditar()"
                              aria-label="Meses"
                              [attr.aria-invalid]="meses.invalido() || null"
                              (valorChange)="definirEquipe(pessoa.id, 'meses', $event)"
                            />
                          </label>
                        </td>
                        <td class="num" data-rotulo="Com encargos">
                          {{ dinheiro(custoPessoa(pessoa.id)) }}
                        </td>
                        <td class="num celula-canto">
                          @if (podeEditar()) {
                            <button
                              mat-icon-button
                              type="button"
                              [attr.aria-label]="'Remover ' + (pessoa.funcao || 'pessoa')"
                              (click)="removerPessoa(pessoa.id)"
                            >
                              <mat-icon>delete_outline</mat-icon>
                            </button>
                          }
                        </td>
                      </tr>
                    } @empty {
                      <tr>
                        <td colspan="8" class="suave equipe__vazia">
                          Nenhuma pessoa cadastrada ainda. Adicione a equipe para o app calcular a
                          folha com encargos.
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>

              @if (podeEditar()) {
                <button mat-stroked-button type="button" (click)="adicionarPessoa()">
                  <mat-icon>person_add</mat-icon>
                  Adicionar pessoa
                </button>
              }
            </div>
          }

          <div class="grade-indicadores">
            <app-indicador
              rotulo="Mão de obra embutida no orçamento"
              [valor]="dinheiro(r.maoObraImplicita)"
              [explicacao]="
                pct(p.maoObra.pctImplicita ?? referencias().pctMaoObraImplicita) +
                ' do orçamento de obra'
              "
              dica="Quanto do R$/m² de referência corresponde a mão de obra."
            />
            <app-indicador
              rotulo="Mão de obra que você informou"
              [valor]="r.maoObraReal > 0 ? dinheiro(r.maoObraReal) : '—'"
              [explicacao]="
                r.maoObraReal > 0 ? 'empreitada e folha com encargos' : 'nada informado ainda'
              "
            />
            <app-indicador
              rotulo="Ajuste no custo total"
              [valor]="dinheiro(r.ajusteMaoObra)"
              [explicacao]="
                r.ajusteMaoObra > 0
                  ? 'sua mão de obra está acima da referência'
                  : r.ajusteMaoObra < 0
                    ? 'sua mão de obra está abaixo da referência'
                    : 'sem diferença'
              "
              [tom]="r.ajusteMaoObra > 0 ? 'amarelo' : r.ajusteMaoObra < 0 ? 'verde' : 'neutro'"
            />
          </div>
        </section>
      </div>
    }
  `,
  styles: `
    .cartao__apoio strong {
      color: var(--texto);
    }
    .cartao__titulo {
      align-items: center;
    }
    /* Bloco com o ícone em linha: quando o nome quebra, o ✦ acompanha a
       última palavra em vez de ir para a ponta direita. */
    .etapa__nome {
      display: block;
      min-width: 220px;
    }
    .etapa__peso {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
    .marca-estimado {
      font-size: 16px;
      width: 16px;
      height: 16px;
      margin-left: var(--espaco-1);
      vertical-align: -3px;
      color: var(--cor-estimado);
    }
    .suave {
      color: var(--texto-suave);
    }
    tr.estourou td {
      background: color-mix(in srgb, var(--vermelho-fundo) 55%, transparent);
    }
    tfoot td {
      border-bottom: 0;
      border-top: 2px solid var(--borda-forte);
      font-variant-numeric: tabular-nums;
    }
    .selecao {
      width: 100%;
    }
    .equipe {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--espaco-3);
    }
    .equipe .grupo__titulo {
      margin: 0;
    }
    .equipe .rolagem {
      align-self: stretch;
    }

    /* Largura mínima só no desktop: no celular as linhas viram cartões. */
    @media (min-width: 681px) {
      .tabela-etapas {
        min-width: 860px;
      }
      .tabela-equipe {
        min-width: 880px;
      }
    }

    @media (max-width: 680px) {
      .etapa__nome {
        min-width: 0;
        font-weight: 600;
      }
      /* No celular o fundo vermelho vai na linha (que virou cartão), não em
         cada célula. */
      tr.estourou {
        margin: 0 calc(-1 * var(--espaco-3));
        padding-inline: var(--espaco-3);
        border-radius: var(--raio-aviso);
        background: color-mix(in srgb, var(--vermelho-fundo) 55%, transparent);
      }
      tr.estourou td {
        background: none;
      }
      tfoot td {
        border-top: 0;
      }
      /* Sem situação, o canto do cartão fica vazio em vez de mostrar um traço solto. */
      .celula-canto .situacao-vazia {
        display: none;
      }
      .tabela-equipe td.celula-principal {
        flex-basis: 70%;
      }
      .equipe__vazia {
        flex-basis: 100%;
      }
    }
  `,
})
export class Obra {
  private readonly servico = inject(ProjetoAtivoService);
  private readonly refs = inject(ReferenciasService);
  private readonly dialogos = inject(Dialogos);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;
  protected readonly numero = numero;
  protected readonly formatarDigitavel = formatarDigitavel;
  protected readonly String = String;

  protected readonly projeto = this.servico.projeto;
  protected readonly resultado = this.servico.resultado;
  protected readonly podeEditar = this.servico.podeEditar;
  protected readonly referencias = this.refs.referencias;

  protected readonly custoM2Padrao = computed(() => {
    const p = this.projeto();
    return p ? this.refs.referencias().custoM2Padrao[p.padrao] : 0;
  });

  protected readonly cubReferencia = computed(() => {
    const p = this.projeto();
    return p ? this.refs.referencias().cubM2Padrao[p.padrao] : 0;
  });

  protected readonly totais = computed(() => {
    const r = this.resultado();
    const limite = this.refs.referencias().metas.desvioFisicoFinanceiro;
    if (!r) {
      return { pago: 0, comprometido: 0, avancoFisico: 0, avancoFinanceiro: 0, descolou: false };
    }
    const orcado = r.etapas.reduce((s, e) => s + e.orcadoSensibilizado, 0);
    const pago = r.etapas.reduce((s, e) => s + e.realizado, 0);
    const comprometido = r.etapas.reduce((s, e) => s + e.comprometido, 0);
    const avancoFisico =
      orcado > 0
        ? r.etapas.reduce((s, e) => s + e.fisico * e.orcadoSensibilizado, 0) / orcado
        : 0;
    const avancoFinanceiro = orcado > 0 ? (pago / orcado) * 100 : 0;
    return {
      pago,
      comprometido,
      avancoFisico,
      avancoFinanceiro,
      descolou: pago > 0 && avancoFinanceiro - avancoFisico > limite,
    };
  });

  protected alterar(mutacao: Parameters<ProjetoAtivoService['alterar']>[0]): void {
    this.servico.alterar(mutacao);
  }

  /** Arredonda o placeholder: centavos em valor estimado só poluem a tabela. */
  protected redondo(valor: number): number {
    return Math.round(valor);
  }

  /** `lido` já vem da máscara: `null` é célula vazia. */
  protected definirEtapa(id: string, campo: CampoEtapa, lido: number | null): void {
    this.servico.alterar((p) => {
      const etapa = p.etapas.find((e) => e.id === id);
      if (!etapa) return;
      if (campo === 'orcado') {
        etapa.orcado = lido;
      } else if (campo === 'fisico') {
        etapa.fisico = Math.min(100, Math.max(0, lido ?? 0));
      } else {
        etapa[campo] = lido ?? 0;
      }
    });
  }

  protected async voltarParaReferencia(): Promise<void> {
    const confirmado = await this.dialogos.confirmar({
      titulo: 'Voltar à referência de mercado?',
      mensagem:
        'Isso apaga os valores orçados que você digitou e volta todas as etapas para a referência de mercado. O que já foi pago e o avanço da obra continuam.',
      confirmar: 'Voltar à referência',
      destrutiva: true,
    });
    if (!confirmado) return;
    this.servico.alterar((p) => {
      for (const e of p.etapas) e.orcado = null;
    });
  }

  protected definirModelo(valor: 'empreitada' | 'direta' | 'mista'): void {
    this.servico.alterar((p) => (p.maoObra.modelo = valor));
  }

  protected adicionarPessoa(): void {
    this.servico.alterar((p) => {
      p.maoObra.equipe = [
        ...p.maoObra.equipe,
        {
          id: `p${Date.now().toString(36)}`,
          funcao: '',
          tipo: 'diaria',
          valor: 0,
          qtd: 1,
          diasMes: null,
          meses: null,
        },
      ];
    });
  }

  protected removerPessoa(id: string): void {
    this.servico.alterar((p) => {
      p.maoObra.equipe = p.maoObra.equipe.filter((x) => x.id !== id);
    });
  }

  protected definirEquipeTexto(id: string, evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.servico.alterar((p) => {
      const pessoa = p.maoObra.equipe.find((x) => x.id === id);
      if (pessoa) pessoa.funcao = valor;
    });
  }

  protected definirEquipeTipo(id: string, evento: Event): void {
    const valor = (evento.target as HTMLSelectElement).value as 'diaria' | 'mensal';
    this.servico.alterar((p) => {
      const pessoa = p.maoObra.equipe.find((x) => x.id === id);
      if (pessoa) pessoa.tipo = valor;
    });
  }

  /** `lido` já vem da máscara: `null` é célula vazia. */
  protected definirEquipe(id: string, campo: CampoEquipe, lido: number | null): void {
    this.servico.alterar((p) => {
      const pessoa = p.maoObra.equipe.find((x) => x.id === id);
      if (!pessoa) return;
      if (campo === 'qtd') pessoa.qtd = Math.max(0, lido ?? 1);
      else if (campo === 'valor') pessoa.valor = Math.max(0, lido ?? 0);
      else pessoa[campo] = lido;
    });
  }

  /** Custo de uma pessoa já com encargos — mostrado na própria linha da tabela. */
  protected custoPessoa(id: string): number {
    const p = this.projeto();
    const r = this.resultado();
    if (!p || !r) return 0;
    const pessoa = p.maoObra.equipe.find((x) => x.id === id);
    if (!pessoa) return 0;
    const encargos = 1 + (p.maoObra.pctEncargos ?? this.refs.referencias().pctEncargosFolha) / 100;
    const meses = pessoa.meses ?? r.prazoObraMeses;
    const base =
      pessoa.tipo === 'diaria'
        ? pessoa.valor * (pessoa.diasMes ?? 22) * meses * pessoa.qtd
        : pessoa.valor * meses * pessoa.qtd;
    return base * encargos;
  }
}
