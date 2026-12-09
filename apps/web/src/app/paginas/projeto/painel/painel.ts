import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import {
  dinheiro,
  meses as fmtMeses,
  pct,
  type Alerta,
  type Resultado,
  type Semaforo,
} from '@construcao/calculo';

import { Campo } from '../../../compartilhado/campo/campo';
import { Indicador, type TomIndicador } from '../../../compartilhado/indicador/indicador';
import { GraficoBarras } from '../../../compartilhado/graficos/grafico-barras';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { ReferenciasService } from '../../../nucleo/referencias.service';
import { RelatorioService } from '../../../nucleo/relatorio.service';

const TITULO: Record<Semaforo, string> = {
  verde: 'Vale construir',
  amarelo: 'Dá lucro, mas com pouca folga',
  vermelho: 'Não vale construir como está',
};

@Component({
  selector: 'app-painel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    Campo,
    Indicador,
    GraficoBarras,
    MatIconModule,
    MatButtonModule,
    MatProgressSpinnerModule,
  ],
  template: `
    @let r = resultado();
    @if (r) {
      <div class="conteudo secao">
        <!-- ------------------------------------------------ veredito -->
        <section class="veredito" [attr.data-semaforo]="r.semaforo">
          <div class="veredito__cabecalho">
            <mat-icon>{{ icone(r.semaforo) }}</mat-icon>
            <h2>{{ TITULO[r.semaforo] }}</h2>
          </div>
          <p class="veredito__frase">{{ r.veredito }}</p>
          @if (r.motivos.length) {
            <ul class="veredito__motivos">
              @for (m of r.motivos; track m) {
                <li>{{ m }}</li>
              }
            </ul>
          }
        </section>

        <!-- ----------------------------------- as três respostas, no topo -->
        <!-- São o produto. Antes ficavam a 964 px, abaixo de tudo. -->
        <section class="respostas">
          <div class="resposta resposta--destaque">
            <span class="resposta__pergunta">Quanto posso pagar por este terreno?</span>
            <strong>{{ dinheiro(r.tetoDoTerreno) }}</strong>
            <span class="resposta__nota">
              @if (r.tetoDoTerreno === 0) {
                Nem terreno de graça entrega essa margem com este preço de venda.
              } @else {
                Acima disso, a margem de {{ pct(r.margemDesejada) }} não se sustenta.
              }
            </span>
          </div>
          <div class="resposta">
            <span class="resposta__pergunta">Por quanto preciso vender para não perder dinheiro?</span>
            <strong>{{ dinheiro(r.precoEquilibrio) }}</strong>
            <span class="resposta__nota">
              {{ r.area > 0 && r.precoEquilibrio ? dinheiro(r.precoEquilibrio / r.area) + ' por m²' : 'informe a área construída' }}
            </span>
          </div>
          <div class="resposta">
            <span class="resposta__pergunta">E para ganhar {{ pct(r.margemDesejada) }}?</span>
            <strong>{{ dinheiro(r.precoAlvo) }}</strong>
            <span class="resposta__nota">
              {{ r.area > 0 && r.precoAlvo ? dinheiro(r.precoAlvo / r.area) + ' por m²' : '—' }}
            </span>
          </div>
        </section>

        <!-- ------------------------------------------------ indicadores -->
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo">
              <h2>Os números do projeto</h2>
              <span class="rodape-nota">{{ pct(r.pctEstimado) }} ainda é estimativa</span>
            </div>
          </header>

          <div class="grade-indicadores">
            @for (i of indicadoresPrimarios(); track i.rotulo) {
              <app-indicador
                [rotulo]="i.rotulo"
                [valor]="i.valor"
                [explicacao]="i.explicacao"
                [dica]="i.dica"
                [tom]="i.tom"
              />
            }
          </div>

          <div class="secundarios">
            @for (i of indicadoresSecundarios(); track i.rotulo) {
              <app-indicador
                nivel="secundario"
                [rotulo]="i.rotulo"
                [valor]="i.valor"
                [explicacao]="i.explicacao"
                [dica]="i.dica"
                [tom]="i.tom"
              />
            }
          </div>
        </section>

        <!-- ------------------------------- ajustar as premissas da conta -->
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Ajustar as premissas</h2></div>
            <p class="cartao__apoio">
              Em vez de somar custos e esperar que o preço cubra, parta do preço que o bairro paga
              e descubra quanto o projeto suporta.
            </p>
          </header>
          <div class="grade-campos">
            <app-campo
              rotulo="Preço de venda por m² no bairro"
              sufixo="/m²"
              [valor]="projeto()!.venda.precoMercadoM2"
              [referencia]="precoMercadoReferencia()"
              dica="O número mais importante da conta. Confira anúncios da sua rua."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((p) => (p.venda.precoMercadoM2 = $event))"
            />
            <app-campo
              rotulo="Margem que você quer"
              tipo="percentual"
              sufixo="%"
              [valor]="projeto()!.venda.margemDesejada"
              [referencia]="referencias().margemDesejada"
              dica="Lucro líquido sobre o preço de venda."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((p) => (p.venda.margemDesejada = $event))"
            />
          </div>
        </section>

        <!-- ------------------------------------------------ alertas -->
        <!-- Depois dos números, agrupados e recolhíveis. Seis blocos de aviso
             empurravam a grade de indicadores para fora da primeira tela. -->
        @if (gruposAlerta().length) {
          <details class="alertas" [open]="poucosAlertas()">
            <summary class="alertas__resumo">
              <mat-icon [attr.data-nivel]="nivelMaisGrave()">
                {{ iconeNivel(nivelMaisGrave()) }}
              </mat-icon>
              <span>{{ resumoAlertas() }}</span>
              <mat-icon class="alertas__seta">expand_more</mat-icon>
            </summary>

            <div class="alertas__lista">
              @for (g of gruposAlerta(); track g.titulo) {
                <p class="aviso" [class]="'aviso--' + classeNivel(g.nivel)">
                  <mat-icon>{{ iconeNivel(g.nivel) }}</mat-icon>
                  <span>
                    <strong>{{ g.titulo }}.</strong>
                    @for (d of g.detalhes; track d) {
                      <span class="aviso__detalhe">{{ d }}</span>
                    }
                  </span>
                </p>
              }
            </div>
          </details>
        }

        <!-- ------------------------------------------------ composição -->
        <div class="duas-colunas">
          <section class="cartao bloco">
            <header class="bloco__cabecalho">
              <div class="cartao__titulo"><h2>Onde vai o dinheiro</h2></div>
              <p class="cartao__apoio">Até a chave na mão, antes de qualquer custo de venda.</p>
            </header>
            <app-grafico-barras [fatias]="composicao()" [total]="r.custoTotal" />
          </section>

          <section class="cartao bloco">
            <header class="bloco__cabecalho">
              <div class="cartao__titulo"><h2>O que só aparece na venda</h2></div>
              <p class="cartao__apoio">
                Custos proporcionais ao preço — a razão pela qual o preço mínimo não é só a soma
                dos gastos.
              </p>
            </header>
            <app-grafico-barras [fatias]="custosDeVenda()" [total]="r.precoVenda" />
          </section>
        </div>

        <!-- ------------------------------------------------ relatório -->
        <section class="cartao relatorio nao-imprimir">
          <div class="relatorio__texto">
            <div class="cartao__titulo"><h2>Resumo de uma página</h2></div>
            <p class="cartao__apoio">
              Para levar ao banco, ao sócio ou ao contador. Gerado no servidor com estes mesmos
              números.
            </p>
          </div>
          <div class="relatorio__acoes">
            <button
              mat-flat-button
              type="button"
              [disabled]="relatorio.gerando()"
              (click)="gerarRelatorio()"
            >
              @if (relatorio.gerando()) {
                <mat-spinner diameter="18" />
              } @else {
                <mat-icon>picture_as_pdf</mat-icon>
              }
              Gerar PDF
            </button>
            <a mat-button [routerLink]="['../cenarios']">Ver cenários</a>
          </div>
          @if (relatorio.erro()) {
            <p class="aviso aviso--atencao" role="alert">
              <mat-icon>warning_amber</mat-icon>
              {{ relatorio.erro() }}
            </p>
          }
        </section>
      </div>
    }
  `,
  styles: `
    .veredito {
      border: 1px solid var(--borda);
      border-left: 5px solid var(--borda);
      border-radius: var(--raio);
      padding: 1rem 1.1rem; /* o mesmo do .cartao */
      background: var(--superficie);
    }
    .veredito[data-semaforo='verde'] {
      border-left-color: var(--verde);
      background: color-mix(in srgb, var(--verde-fundo) 65%, var(--superficie));
    }
    .veredito[data-semaforo='amarelo'] {
      border-left-color: var(--amarelo);
      background: color-mix(in srgb, var(--amarelo-fundo) 65%, var(--superficie));
    }
    .veredito[data-semaforo='vermelho'] {
      border-left-color: var(--vermelho);
      background: color-mix(in srgb, var(--vermelho-fundo) 65%, var(--superficie));
    }
    .veredito__cabecalho {
      display: flex;
      align-items: center;
      gap: var(--espaco-2);
      margin-bottom: var(--espaco-2);
    }
    .veredito__cabecalho h2 {
      font-size: var(--t-titulo);
    }
    .veredito[data-semaforo='verde'] .veredito__cabecalho {
      color: var(--verde);
    }
    .veredito[data-semaforo='amarelo'] .veredito__cabecalho {
      color: var(--amarelo);
    }
    .veredito[data-semaforo='vermelho'] .veredito__cabecalho {
      color: var(--vermelho);
    }
    .veredito__frase {
      font-size: var(--t-secao);
      line-height: 1.55;
      max-width: 72ch;
    }
    .veredito__motivos {
      margin: var(--espaco-3) 0 0;
      padding-left: 1.15rem;
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.5;
      max-width: 72ch;
    }

    /* ---- bloco de alertas recolhível ---- */
    .alertas {
      border: 1px solid var(--borda);
      border-radius: var(--raio);
      background: var(--superficie);
    }
    .alertas__resumo {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.7rem 0.9rem;
      min-height: 44px;
      box-sizing: border-box;
      cursor: pointer;
      font-size: var(--t-corpo);
      font-weight: 600;
      list-style: none;
      user-select: none;
    }
    .alertas__resumo::-webkit-details-marker {
      display: none;
    }
    .alertas__resumo mat-icon[data-nivel='erro'] {
      color: var(--vermelho);
    }
    .alertas__resumo mat-icon[data-nivel='atencao'] {
      color: var(--amarelo);
    }
    .alertas__resumo mat-icon[data-nivel='info'] {
      color: var(--texto-suave);
    }
    .alertas__resumo span {
      flex: 1;
    }
    .alertas__seta {
      color: var(--texto-suave);
      transition: transform 150ms ease;
    }
    .alertas[open] .alertas__seta {
      transform: rotate(180deg);
    }
    .alertas__lista {
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      padding: 0 0.6rem 0.6rem;
    }
    .alertas strong {
      font-weight: 650;
    }
    .aviso__detalhe {
      display: block;
      margin-top: 0.15rem;
    }

    /* ---- as três respostas ---- */
    .respostas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: var(--espaco-3);
    }
    /* Os secundários continuam a grade dos primários, sem um respiro a mais
       entre os dois: o bloco já dá 24 px. */
    .secundarios {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
      gap: 0 var(--espaco-6);
      margin-top: calc(var(--espaco-2) - var(--espaco-6));
      padding-top: var(--espaco-1);
      border-top: 1px solid var(--borda);
    }
    .rodape-nota {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      white-space: nowrap;
    }
    .resposta {
      display: flex;
      flex-direction: column;
      gap: var(--espaco-1);
      padding: var(--espaco-3) var(--espaco-4);
      border-radius: var(--raio-aviso);
      background: var(--superficie-2);
      border: 1px solid var(--borda);
    }
    .resposta--destaque {
      border-color: color-mix(in srgb, var(--serie-0) 45%, transparent);
      background: color-mix(in srgb, var(--serie-0) 8%, var(--superficie));
    }
    /* Duas linhas reservadas para a pergunta: lado a lado, os três valores
       ficam na mesma altura. Empilhados no celular, não precisa. */
    .resposta__pergunta {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.35;
      min-height: 2.7em;
    }
    @media (max-width: 600px) {
      .resposta__pergunta {
        min-height: 0;
      }
    }
    .resposta strong {
      font-size: var(--t-numero);
      font-weight: 650;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
      line-height: 1.12;
    }
    .resposta--destaque strong {
      color: var(--serie-0);
    }
    .resposta__nota {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.4;
    }
    .duas-colunas {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
      gap: var(--espaco-4);
    }
    .relatorio {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--espaco-4);
    }
    .relatorio__texto {
      display: flex;
      flex-direction: column;
      gap: var(--espaco-1);
      flex: 1 1 320px;
    }
    .relatorio__acoes {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espaco-2);
      align-items: center;
    }
  `,
})
export class Painel {
  private readonly servico = inject(ProjetoAtivoService);
  private readonly refs = inject(ReferenciasService);
  protected readonly relatorio = inject(RelatorioService);

