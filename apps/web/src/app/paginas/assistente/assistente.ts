import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  calcular,
  dinheiro,
  novoProjeto,
  pct,
  type ModeloMaoObra,
  type Padrao,
  type Projeto,
  type RegimeTributario,
} from '@construcao/calculo';

import { Campo } from '../../compartilhado/campo/campo';
import { ProjetosService } from '../../nucleo/projetos.service';
import { ReferenciasService } from '../../nucleo/referencias.service';

const TOTAL_PASSOS = 5;

@Component({
  selector: 'app-assistente',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    Campo,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonToggleModule,
    MatProgressBarModule,
    MatCheckboxModule,
  ],
  template: `
    <div class="conteudo assistente">
      <header>
        <h1>Novo projeto</h1>
        <p class="apoio">
          Cinco perguntas curtas. <strong>Nenhum campo é obrigatório</strong>: o que você deixar
          em branco entra com a referência de mercado, e você refina depois.
        </p>
        <mat-progress-bar
          mode="determinate"
          [value]="(passo() / TOTAL_PASSOS) * 100"
          [attr.aria-label]="'Passo ' + passo() + ' de ' + TOTAL_PASSOS"
        />
        <span class="contador">Passo {{ passo() }} de {{ TOTAL_PASSOS }}</span>
      </header>

      <div class="colunas">
        <section class="cartao painel">
          @switch (passo()) {
            @case (1) {
              <h2>Onde é o terreno?</h2>
              <p class="cartao__apoio">
                Se você ainda está procurando, marque a opção abaixo: o app calcula o
                <strong>máximo que você pode pagar</strong> pelo terreno em vez de pedir o preço.
              </p>

              <mat-checkbox [checked]="rascunho().terrenoProcurando" (change)="alternarProcurando()">
                Ainda estou procurando terreno
              </mat-checkbox>

              <div class="grade-campos">
                <mat-form-field>
                  <mat-label>Apelido do projeto</mat-label>
                  <input
                    matInput
                    [value]="rascunho().apelido"
                    (input)="definirTexto('apelido', $event)"
                    placeholder="Casa 120 m² — Jardim das Acácias"
                  />
                </mat-form-field>

                <mat-form-field>
                  <mat-label>Bairro</mat-label>
                  <input matInput [value]="rascunho().bairro" (input)="definirTexto('bairro', $event)" />
                </mat-form-field>

                <mat-form-field>
                  <mat-label>Cidade</mat-label>
                  <input matInput [value]="rascunho().cidade" (input)="definirTexto('cidade', $event)" />
                </mat-form-field>

                <app-campo
                  rotulo="Área do terreno"
                  tipo="area"
                  sufixo="m²"
                  [valor]="rascunho().areaTerreno"
                  [referencia]="250"
                  (alterado)="alterar((p) => (p.areaTerreno = $event))"
                />

                @if (!rascunho().terrenoProcurando) {
                  <app-campo
                    rotulo="Preço do terreno"
                    [valor]="rascunho().terreno.preco"
                    [referencia]="0"
                    dica="O valor pedido, sem ITBI nem cartório — esses o app soma depois."
                    (alterado)="alterar((p) => (p.terreno.preco = $event))"
                  />
                }
              </div>
            }

            @case (2) {
              <h2>O que você vai construir?</h2>
              <p class="cartao__apoio">
                Com a área e o padrão o app já monta o orçamento inteiro, distribuído nas 15
                etapas da obra.
              </p>

              <div class="grade-campos">
                <app-campo
                  rotulo="Área construída"
                  tipo="area"
                  sufixo="m²"
                  [valor]="rascunho().areaConstruida"
                  [referencia]="120"
                  dica="A área total a construir, somando todos os pavimentos."
                  (alterado)="alterar((p) => (p.areaConstruida = $event))"
                />
                <app-campo
                  rotulo="Pavimentos"
                  tipo="numero"
                  [valor]="rascunho().pavimentos"
                  [referencia]="1"
                  (alterado)="alterar((p) => (p.pavimentos = $event ?? 1))"
                />
                <app-campo
                  rotulo="Quartos"
                  tipo="numero"
                  [valor]="rascunho().quartos"
                  [referencia]="3"
                  (alterado)="alterar((p) => (p.quartos = $event))"
                />
                <app-campo
                  rotulo="Banheiros"
                  tipo="numero"
                  [valor]="rascunho().banheiros"
                  [referencia]="2"
                  (alterado)="alterar((p) => (p.banheiros = $event))"
                />
              </div>

              <fieldset class="escolha">
                <legend>Padrão de acabamento</legend>
                <mat-button-toggle-group
                  [value]="rascunho().padrao"
                  (change)="definirPadrao($event.value)"
                  aria-label="Padrão de acabamento"
                >
                  <mat-button-toggle value="popular">Popular</mat-button-toggle>
                  <mat-button-toggle value="normal">Normal</mat-button-toggle>
                  <mat-button-toggle value="alto">Alto</mat-button-toggle>
                </mat-button-toggle-group>
                <p class="escolha__apoio">
                  Referência de obra para o padrão escolhido:
                  <strong>{{ dinheiro(custoM2Padrao()) }} por m²</strong>, material e mão de obra
                  juntos. Dá para ajustar no orçamento depois.
                </p>
              </fieldset>
            }

            @case (3) {
              <h2>Como você vai executar a obra?</h2>
              <p class="cartao__apoio">
                Isso muda o custo total de verdade. Em administração direta, lembre que sobre o
                salário ainda incidem os encargos — quase o dobro da folha.
              </p>

              <fieldset class="escolha">
                <legend>Modelo de execução</legend>
                <mat-button-toggle-group
                  [value]="rascunho().maoObra.modelo"
                  (change)="definirModelo($event.value)"
                  aria-label="Modelo de execução"
                  class="vertical"
                >
                  <mat-button-toggle value="empreitada">
                    Empreitada global — um empreiteiro por valor fechado
                  </mat-button-toggle>
                  <mat-button-toggle value="direta">
                    Administração direta — eu contrato e pago a equipe
                  </mat-button-toggle>
                  <mat-button-toggle value="mista">
                    Mista — parte empreitada, parte minha
                  </mat-button-toggle>
                </mat-button-toggle-group>
              </fieldset>

              @if (rascunho().maoObra.modelo !== 'direta') {
                <div class="grade-campos">
                  <app-campo
                    rotulo="Valor da empreitada"
                    [valor]="rascunho().maoObra.empreitadaValor"
                    [referencia]="0"
                    dica="Só a mão de obra. Deixe em branco se ainda não tem a proposta."
                    (alterado)="alterar((p) => (p.maoObra.empreitadaValor = $event))"
                  />
                </div>
              }
            }

            @case (4) {
              <h2>Dinheiro e prazo</h2>
              <p class="cartao__apoio">
                O app usa isso para calcular o retorno anualizado e avisar se o seu capital não
                cobre o pico da obra.
              </p>

              <div class="grade-campos">
                <app-campo
                  rotulo="Capital próprio disponível"
                  [valor]="rascunho().capitalProprio"
                  [referencia]="0"
                  dica="Quanto você tem para colocar na obra. Deixe em branco se não souber."
                  (alterado)="alterar((p) => (p.capitalProprio = $event))"
                />
                <app-campo
                  rotulo="Prazo de obra"
                  tipo="meses"
                  sufixo="meses"
                  [valor]="rascunho().prazoObraMeses"
                  [referencia]="referencias().prazoObraMeses"
                  (alterado)="alterar((p) => (p.prazoObraMeses = $event))"
                />
                <app-campo
                  rotulo="Prazo até vender"
                  tipo="meses"
                  sufixo="meses"
                  [valor]="rascunho().prazoVendaMeses"
                  [referencia]="referencias().prazoVendaMeses"
                  dica="Depois do habite-se, quanto tempo até achar comprador."
                  (alterado)="alterar((p) => (p.prazoVendaMeses = $event))"
                />
                <app-campo
                  rotulo="Valor financiado"
                  [valor]="rascunho().financiamento.valor"
                  [referencia]="0"
                  dica="Deixe em branco se for tudo capital próprio."
                  (alterado)="alterar((p) => (p.financiamento.valor = $event))"
                />
                @if ((rascunho().financiamento.valor ?? 0) > 0) {
                  <app-campo
                    rotulo="Juros do financiamento"
                    tipo="percentual"
                    sufixo="% ao mês"
                    [valor]="rascunho().financiamento.taxaMensal"
                    [referencia]="1.2"
                    (alterado)="alterar((p) => (p.financiamento.taxaMensal = $event))"
                  />
                }
              </div>
            }

            @case (5) {
              <h2>Por quanto se vende no bairro?</h2>
              <p class="cartao__apoio">
                É o número mais importante da conta toda, e o único que o app não consegue
                estimar bem por você — preço varia de rua para rua.
              </p>

              <details class="como-descobrir">
                <summary>Como descobrir isso em 15 minutos</summary>
                <ol>
                  <li>Procure casas à venda no seu bairro, com área parecida, em portais de imóveis.</li>
                  <li>Para cada uma, divida o preço pedido pela área construída anunciada.</li>
                  <li>Anote de 5 a 8 resultados e descarte o mais alto e o mais baixo.</li>
                  <li>Tire a média dos que sobraram e desconte de 5% a 10%, porque preço anunciado não é preço fechado.</li>
                </ol>
              </details>

              <div class="grade-campos">
                <app-campo
                  rotulo="Preço de venda por m²"
                  sufixo="/m²"
                  [valor]="rascunho().venda.precoMercadoM2"
                  [referencia]="precoVendaPadrao()"
                  dica="O que se pede por m² construído no bairro, para este padrão."
                  (alterado)="alterar((p) => (p.venda.precoMercadoM2 = $event))"
                />
                <app-campo
                  rotulo="Margem que você quer"
                  tipo="percentual"
                  sufixo="%"
                  [valor]="rascunho().venda.margemDesejada"
                  [referencia]="referencias().margemDesejada"
                  dica="Lucro líquido sobre o preço de venda. De 20% a 25% é um bom resultado."
                  (alterado)="alterar((p) => (p.venda.margemDesejada = $event))"
                />
              </div>

              <fieldset class="escolha">
                <legend>Como você vai vender</legend>
                <mat-form-field>
                  <mat-label>Regime tributário</mat-label>
                  <mat-select
                    [value]="rascunho().venda.regime"
                    (selectionChange)="definirRegime($event.value)"
                  >
                    <mat-option value="pf">Pessoa física — ganho de capital</mat-option>
                    <mat-option value="presumido">Empresa — Lucro Presumido</mat-option>
                    <mat-option value="ret">Empresa — RET / patrimônio de afetação</mat-option>
                  </mat-select>
                  <mat-hint>
                    Não sabe? Deixe em pessoa física. O app compara os três depois, e a diferença
                    costuma ser grande — vale confirmar com um contador.
                  </mat-hint>
                </mat-form-field>
              </fieldset>
            }
          }
        </section>

        <!-- Prévia ao vivo: o resultado aparece antes de terminar o cadastro -->
        <aside class="cartao previa" [attr.data-semaforo]="resultado().semaforo">
          <span class="previa__titulo">Como está ficando</span>
          <strong class="previa__semaforo">{{ rotuloSemaforo() }}</strong>
          <p class="previa__veredito">{{ resultado().veredito }}</p>

          <dl class="previa__numeros">
            <div>
              <dt>Custo total estimado</dt>
              <dd>{{ dinheiro(resultado().custoTotal) }}</dd>
            </div>
            <div>
              <dt>Venda prevista</dt>
              <dd>{{ dinheiro(resultado().precoVenda) }}</dd>
            </div>
            <div>
              <dt>Margem líquida</dt>
              <dd>{{ pct(resultado().margemLiquida) }}</dd>
            </div>
            @if (rascunho().terrenoProcurando) {
              <div class="previa__destaque">
                <dt>Máximo a pagar pelo terreno</dt>
                <dd>{{ dinheiro(resultado().tetoDoTerreno) }}</dd>
              </div>
            } @else {
              <div>
                <dt>Preço mínimo de venda</dt>
                <dd>{{ dinheiro(resultado().precoEquilibrio) }}</dd>
              </div>
            }
          </dl>

          <p class="previa__nota">
            {{ pct(resultado().pctEstimado) }} desta conta ainda é referência de mercado.
          </p>
        </aside>
      </div>

      <footer class="navegacao">
        <button mat-button type="button" [disabled]="passo() === 1" (click)="voltar()">
          <mat-icon>arrow_back</mat-icon>
          Voltar
        </button>
        <span class="espaco"></span>
        @if (passo() < TOTAL_PASSOS) {
          <button mat-flat-button type="button" (click)="avancar()">
            Continuar
            <mat-icon iconPositionEnd>arrow_forward</mat-icon>
          </button>
        } @else {
          <button mat-flat-button type="button" [disabled]="salvando()" (click)="concluir()">
            <mat-icon>check</mat-icon>
            Criar projeto
          </button>
        }
      </footer>

      @if (erro()) {
        <p class="aviso aviso--erro" role="alert">
          <mat-icon>error_outline</mat-icon>
          {{ erro() }}
        </p>
      }
    </div>
  `,
  styles: `
    .assistente {
      max-width: 1040px;
    }
    h1 {
      font-size: var(--t-titulo);
    }
    .apoio {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      margin: 0.2rem 0 0.9rem;
    }
    .apoio strong {
      color: var(--texto);
    }
    .contador {
      display: block;
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
      margin-top: 0.35rem;
    }
    .colunas {
      display: grid;
      grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
      gap: 0.9rem;
      margin-top: 1rem;
      align-items: start;
    }
    .painel {
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
    }
    .painel h2 {
      font-size: var(--t-secao);
    }
    .escolha {
      border: 0;
      margin: 0.4rem 0 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .escolha legend {
      font-size: var(--t-rotulo);
      font-weight: 650;
      letter-spacing: 0.055em;
      text-transform: uppercase;
      color: var(--texto-suave);
      padding: 0;
      margin-bottom: 0.1rem;
    }
    .escolha__apoio {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
    }
    mat-button-toggle-group.vertical {
      flex-direction: column;
      align-items: stretch;
    }
    .como-descobrir {
      background: var(--superficie-2);
      border: 1px solid var(--borda);
      border-radius: 10px;
      padding: 0.6rem 0.8rem;
      font-size: var(--t-apoio);
    }
    .como-descobrir summary {
      cursor: pointer;
      font-weight: 600;
      color: var(--serie-0);
    }
    .como-descobrir ol {
      margin: 0.6rem 0 0;
      padding-left: 1.2rem;
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      color: var(--texto-suave);
      line-height: 1.45;
    }
    .previa {
      position: sticky;
      top: 72px;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      border-left: 4px solid var(--borda);
    }
    .previa[data-semaforo='verde'] {
      border-left-color: var(--verde);
    }
    .previa[data-semaforo='amarelo'] {
      border-left-color: var(--amarelo);
    }
    .previa[data-semaforo='vermelho'] {
      border-left-color: var(--vermelho);
    }
    .previa__titulo {
      font-size: var(--t-rotulo);
      font-weight: 650;
      letter-spacing: 0.055em;
      text-transform: uppercase;
      color: var(--texto-suave);
    }
    .previa__semaforo {
      font-size: 1rem;
      font-weight: 700;
    }
    .previa[data-semaforo='verde'] .previa__semaforo {
      color: var(--verde);
    }
    .previa[data-semaforo='amarelo'] .previa__semaforo {
      color: var(--amarelo);
    }
    .previa[data-semaforo='vermelho'] .previa__semaforo {
      color: var(--vermelho);
    }
    .previa__veredito {
      font-size: var(--t-apoio);
      line-height: 1.45;
      color: var(--texto);
    }
    .previa__numeros {
      margin: 0.3rem 0 0;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
    }
    .previa__numeros dt {
      font-size: var(--t-rotulo);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      font-weight: 650;
      color: var(--texto-suave);
    }
    .previa__numeros dd {
      margin: 0;
      font-size: 1rem;
      font-weight: 650;
      font-variant-numeric: tabular-nums;
    }
    .previa__destaque dd {
      color: var(--serie-0);
    }
    .previa__nota {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
      border-top: 1px solid var(--borda);
      padding-top: 0.5rem;
      margin-top: 0.25rem;
    }
    .navegacao {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin-top: 1rem;
    }
    .espaco {
      flex: 1;
    }
    @media (max-width: 860px) {
      .colunas {
        grid-template-columns: 1fr;
      }
      .previa {
        position: static;
        order: -1;
      }
    }
  `,
})
export class Assistente {
  private readonly projetos = inject(ProjetosService);
  private readonly refs = inject(ReferenciasService);
  private readonly router = inject(Router);

