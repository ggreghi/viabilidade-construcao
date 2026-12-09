import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatRadioModule } from '@angular/material/radio';
import {
  calcular,
  dinheiro,
  metrosQuadrados,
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

/** O modelo de execução muda o custo de verdade: cada opção diz o que é. */
const MODELOS: readonly { valor: ModeloMaoObra; titulo: string; descricao: string }[] = [
  { valor: 'empreitada', titulo: 'Empreitada global', descricao: 'Um empreiteiro por valor fechado' },
  { valor: 'direta', titulo: 'Administração direta', descricao: 'Eu contrato e pago a equipe' },
  { valor: 'mista', titulo: 'Mista', descricao: 'Parte empreitada, parte minha' },
];

@Component({
  selector: 'app-assistente',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Campo,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonToggleModule,
    MatProgressBarModule,
    MatCheckboxModule,
    MatRadioModule,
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
        <section class="cartao bloco painel" aria-labelledby="assistente-pergunta">
          @switch (passo()) {
            @case (1) {
              <header class="bloco__cabecalho">
                <div class="cartao__titulo">
                  <h2 #pergunta id="assistente-pergunta" tabindex="-1">Onde é o terreno?</h2>
                </div>
                <p class="cartao__apoio">
                  Se você ainda está procurando, marque a opção abaixo: o app calcula o
                  <strong>máximo que você pode pagar</strong> pelo terreno em vez de pedir o preço.
                </p>
              </header>

              <mat-checkbox [checked]="rascunho().terrenoProcurando" (change)="alternarProcurando()">
                Ainda estou procurando terreno
              </mat-checkbox>

              <div class="grade-campos">
                <mat-form-field floatLabel="always">
                  <mat-label>Apelido do projeto</mat-label>
                  <input
                    matInput
                    name="apelido"
                    autocomplete="off"
                    placeholder="Ex.: Casa 120 m² — Centro"
                    [value]="rascunho().apelido"
                    (input)="definirTexto('apelido', $event)"
                  />
                  <mat-hint>Em branco, o app dá um nome</mat-hint>
                </mat-form-field>

                <mat-form-field floatLabel="always">
                  <mat-label>Bairro</mat-label>
                  <input
                    matInput
                    name="bairro"
                    [value]="rascunho().bairro"
                    (input)="definirTexto('bairro', $event)"
                  />
                </mat-form-field>

                <mat-form-field floatLabel="always">
                  <mat-label>Cidade</mat-label>
                  <input
                    matInput
                    name="cidade"
                    [value]="rascunho().cidade"
                    (input)="definirTexto('cidade', $event)"
                  />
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
              <header class="bloco__cabecalho">
                <div class="cartao__titulo">
                  <h2 #pergunta id="assistente-pergunta" tabindex="-1">O que você vai construir?</h2>
                </div>
                <p class="cartao__apoio">
                  Com a área e o padrão o app já monta o orçamento inteiro, distribuído nas 15
                  etapas da obra.
                </p>
              </header>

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

              <fieldset class="grupo">
                <legend class="grupo__titulo">Padrão de acabamento</legend>
                <mat-button-toggle-group
                  class="segmentos"
                  [value]="rascunho().padrao"
                  (change)="definirPadrao($event.value)"
                  aria-label="Padrão de acabamento"
                >
                  <mat-button-toggle value="popular">Popular</mat-button-toggle>
                  <mat-button-toggle value="normal">Normal</mat-button-toggle>
                  <mat-button-toggle value="alto">Alto</mat-button-toggle>
                </mat-button-toggle-group>
                <p class="nota">
                  Referência de obra para o padrão escolhido:
                  <strong>{{ dinheiro(custoM2Padrao()) }} por m²</strong>, material e mão de obra
                  juntos. Dá para ajustar no orçamento depois.
                </p>
              </fieldset>
            }

            @case (3) {
              <header class="bloco__cabecalho">
                <div class="cartao__titulo">
                  <h2 #pergunta id="assistente-pergunta" tabindex="-1">
                    Como você vai executar a obra?
                  </h2>
                </div>
                <p class="cartao__apoio">
                  Isso muda o custo total de verdade. Em administração direta, lembre que sobre o
                  salário ainda incidem os encargos — quase o dobro da folha.
                </p>
              </header>

              <fieldset class="grupo">
                <legend class="grupo__titulo">Modelo de execução</legend>
                <mat-radio-group
                  class="opcoes"
                  [value]="rascunho().maoObra.modelo"
                  (change)="definirModelo($event.value)"
                  aria-label="Modelo de execução"
                >
                  @for (m of modelos; track m.valor) {
                    <mat-radio-button class="opcao" [value]="m.valor">
                      <span class="opcao__titulo">{{ m.titulo }}</span>
                      <span class="opcao__descricao">{{ m.descricao }}</span>
                    </mat-radio-button>
                  }
                </mat-radio-group>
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
              <header class="bloco__cabecalho">
                <div class="cartao__titulo">
                  <h2 #pergunta id="assistente-pergunta" tabindex="-1">Dinheiro e prazo</h2>
                </div>
                <p class="cartao__apoio">
                  O app usa isso para calcular o retorno anualizado e avisar se o seu capital não
                  cobre o pico da obra.
                </p>
              </header>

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
              <header class="bloco__cabecalho">
                <div class="cartao__titulo">
                  <h2 #pergunta id="assistente-pergunta" tabindex="-1">
                    Por quanto se vende no bairro?
                  </h2>
                </div>
                <p class="cartao__apoio">
                  É o número mais importante da conta toda, e o único que o app não consegue
                  estimar bem por você — preço varia de rua para rua.
                </p>
              </header>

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

              <fieldset class="grupo" aria-describedby="regime-nota">
                <legend class="grupo__titulo">Como você vai vender</legend>
                <p class="nota nota--antes" id="regime-nota">
                  Não sabe? Deixe em pessoa física. O app compara os três depois, e a diferença
                  costuma ser grande — vale confirmar com um contador.
                </p>
                <mat-form-field class="regime">
                  <mat-label>Regime tributário</mat-label>
                  <mat-select
                    [value]="rascunho().venda.regime"
                    (selectionChange)="definirRegime($event.value)"
                  >
                    <mat-option value="pf">Pessoa física — ganho de capital</mat-option>
                    <mat-option value="presumido">Empresa — Lucro Presumido</mat-option>
                    <mat-option value="ret">Empresa — RET / patrimônio de afetação</mat-option>
                  </mat-select>
                </mat-form-field>
              </fieldset>
            }
          }
        </section>

        <!-- Prévia ao vivo: o resultado aparece antes de terminar o cadastro -->
        <aside
          class="cartao previa"
          aria-labelledby="previa-titulo"
          [attr.data-semaforo]="resultado().semaforo"
        >
          <h2 class="previa__titulo" id="previa-titulo">Como está ficando</h2>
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
      </div>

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
      margin: var(--espaco-1) 0 var(--espaco-4);
    }
    .apoio strong {
      color: var(--texto);
    }
    .contador {
      display: block;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      margin-top: var(--espaco-2);
    }

    /* Desktop: pergunta e botões à esquerda, prévia fixa à direita. No
       celular a ordem é pergunta, prévia e botões: quem preenche vê o efeito
       logo abaixo e avança em seguida, sem a prévia empurrar a pergunta para
       fora da primeira tela. */
    .colunas {
      display: grid;
      grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
      grid-template-areas:
        'painel previa'
        'navegacao previa';
      grid-template-rows: auto 1fr;
      gap: var(--espaco-4);
      margin-top: var(--espaco-4);
      align-items: start;
    }
    .painel {
      grid-area: painel;
    }
    .painel h2 {
      font-size: var(--t-secao);
      /* A pergunta recebe o foco ao trocar de passo; a barra do app não a cobre. */
      scroll-margin-top: 88px;
    }
    .painel h2:focus {
      outline: none;
    }
    .nota {
      margin: var(--espaco-2) 0 0;
      font-size: var(--t-apoio);
      line-height: 1.45;
      color: var(--texto-suave);
      max-width: 60ch;
    }
    /* Orientação que vem antes do controle: separa dele como o título. */
    .nota--antes {
      margin: 0 0 var(--espaco-3);
    }
    .nota strong {
      color: var(--texto);
      font-weight: 600;
    }

    /* Padrão: três segmentos do mesmo tamanho, com 44 px de toque. */
    .segmentos {
      --mat-button-toggle-height: 44px;
      display: flex;
      width: 100%;
      max-width: 26rem;
    }
    .segmentos mat-button-toggle {
      flex: 1;
    }

    .regime {
      width: 100%;
      max-width: 30rem;
    }

    .como-descobrir {
      background: var(--superficie-2);
      border: 1px solid var(--borda);
      border-radius: var(--raio-aviso);
      padding: 0 var(--espaco-4);
      font-size: var(--t-apoio);
    }
    .como-descobrir summary {
      cursor: pointer;
      font-weight: 600;
      color: var(--serie-0);
      /* 44 px de toque na linha inteira. */
      padding: 12px 0;
      line-height: 20px;
    }
    .como-descobrir ol {
      margin: 0 0 var(--espaco-4);
      padding-left: 1.2rem;
      display: flex;
      flex-direction: column;
      gap: var(--espaco-1);
      color: var(--texto-suave);
      line-height: 1.45;
    }

    .previa {
      grid-area: previa;
      position: sticky;
      top: 72px;
      display: flex;
      flex-direction: column;
      gap: var(--espaco-2);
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
      font-size: var(--t-secao);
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
      margin: var(--espaco-1) 0 0;
      display: flex;
      flex-direction: column;
      gap: var(--espaco-2);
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
      font-size: var(--t-secao);
      font-weight: 650;
      font-variant-numeric: tabular-nums;
    }
    .previa__destaque dd {
      color: var(--serie-0);
    }
    .previa__nota {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      border-top: 1px solid var(--borda);
      padding-top: var(--espaco-2);
      margin-top: var(--espaco-1);
    }

    .navegacao {
      grid-area: navegacao;
      display: flex;
      align-items: center;
      gap: var(--espaco-2);
    }
    .espaco {
      flex: 1;
    }

    @media (max-width: 860px) {
      .colunas {
        grid-template-columns: minmax(0, 1fr);
        grid-template-areas:
          'painel'
          'previa'
          'navegacao';
        grid-template-rows: none;
      }
      .previa {
        position: static;
      }
      /* Dois números por linha: a prévia cabe em meia tela. Rótulo e valor
         dividem as linhas da grade (subgrid), então um rótulo que quebra em
         duas linhas não desalinha o valor do vizinho. */
      .previa__numeros {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 0 var(--espaco-4);
      }
      .previa__numeros > div {
        display: grid;
        grid-row: span 2;
        grid-template-rows: subgrid;
      }
      .previa__numeros dt {
        align-self: end;
      }
      .previa__numeros dd {
        margin-bottom: var(--espaco-3);
      }
      .previa__numeros > div:nth-last-child(-n + 2) dd {
        margin-bottom: 0;
      }
    }
  `,
})
export class Assistente {
  private readonly projetos = inject(ProjetosService);
  private readonly refs = inject(ReferenciasService);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);

  protected readonly TOTAL_PASSOS = TOTAL_PASSOS;
  protected readonly modelos = MODELOS;
  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;
  protected readonly referencias = this.refs.referencias;

  protected readonly passo = signal(1);
  protected readonly salvando = signal(false);
  protected readonly erro = signal<string | null>(null);

  /** A pergunta do passo atual, que recebe o foco quando o passo muda. */
  private readonly pergunta = viewChild<ElementRef<HTMLElement>>('pergunta');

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

  /**
   * Ninguém deveria ser barrado por não ter dado nome ao projeto. Sem área
   * informada, fica só "Casa" (antes saía "Casa Projeto").
   */
  private readonly apelidoAutomatico = computed(() => {
    const p = this.rascunho();
    const casa = p.areaConstruida ? `Casa ${metrosQuadrados(p.areaConstruida)}` : 'Casa';
    const local = p.bairro.trim() || p.cidade.trim();
    return local ? `${casa} — ${local}` : casa;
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
    this.irPara(Math.min(TOTAL_PASSOS, this.passo() + 1));
  }

  protected voltar(): void {
    this.irPara(Math.max(1, this.passo() - 1));
  }

  /**
   * Troca de passo e leva o foco à pergunta nova: quem usa leitor de tela
   * ouve o que mudou, e no celular a tela sobe até ela.
   */
  private irPara(passo: number): void {
    if (passo === this.passo()) return;
    this.passo.set(passo);
    afterNextRender(() => this.pergunta()?.nativeElement.focus(), { injector: this.injector });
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
}