  protected readonly TITULO = TITULO;
  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;

  protected readonly projeto = this.servico.projeto;
  protected readonly resultado = this.servico.resultado;
  protected readonly podeEditar = this.servico.podeEditar;
  protected readonly referencias = this.refs.referencias;

  protected readonly precoMercadoReferencia = computed(() => {
    const p = this.projeto();
    return p ? this.refs.referencias().precoVendaM2Padrao[p.padrao] : 0;
  });

  /**
   * Os quatro que decidem: quanto custa, quanto sobra, quanto rende e quanto
   * de caixa exige. O resto é contexto e vira lista compacta.
   */
  private readonly PRIMARIOS = [
    'Custo total do projeto',
    'Margem líquida',
    'Retorno anualizado',
    'Caixa máximo necessário',
  ];

  protected readonly indicadoresPrimarios = computed(() =>
    this.indicadores().filter((i) => this.PRIMARIOS.includes(i.rotulo)),
  );

  protected readonly indicadoresSecundarios = computed(() =>
    this.indicadores().filter((i) => !this.PRIMARIOS.includes(i.rotulo)),
  );

  /**
   * Agrupa avisos repetidos. Três blocos "Estouro em X" lado a lado ocupam a
   * tela inteira e dizem uma coisa só — que três etapas estouraram.
   */
  protected readonly gruposAlerta = computed(() => {
    const alertas = this.resultado()?.alertas ?? [];
    const estouros = alertas.filter((a) => a.titulo.startsWith('Estouro em'));
    const ritmo = alertas.filter((a) => a.titulo.includes('na frente da obra'));
    const avulsos = alertas.filter((a) => !estouros.includes(a) && !ritmo.includes(a));

    const grupos: Array<{ nivel: Alerta['nivel']; titulo: string; detalhes: string[] }> = [];

    if (estouros.length === 1) {
      grupos.push({ nivel: 'erro', titulo: estouros[0]!.titulo, detalhes: [estouros[0]!.detalhe] });
    } else if (estouros.length > 1) {
      grupos.push({
        nivel: 'erro',
        titulo: `${estouros.length} etapas estouraram o orçamento`,
        detalhes: estouros.map((a) => a.detalhe),
      });
    }

    if (ritmo.length === 1) {
      grupos.push({ nivel: 'atencao', titulo: ritmo[0]!.titulo, detalhes: [ritmo[0]!.detalhe] });
    } else if (ritmo.length > 1) {
      grupos.push({
        nivel: 'atencao',
        titulo: `Em ${ritmo.length} etapas o dinheiro está saindo na frente da obra`,
        detalhes: ritmo.map((a) => a.detalhe),
      });
    }

    for (const a of avulsos) {
      grupos.push({ nivel: a.nivel, titulo: a.titulo, detalhes: [a.detalhe] });
    }

    const ordem = { erro: 0, atencao: 1, info: 2 } as const;
    return grupos.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
  });