  protected readonly TOTAL_PASSOS = TOTAL_PASSOS;
  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;
  protected readonly referencias = this.refs.referencias;

  protected readonly passo = signal(1);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  protected readonly rascunho = signal<Projeto>(
    novoProjeto(this.refs.referencias(), { apelido: '' }),
  );

  protected readonly resultado = computed(() =>
    calcular(this.rascunho(), this.refs.referencias()),
  );

  protected readonly custoM2Padrao = computed(
    () => this.refs.referencias().custoM2Padrao[this.rascunho().padrao],
  );

  protected readonly precoVendaPadrao = computed(
    () => this.refs.referencias().precoVendaM2Padrao[this.rascunho().padrao],
  );

  protected readonly rotuloSemaforo = computed(() => {
    switch (this.resultado().semaforo) {
      case 'verde':
        return 'Vale construir';
      case 'amarelo':
        return 'Dá lucro, mas com pouca folga';
      default:
        return 'Não fecha como está';
    }
  });

  protected alterar(mutacao: (p: Projeto) => void): void {
    const copia = structuredClone(this.rascunho()) as Projeto;
    mutacao(copia);
    this.rascunho.set(copia);
  }

  protected definirTexto(campo: 'apelido' | 'bairro' | 'cidade', evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.alterar((p) => {
      p[campo] = valor;
    });
  }

