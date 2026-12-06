import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatSelectModule } from '@angular/material/select';
import { dinheiro, lerValorBR, numero, pct } from '@construcao/calculo';

import { Campo } from '../../../compartilhado/campo/campo';
import { Indicador } from '../../../compartilhado/indicador/indicador';
import { GraficoCurvaS } from '../../../compartilhado/graficos/grafico-curva-s';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { ReferenciasService } from '../../../nucleo/referencias.service';

@Component({
  selector: 'app-obra',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Campo,
    Indicador,
    GraficoCurvaS,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    MatSelectModule,
  ],
  template: `
    @let p = projeto();
    @let r = resultado();
    @if (p && r) {
      <div class="conteudo secao">
        <section class="cartao">
          <div class="cartao__titulo"><h2>Base do orçamento</h2></div>
          <p class="cartao__apoio">
            O orçamento das 15 etapas sai da área construída multiplicada pelo custo por m² do
            padrão escolhido — material e mão de obra juntos, como no R$/m² de mercado. Você
            substitui etapa por etapa conforme os orçamentos chegam.
          </p>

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

        <section class="cartao">
          <div class="cartao__titulo"><h2>Curva S: previsto contra realizado</h2></div>
          <app-grafico-curva-s
            [fluxo]="r.fluxo"
            [fisicoAtual]="totais().avancoFisico"
            [financeiroAtual]="totais().avancoFinanceiro"
          />
        </section>

        <section class="cartao">
          <div class="cartao__titulo">
            <h2>Orçamento por etapa</h2>
            @if (podeEditar()) {
              <button
                mat-button
                type="button"
                matTooltip="Volta todas as etapas para a referência de mercado"
                (click)="voltarParaReferencia()"
              >
                <mat-icon>restart_alt</mat-icon>
                Voltar à referência
              </button>
            }
          </div>
          <p class="cartao__apoio">
            <strong>Orçado</strong> é o que você planeja gastar. <strong>Comprometido</strong> é o
            que já contratou mas não pagou. <strong>Pago</strong> é o que saiu da conta.
            <strong>Pronta</strong> é quanto da etapa está fisicamente concluída.
          </p>

          <div class="rolagem">
            <table class="tabela tabela-etapas">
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
                  <tr [class.estourou]="e.estourou">
                    <td class="etapa__nome">
                      {{ e.nome }}
                      @if (e.estimado) {
                        <mat-icon
                          class="marca-estimado"
                          matTooltip="Valor estimado pela referência de mercado. Digite para usar o seu orçamento."
                          >auto_awesome</mat-icon
                        >
                      }
                    </td>
                    <td class="num suave">{{ numero(e.pct, 1) }}%</td>
                    <td class="num">
                      <input
                        class="entrada"
                        type="text"
                        inputmode="decimal"
                        [disabled]="!podeEditar()"
                        [value]="e.orcado === null ? '' : e.orcado"
                        [placeholder]="redondo(e.orcadoEfetivo)"
                        [attr.aria-label]="'Orçado em ' + e.nome"
                        (input)="definirEtapa(e.id, 'orcado', $event)"
                      />
                    </td>
                    <td class="num">
                      <input
                        class="entrada"
                        type="text"
                        inputmode="decimal"
                        [disabled]="!podeEditar()"
                        [value]="e.comprometido || ''"
                        placeholder="0"
                        [attr.aria-label]="'Comprometido em ' + e.nome"
                        (input)="definirEtapa(e.id, 'comprometido', $event)"
                      />
                    </td>
                    <td class="num">
                      <input
                        class="entrada"
                        type="text"
                        inputmode="decimal"
                        [disabled]="!podeEditar()"
                        [value]="e.realizado || ''"
                        placeholder="0"
                        [attr.aria-label]="'Pago em ' + e.nome"
                        (input)="definirEtapa(e.id, 'realizado', $event)"
                      />
                    </td>
                    <td class="num">
                      <input
                        class="entrada entrada--curta"
                        type="text"
                        inputmode="numeric"
                        [disabled]="!podeEditar()"
                        [value]="e.fisico || ''"
                        placeholder="0"
                        [attr.aria-label]="'Avanço físico de ' + e.nome"
                        (input)="definirEtapa(e.id, 'fisico', $event)"
                      />
                      <span class="sufixo">%</span>
                    </td>
                    <td class="num">
                      @if (e.estourou) {
                        <span class="etiqueta etiqueta--vermelho" [matTooltip]="'Pago ' + dinheiro(e.realizado) + ' contra ' + dinheiro(e.orcadoSensibilizado) + ' orçados'">
                          +{{ dinheiro(e.desvio) }}
                        </span>
                      } @else if (e.alertaRitmo) {
                        <span class="etiqueta etiqueta--amarelo" matTooltip="Pagamento adiantado em relação ao avanço da obra">
                          ritmo
                        </span>
                      } @else if (e.fisico >= 100) {
                        <span class="etiqueta etiqueta--verde">pronta</span>
                      } @else if (e.fisico > 0) {
                        <span class="etiqueta">em andamento</span>
                      } @else {
                        <span class="suave">—</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
              <tfoot>
                <tr>
                  <td><strong>Total</strong></td>
                  <td class="num suave">100%</td>
                  <td class="num"><strong>{{ dinheiro(r.custoObraDireta) }}</strong></td>
                  <td class="num"><strong>{{ dinheiro(totais().comprometido) }}</strong></td>
                  <td class="num"><strong>{{ dinheiro(totais().pago) }}</strong></td>
                  <td class="num"><strong>{{ pct(totais().avancoFisico) }}</strong></td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section class="cartao">
          <div class="cartao__titulo"><h2>Mão de obra</h2></div>
          <p class="cartao__apoio">
            O orçamento por etapa já embute mão de obra. O que você informa aqui é
            <strong>comparado</strong> com ela, e só a diferença entra no custo — somar seria
            contar duas vezes.
          </p>

          <div class="grade-campos">
            <div class="campo-select">
              <label for="modelo-mo">Modelo de execução</label>
              <select
                id="modelo-mo"
                class="entrada entrada--larga"
                [disabled]="!podeEditar()"
                [value]="p.maoObra.modelo"
                (change)="definirModelo($event)"
              >
                <option value="empreitada">Empreitada global</option>
                <option value="direta">Administração direta</option>
                <option value="mista">Mista</option>
              </select>
            </div>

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
            <div class="rolagem">
              <table class="tabela">
                <thead>
                  <tr>
                    <th>Função</th>
                    <th class="num">Qtd.</th>
                    <th>Tipo</th>
                    <th class="num">Valor</th>
                    <th class="num">Dias/mês</th>
                    <th class="num">Meses</th>
                    <th class="num">Com encargos</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (pessoa of p.maoObra.equipe; track pessoa.id) {
                    <tr>
                      <td>
                        <input
                          class="entrada entrada--texto"
                          type="text"
                          [disabled]="!podeEditar()"
                          [value]="pessoa.funcao"
                          placeholder="Pedreiro"
                          aria-label="Função"
                          (input)="definirEquipeTexto(pessoa.id, $event)"
                        />
                      </td>
                      <td class="num">
                        <input
                          class="entrada entrada--curta"
                          type="text"
                          inputmode="numeric"
                          [disabled]="!podeEditar()"
                          [value]="pessoa.qtd"
                          aria-label="Quantidade"
                          (input)="definirEquipe(pessoa.id, 'qtd', $event)"
                        />
                      </td>
                      <td>
                        <select
                          class="entrada"
                          [disabled]="!podeEditar()"
                          [value]="pessoa.tipo"
                          aria-label="Tipo de pagamento"
                          (change)="definirEquipeTipo(pessoa.id, $event)"
                        >
                          <option value="diaria">Diária</option>
                          <option value="mensal">Mensal</option>
                        </select>
                      </td>
                      <td class="num">
                        <input
                          class="entrada"
                          type="text"
                          inputmode="decimal"
                          [disabled]="!podeEditar()"
                          [value]="pessoa.valor || ''"
                          aria-label="Valor"
                          (input)="definirEquipe(pessoa.id, 'valor', $event)"
                        />
                      </td>
                      <td class="num">
                        @if (pessoa.tipo === 'diaria') {
                          <input
                            class="entrada entrada--curta"
                            type="text"
                            inputmode="numeric"
                            [disabled]="!podeEditar()"
                            [value]="pessoa.diasMes ?? ''"
                            placeholder="22"
                            aria-label="Dias por mês"
                            (input)="definirEquipe(pessoa.id, 'diasMes', $event)"
                          />
                        } @else {
                          <span class="suave">—</span>
                        }
                      </td>
                      <td class="num">
                        <input
                          class="entrada entrada--curta"
                          type="text"
                          inputmode="numeric"
                          [disabled]="!podeEditar()"
                          [value]="pessoa.meses ?? ''"
                          [placeholder]="String(r.prazoObraMeses)"
                          aria-label="Meses"
                          (input)="definirEquipe(pessoa.id, 'meses', $event)"
                        />
                      </td>
                      <td class="num suave">{{ dinheiro(custoPessoa(pessoa.id)) }}</td>
                      <td class="num">
                        @if (podeEditar()) {
                          <button
                            mat-icon-button
                            type="button"
                            [attr.aria-label]="'Remover ' + (pessoa.funcao || 'pessoa')"
                            (click)="removerPessoa(pessoa.id)"
                          >
                            <mat-icon>close</mat-icon>
                          </button>
                        }
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="8" class="suave">
                        Nenhuma pessoa cadastrada ainda. Adicione a equipe para o app calcular a
                        folha com encargos.
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @if (podeEditar()) {
              <button mat-button type="button" (click)="adicionarPessoa()">
                <mat-icon>person_add</mat-icon>
                Adicionar pessoa
              </button>
            }
          }

          <div class="grade-indicadores">
            <app-indicador
              rotulo="Mão de obra embutida no orçamento"
              [valor]="dinheiro(r.maoObraImplicita)"
              [explicacao]="pct(p.maoObra.pctImplicita ?? referencias().pctMaoObraImplicita) + ' do orçamento de obra'"
              dica="Quanto do R$/m² de referência corresponde a mão de obra."
            />
            <app-indicador
              rotulo="Mão de obra que você informou"
              [valor]="r.maoObraReal > 0 ? dinheiro(r.maoObraReal) : '—'"
              [explicacao]="r.maoObraReal > 0 ? 'empreitada e folha com encargos' : 'nada informado ainda'"
            />
            <app-indicador
              rotulo="Ajuste no custo total"
              [valor]="dinheiro(r.ajusteMaoObra)"
              [explicacao]="r.ajusteMaoObra > 0 ? 'sua mão de obra está acima da referência' : r.ajusteMaoObra < 0 ? 'sua mão de obra está abaixo da referência' : 'sem diferença'"
              [tom]="r.ajusteMaoObra > 0 ? 'amarelo' : r.ajusteMaoObra < 0 ? 'verde' : 'neutro'"
            />
          </div>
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
    .cartao__apoio strong {
      color: var(--texto);
    }
    .tabela-etapas {
      min-width: 820px;
    }
    .etapa__nome {
      min-width: 220px;
      display: flex;
      align-items: center;
      gap: 0.3rem;
    }
    .marca-estimado {
      font-size: 0.9rem;
      width: 0.9rem;
      height: 0.9rem;
      color: var(--cor-estimado);
      flex: none;
    }
    .suave {
      color: var(--texto-suave);
    }
    tr.estourou td {
      background: color-mix(in srgb, var(--vermelho-fundo) 55%, transparent);
    }
    .entrada {
      /* Alvo de toque: 24px era impossível de acertar com o polegar no
         canteiro. 36px no desktop, 44px no celular — o mínimo confortável. */
      min-height: 36px;
      width: 100%;
      min-width: 86px;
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
    .entrada:focus-visible {
      outline: 2px solid var(--serie-0);
      outline-offset: -1px;
      border-color: var(--serie-0);
    }
    .entrada:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .entrada::placeholder {
      color: var(--cor-estimado);
      opacity: 0.75;
    }
    .entrada--curta {
      min-width: 54px;
      max-width: 62px;
    }
    .entrada--texto {
      text-align: left;
      min-width: 120px;
      max-width: none;
    }
    .entrada--larga {
      max-width: none;
      text-align: left;
    }
    .sufixo {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
      margin-left: 0.15rem;
    }
    tfoot td {
      border-bottom: 0;
      border-top: 2px solid var(--borda-forte);
      font-variant-numeric: tabular-nums;
    }
    .campo-select {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding-bottom: 1.2rem;
    }
    .campo-select label {
      font-size: var(--t-rotulo);
      font-weight: 650;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--texto-suave);
    }
    .campo-select .entrada {
      padding: 0.6rem 0.5rem;
    }

    @media (max-width: 680px) {
      .entrada {
        min-height: 44px;
        font-size: var(--t-corpo);
      }
    }
  `,
})
export class Obra {
  private readonly servico = inject(ProjetoAtivoService);
  private readonly refs = inject(ReferenciasService);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;
  protected readonly numero = numero;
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
  protected redondo(valor: number): string {
    return String(Math.round(valor));
  }

  protected definirEtapa(
    id: string,
    campo: 'orcado' | 'comprometido' | 'realizado' | 'fisico',
    evento: Event,
  ): void {
    const lido = lerValorBR((evento.target as HTMLInputElement).value);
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

  protected voltarParaReferencia(): void {
    const confirmado = confirm(
      'Isso apaga os valores orçados que você digitou e volta todas as etapas para a referência de mercado. O que já foi pago e o avanço da obra continuam. Prosseguir?',
    );
    if (!confirmado) return;
    this.servico.alterar((p) => {
      for (const e of p.etapas) e.orcado = null;
    });
  }

  protected definirModelo(evento: Event): void {
    const valor = (evento.target as HTMLSelectElement).value as 'empreitada' | 'direta' | 'mista';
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

  protected definirEquipe(
    id: string,
    campo: 'qtd' | 'valor' | 'diasMes' | 'meses',
    evento: Event,
  ): void {
    const lido = lerValorBR((evento.target as HTMLInputElement).value);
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