  protected readonly poucosAlertas = computed(() => this.gruposAlerta().length <= 2);

  protected readonly nivelMaisGrave = computed<Alerta['nivel']>(
    () => this.gruposAlerta()[0]?.nivel ?? 'info',
  );

  protected readonly resumoAlertas = computed(() => {
    const grupos = this.gruposAlerta();
    if (grupos.length === 1) return grupos[0]!.titulo;
    const erros = grupos.filter((g) => g.nivel === 'erro').length;
    const partes = [`${grupos.length} pontos de atenção`];
    if (erros) partes.push(`${erros} ${erros === 1 ? 'grave' : 'graves'}`);
    return partes.join(', ');
  });

  protected iconeNivel(nivel: Alerta['nivel']): string {
    return nivel === 'erro' ? 'error_outline' : nivel === 'atencao' ? 'warning_amber' : 'info_outline';
  }

  protected classeNivel(nivel: Alerta['nivel']): string {
    return nivel === 'erro' ? 'erro' : nivel === 'atencao' ? 'atencao' : 'info';
  }

  private readonly indicadores = computed(() => {
    const r = this.resultado();
    if (!r) return [];
    const metas = this.refs.referencias().metas;

    const tomMargem: TomIndicador =
      r.margemLiquida >= metas.margemVerde
        ? 'verde'
        : r.margemLiquida >= metas.margemAmarela
          ? 'amarelo'
          : 'vermelho';

    return [
      {
        rotulo: 'Custo total do projeto',
        valor: dinheiro(r.custoTotal),
        explicacao: 'Terreno, legalização, obra, indiretos e contingência',
        dica: 'Tudo o que sai do seu bolso até a casa estar pronta para vender.',
        tom: 'neutro' as TomIndicador,
      },
      {
        rotulo: 'Custo por m² construído',
        valor: dinheiro(r.custoPorM2),
        explicacao: `${pct(Math.abs(r.desvioSobreCub))} ${r.desvioSobreCub >= 0 ? 'acima' : 'abaixo'} do CUB de referência`,
        dica: 'O teste de realidade do orçamento. Muito longe do CUB da região costuma ser erro de conta, não oportunidade.',
        tom: Math.abs(r.desvioSobreCub) > 40 ? ('amarelo' as TomIndicador) : ('neutro' as TomIndicador),
      },
      {
        rotulo: 'Venda prevista',
        valor: dinheiro(r.precoVenda),
        explicacao: `${dinheiro(r.precoVendaPorM2)} por m²`,
        dica: 'VGV: o total que você espera receber vendendo.',
        tom: 'neutro' as TomIndicador,
      },
      {
        rotulo: 'Lucro líquido',
        valor: dinheiro(r.lucroLiquido),
        explicacao: 'Depois de corretagem e imposto',
        dica: 'O que efetivamente sobra na sua mão no fim.',
        tom: r.lucroLiquido >= 0 ? ('neutro' as TomIndicador) : ('vermelho' as TomIndicador),
      },
      {
        rotulo: 'Margem líquida',
        valor: pct(r.margemLiquida),
        explicacao: `Sobre o preço de venda · meta de ${pct(metas.margemVerde)}`,
        dica: 'Quanto de cada real recebido vira lucro. É a medida mais usada para comparar projetos.',
        tom: tomMargem,
      },
      {
        rotulo: 'Retorno anualizado',
        valor: pct(r.roiAnualizado),
        explicacao: `Sobre ${dinheiro(r.capitalInvestido)} de capital próprio`,
        dica: 'Quanto o seu dinheiro rendeu ao ano. Permite comparar com outras aplicações.',
        tom: r.roiAnualizado >= metas.roiVerde ? ('verde' as TomIndicador) : ('amarelo' as TomIndicador),
      },
      {
        rotulo: 'Caixa máximo necessário',
        valor: dinheiro(r.picoDeCaixa),
        explicacao: `No mês ${r.mesDoPico} da obra`,
        dica: 'O momento em que você estará mais exposto. É esse valor que precisa estar disponível, não o custo total.',
        tom: 'neutro' as TomIndicador,
      },
      {
        rotulo: 'Retorno do capital',
        valor: r.paybackMeses ? fmtMeses(r.paybackMeses) : '—',
        explicacao: r.paybackMeses ? 'Tempo até recuperar o investido' : 'Não se recupera com estes números',
        dica: 'Payback: quando o dinheiro que saiu volta para o seu bolso.',
        tom: r.paybackMeses ? ('neutro' as TomIndicador) : ('vermelho' as TomIndicador),
      },
      {
        rotulo: 'Imposto sobre a venda',
        valor: dinheiro(r.tributo.total),
        explicacao: `${pct(r.tributo.pctSobreReceita)} da receita · ${nomeRegime(r)}`,
        dica: 'A escolha do regime muda muito o resultado. O app compara os três na aba Venda e impostos.',
        tom: 'neutro' as TomIndicador,
      },
      {
        rotulo: 'Obra pode estourar até',
        valor: r.rupturaCustoPct !== null ? pct(r.rupturaCustoPct) : '—',
        explicacao: r.rupturaCustoPct !== null ? 'Antes do lucro zerar' : 'O projeto já não dá lucro',
        dica: 'Sua margem de erro na obra. Abaixo de 10% é apertado: obra que estoura 10% é rotina.',
        tom:
          r.rupturaCustoPct === null
            ? ('vermelho' as TomIndicador)
            : r.rupturaCustoPct < 10
              ? ('amarelo' as TomIndicador)
              : ('verde' as TomIndicador),
      },
      {
        rotulo: 'Preço pode cair até',
        valor: r.rupturaPrecoPct !== null ? pct(r.rupturaPrecoPct) : '—',
        explicacao: r.rupturaPrecoPct !== null ? 'Antes do lucro zerar' : 'O projeto já não dá lucro',
        dica: 'Quanto o mercado pode piorar sem você perder dinheiro.',
        tom:
          r.rupturaPrecoPct === null
            ? ('vermelho' as TomIndicador)
            : r.rupturaPrecoPct < 8
              ? ('amarelo' as TomIndicador)
              : ('verde' as TomIndicador),
      },
      {
        rotulo: 'Prazo total',
        valor: fmtMeses(r.prazoTotalMeses),
        explicacao: `${fmtMeses(r.prazoObraMeses)} de obra + venda`,
        dica: 'Quanto tempo o dinheiro fica preso. Prazo longo derruba o retorno anualizado mesmo com boa margem.',
        tom: 'neutro' as TomIndicador,
      },
    ];
  });