  protected definirPadrao(padrao: Padrao): void {
    this.alterar((p) => (p.padrao = padrao));
  }

  protected definirModelo(modelo: ModeloMaoObra): void {
    this.alterar((p) => (p.maoObra.modelo = modelo));
  }

  protected definirRegime(regime: RegimeTributario): void {
    this.alterar((p) => (p.venda.regime = regime));
  }

  protected alternarProcurando(): void {
    this.alterar((p) => {
      p.terrenoProcurando = !p.terrenoProcurando;
      if (p.terrenoProcurando) p.terreno.preco = null;
    });
  }

  protected avancar(): void {
    this.passo.update((n) => Math.min(TOTAL_PASSOS, n + 1));
  }

  protected voltar(): void {
    this.passo.update((n) => Math.max(1, n - 1));
  }

  protected async concluir(): Promise<void> {
    this.salvando.set(true);
    this.erro.set(null);
    try {
      const p = this.rascunho();
      const id = await this.projetos.criar({
        ...p,
        apelido: p.apelido.trim() || this.apelidoAutomatico(),
      });
      await this.router.navigate(['/projeto', id]);
    } catch (e: unknown) {
      // Mostrar o motivo real poupa o usuário de adivinhar — e poupa a gente de
      // depurar no escuro quando o relato é "não funcionou".
      const detalhe = (e as { message?: string })?.message;
      this.erro.set(
        detalhe
          ? `Não foi possível criar o projeto: ${detalhe}`
          : 'Não foi possível criar o projeto agora. Tente novamente em instantes.',
      );
    } finally {
      this.salvando.set(false);
    }
  }

  /** Ninguém deveria ser barrado por não ter dado nome ao projeto. */
  private apelidoAutomatico(): string {
    const p = this.rascunho();
    const area = p.areaConstruida ? `${p.areaConstruida} m²` : 'Projeto';
    const local = p.bairro || p.cidade;
    return local ? `Casa ${area} — ${local}` : `Casa ${area}`;
  }
}