  protected readonly composicao = computed(() => {
    const r = this.resultado();
    if (!r) return [];
    return [
      { rotulo: 'Terreno, ITBI e registro', valor: r.custoTerreno, cor: 0 },
      { rotulo: 'Projetos e legalização', valor: r.custoPreObra, cor: 1 },
      { rotulo: 'Obra', valor: r.custoObraDireta + r.ajusteMaoObra, cor: 2 },
      { rotulo: 'Custos indiretos', valor: r.custoIndireto, cor: 3 },
      { rotulo: 'Contingência', valor: r.contingencia, cor: 4 },
      { rotulo: 'Juros do capital', valor: r.custoFinanceiro, cor: 5 },
    ];
  });

  protected readonly custosDeVenda = computed(() => {
    const r = this.resultado();
    if (!r) return [];
    return [
      { rotulo: 'Corretagem', valor: r.corretagem, cor: 0 },
      { rotulo: 'Imposto sobre o lucro', valor: r.tributo.total, cor: 2 },
      { rotulo: 'Marketing e cartório', valor: r.custoVendaFixo, cor: 4 },
    ];
  });

  protected icone(s: Semaforo): string {
    return s === 'verde' ? 'check_circle' : s === 'amarelo' ? 'warning_amber' : 'cancel';
  }

  protected alterar(mutacao: Parameters<ProjetoAtivoService['alterar']>[0]): void {
    this.servico.alterar(mutacao);
  }

  protected async gerarRelatorio(): Promise<void> {
    const id = this.projeto()?.id;
    if (!id) return;
    await this.servico.salvarAgora();
    const url = await this.relatorio.gerar(id);
    if (url) window.open(url, '_blank', 'noopener');
  }
}

function nomeRegime(r: Resultado): string {
  switch (r.tributo.regime) {
    case 'presumido':
      return 'Lucro Presumido';
    case 'ret':
      return 'RET';
    default:
      return 'pessoa física';
  }
}
