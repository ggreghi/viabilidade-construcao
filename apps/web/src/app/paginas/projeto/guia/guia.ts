import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatExpansionModule } from '@angular/material/expansion';
import { dinheiro, pct } from '@construcao/calculo';

import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { ReferenciasService } from '../../../nucleo/referencias.service';

interface CustoEsquecido {
  nome: string;
  porque: string;
  onde: string;
}

const ESQUECIDOS: CustoEsquecido[] = [
  {
    nome: 'CNO e INSS da obra',
    porque:
      'A obra precisa de matrícula no Cadastro Nacional de Obras, e a Receita cobra contribuição previdenciária calculada pela área e pelo padrão quando não há nota fiscal de mão de obra. Quem contrata pedreiro sem nota quase sempre descobre isso só no fim, quando vai pedir o habite-se.',
    onde: 'Outros custos → Projetos e legalização',
  },
  {
    nome: 'Habite-se',
    porque:
      'Sem o habite-se o comprador não consegue financiamento, e financiamento é como a maioria das casas é comprada. Na prática, casa sem habite-se encalha ou vende com desconto pesado.',
    onde: 'Outros custos → Projetos e legalização',
  },
  {
    nome: 'Averbação da construção na matrícula',
    porque:
      'Enquanto a construção não é averbada, o que existe no cartório ainda é um terreno vazio. Você não consegue vender a casa como casa.',
    onde: 'Outros custos → Projetos e legalização',
  },
  {
    nome: 'Ligações definitivas de água, luz e esgoto',
    porque:
      'A ligação provisória de obra não vira definitiva sozinha, e sem a definitiva não sai o habite-se. É um custo pequeno que trava o fim do processo.',
    onde: 'Outros custos → Projetos e legalização',
  },
  {
    nome: 'Encargos sobre a folha',
    porque:
      'Quem contrata direto orça o salário e esquece que encargos somam de 70% a 100% em cima. Dois pedreiros a R$ 3 mil por 10 meses não custam R$ 60 mil, custam perto de R$ 110 mil.',
    onde: 'Obra → Mão de obra',
  },
  {
    nome: 'Contingência',
    porque:
      'Nenhuma obra sai exatamente pelo orçado. Sem uma reserva de 8% a 12%, o primeiro imprevisto vira obra parada — e obra parada custa mais caro do que obra cara.',
    onde: 'Obra → Base do orçamento',
  },
  {
    nome: 'Custo do capital parado',
    porque:
      'Seu dinheiro fica preso por um ou dois anos. Mesmo sem financiamento, isso tem um custo de oportunidade. Com financiamento, os juros entram direto na conta.',
    onde: 'Outros custos → Contingência e custo do capital',
  },
  {
    nome: 'Corretagem na venda',
    porque:
      'De 5% a 6% do preço, cobrados no fim, quando você já gastou tudo. Em uma casa de R$ 800 mil são R$ 48 mil que simplesmente não chegam na sua mão.',
    onde: 'Venda e impostos',
  },
  {
    nome: 'Imposto sobre o lucro',
    porque:
      'Pessoa física paga ganho de capital; empresa paga sobre a receita. A diferença entre o melhor e o pior regime costuma passar de dezenas de milhares de reais no mesmo projeto.',
    onde: 'Venda e impostos → Qual regime pagar menos imposto',
  },
  {
    nome: 'IPTU do terreno durante a obra',
    porque:
      'O terreno continua gerando IPTU em todos os meses em que a obra anda. Sozinho é pouco; somado a seguro, caçamba, contador e vigilância vira um valor que merece estar na conta.',
    onde: 'Outros custos → Custos indiretos',
  },
];

@Component({
  selector: 'app-guia',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, MatIconModule, MatExpansionModule],
  template: `
    <div class="conteudo secao guia">
      <section class="cartao bloco">
        <header class="bloco__cabecalho">
          <div class="cartao__titulo"><h2>Os 10 custos que quase todo iniciante esquece</h2></div>
          <p class="cartao__apoio">
            Todos já estão no seu projeto, pré-preenchidos pela referência de mercado. Esta lista é
            para você saber o que são e por que importam.
          </p>
        </header>

        <mat-accordion multi="false">
          @for (c of esquecidos; track c.nome; let i = $index) {
            <mat-expansion-panel>
              <mat-expansion-panel-header>
                <mat-panel-title>
                  <span class="numero">{{ i + 1 }}</span>
                  {{ c.nome }}
                </mat-panel-title>
              </mat-expansion-panel-header>
              <p class="texto">{{ c.porque }}</p>
              <p class="onde">
                <mat-icon aria-hidden="true">my_location</mat-icon>
                <span>No app: {{ c.onde }}</span>
              </p>
            </mat-expansion-panel>
          }
        </mat-accordion>
      </section>

      <section class="cartao bloco">
        <header class="bloco__cabecalho">
          <div class="cartao__titulo">
            <h2>Como descobrir o preço de venda do seu bairro em 15 minutos</h2>
          </div>
          <p class="cartao__apoio">
            É o número que mais mexe no resultado e o único que o app não consegue estimar bem por
            você — preço muda de rua para rua.
          </p>
        </header>
        <ol class="passos">
          <li>
            Procure, em portais de imóveis, casas <strong>à venda</strong> no seu bairro, com área
            construída parecida com a que você vai fazer. Casas prontas, não terrenos.
          </li>
          <li>
            Para cada anúncio, divida o preço pedido pela área construída. Anote o resultado em
            reais por m².
          </li>
          <li>
            Junte de 5 a 8 anúncios e <strong>descarte o mais caro e o mais barato</strong>: quase
            sempre são anúncio desatualizado ou imóvel com problema.
          </li>
          <li>
            Tire a média dos que sobraram e <strong>desconte de 5% a 10%</strong>, porque preço
            anunciado não é preço fechado.
          </li>
          <li>
            Confira com um corretor que atue no bairro. Ele sabe o que fechou de verdade nos
            últimos meses, e isso vale mais do que qualquer anúncio.
          </li>
        </ol>
        <p class="aviso aviso--info">
          <mat-icon>info_outline</mat-icon>
          <span>
            Hoje o seu projeto está usando
            <strong>{{ dinheiro(precoM2()) }} por m²</strong> de venda. Se esse número estiver 10%
            otimista, sua margem cai de {{ pct(margem()) }} para cerca de
            {{ pct(margemComQueda()) }}.
            <a routerLink="../cenarios">Teste no simulador de cenários.</a>
          </span>
        </p>
      </section>

      <section class="cartao bloco">
        <header class="bloco__cabecalho">
          <div class="cartao__titulo"><h2>A ordem certa de fazer as coisas</h2></div>
          <p class="cartao__apoio">
            Fazer na ordem errada custa dinheiro: o erro clássico é comprar o terreno antes de
            saber se a conta fecha.
          </p>
        </header>
        <ol class="linha-do-tempo">
          @for (etapa of cronologia; track etapa.titulo) {
            <li>
              <div class="marcador">
                <mat-icon aria-hidden="true">{{ etapa.icone }}</mat-icon>
              </div>
              <div>
                <strong>{{ etapa.titulo }}</strong>
                <p class="texto">{{ etapa.descricao }}</p>
              </div>
            </li>
          }
        </ol>
      </section>

      <section class="cartao bloco">
        <header class="bloco__cabecalho">
          <div class="cartao__titulo"><h2>O que cada indicador quer dizer</h2></div>
        </header>
        <dl class="glossario">
          @for (g of glossario; track g.termo) {
            <div>
              <dt>{{ g.termo }}</dt>
              <dd>{{ g.explicacao }}</dd>
            </div>
          }
        </dl>
      </section>

      <p class="rodape-aviso">
        Este app organiza a sua decisão, não substitui profissional. As referências de custo, CUB
        e alíquotas são pontos de partida editáveis, com base de
        {{ referencias().dataReferencia }}. Antes de comprar terreno ou assinar contrato, confirme
        o orçamento com um engenheiro ou arquiteto responsável e a parte tributária com um
        contador.
      </p>
    </div>
  `,
  styles: `
    .guia {
      max-width: 880px;
    }
    /* Lista de painéis sem sombra dentro do cartão: uma moldura só, com
       divisórias. O cabeçalho cresce com o título (no celular, nomes de duas
       linhas ficavam espremidos nos 48 px fixos). */
    mat-accordion {
      display: block;
      border: 1px solid var(--borda);
      border-radius: var(--raio-aviso);
      overflow: hidden;
      --mat-expansion-container-background-color: transparent;
    }
    mat-expansion-panel.mat-expansion-panel {
      box-shadow: none;
      border-radius: 0;
    }
    mat-expansion-panel.mat-expansion-panel + mat-expansion-panel {
      border-top: 1px solid var(--borda);
    }
    mat-expansion-panel-header.mat-expansion-panel-header {
      height: auto;
      min-height: 48px;
      padding: var(--espaco-3) var(--espaco-4);
    }
    mat-panel-title {
      align-items: center;
      line-height: 1.35;
    }
    .numero {
      display: inline-grid;
      place-items: center;
      width: 1.3rem;
      height: 1.3rem;
      border-radius: 50%;
      background: var(--superficie-2);
      color: var(--texto-suave);
      font-size: var(--t-rotulo);
      font-weight: 700;
      margin-right: 0.5rem;
      flex: none;
    }
    .texto {
      font-size: var(--t-apoio);
      line-height: 1.55;
      color: var(--texto-suave);
    }
    .onde {
      display: flex;
      align-items: flex-start;
      gap: var(--espaco-2);
      font-size: var(--t-apoio);
      color: var(--serie-0);
      margin-top: var(--espaco-2);
    }
    .onde mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      flex: none;
      margin-top: 1px;
    }
    .passos {
      margin: 0;
      padding-left: 1.2rem;
      display: flex;
      flex-direction: column;
      gap: 0.45rem;
      font-size: var(--t-corpo);
      line-height: 1.55;
    }
    .passos strong {
      font-weight: 650;
    }
    .linha-do-tempo {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
    }
    .linha-do-tempo li {
      display: grid;
      grid-template-columns: 34px 1fr;
      gap: 0.7rem;
      padding-bottom: 0.9rem;
      position: relative;
    }
    .linha-do-tempo li:not(:last-child)::before {
      content: '';
      position: absolute;
      left: 16px;
      top: 30px;
      bottom: 0;
      width: 2px;
      background: var(--borda);
    }
    .marcador {
      display: grid;
      place-items: center;
      width: 34px;
      height: 34px;
      border-radius: 50%;
      background: var(--superficie-2);
      border: 1px solid var(--borda);
      z-index: 1;
    }
    .marcador mat-icon {
      font-size: 1.05rem;
      width: 1.05rem;
      height: 1.05rem;
      color: var(--serie-0);
    }
    .linha-do-tempo strong {
      font-size: var(--t-corpo);
    }
    /* Termo à esquerda e explicação à direita no desktop, para correr o
       olho pelos termos; empilhados no celular. */
    .glossario {
      margin: 0;
      display: flex;
      flex-direction: column;
    }
    .glossario > div {
      display: grid;
      grid-template-columns: 10rem minmax(0, 1fr);
      gap: var(--espaco-1) var(--espaco-4);
      padding: var(--espaco-3) 0;
      border-top: 1px solid var(--borda);
    }
    .glossario > div:first-child {
      border-top: 0;
      padding-top: 0;
    }
    .glossario dt {
      font-size: var(--t-corpo);
      font-weight: 650;
    }
    .glossario dd {
      margin: 0;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.5;
    }
    @media (max-width: 600px) {
      .glossario > div {
        grid-template-columns: 1fr;
      }
    }
    .rodape-aviso {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.55;
      padding: var(--espaco-3) var(--espaco-1);
    }
  `,
})
export class Guia {
  private readonly servico = inject(ProjetoAtivoService);
  private readonly refs = inject(ReferenciasService);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;
  protected readonly esquecidos = ESQUECIDOS;
  protected readonly referencias = this.refs.referencias;

  protected readonly precoM2 = computed(() => this.servico.resultado()?.precoVendaPorM2 ?? 0);
  protected readonly margem = computed(() => this.servico.resultado()?.margemLiquida ?? 0);

  /** Margem se o preço de venda vier 10% abaixo do esperado. */
  protected readonly margemComQueda = computed(() => {
    const r = this.servico.resultado();
    if (!r || r.precoVenda <= 0) return 0;
    const preco = r.precoVenda * 0.9;
    // Corretagem e tributo acompanham o preço; o resto do custo não muda.
    const corretagem = preco * (r.precoVenda > 0 ? r.corretagem / r.precoVenda : 0);
    const tributo = preco * (r.tributo.pctSobreReceita / 100);
    const lucro = preco - corretagem - r.custoVendaFixo - r.custoTotal - tributo;
    return (lucro / preco) * 100;
  });

  protected readonly cronologia = [
    {
      icone: 'search',
      titulo: '1. Descubra o preço de venda do bairro',
      descricao:
        'Antes de olhar terreno. É esse número que determina quanto o projeto inteiro pode custar.',
    },
    {
      icone: 'calculate',
      titulo: '2. Calcule o teto que pode pagar pelo terreno',
      descricao:
        'Marque "ainda estou procurando" na aba Terreno. O app faz a conta de trás para frente e te dá o valor máximo. Negocie com esse número na cabeça.',
    },
    {
      icone: 'gavel',
      titulo: '3. Faça a due diligence antes de assinar',
      descricao:
        'Certidões do imóvel e do vendedor, matrícula atualizada, zoneamento na prefeitura. Terreno barato com problema de documentação não é barato.',
    },
    {
      icone: 'architecture',
      titulo: '4. Sondagem e projetos',
      descricao:
        'A sondagem define a fundação, que é onde orçamento de iniciante mais erra. Com os projetos em mãos, substitua as estimativas pelos valores reais.',
    },
    {
      icone: 'description',
      titulo: '5. Aprovação e alvará',
      descricao:
        'Prefeitura, concessionárias, ART ou RRT do responsável técnico e matrícula da obra no CNO. Só depois do alvará é que a obra começa de verdade.',
    },
    {
      icone: 'construction',
      titulo: '6. Obra, medindo avanço toda semana',
      descricao:
        'Lance o que pagou e meça quanto está pronto. Quando o dinheiro passa na frente da obra, você descobre em semanas, não no fim.',
    },
    {
      icone: 'verified',
      titulo: '7. Habite-se e averbação',
      descricao:
        'Ligações definitivas, vistoria, habite-se e averbação na matrícula. Sem isso o comprador não financia.',
    },
    {
      icone: 'sell',
      titulo: '8. Venda',
      descricao:
        'Com o regime tributário já decidido com seu contador — não depois da venda, quando não dá mais para escolher.',
    },
  ];

  protected readonly glossario = [
    {
      termo: 'VGV',
      explicacao: 'Valor Geral de Vendas: o total que você espera receber vendendo o imóvel.',
    },
    {
      termo: 'Margem líquida',
      explicacao:
        'Quanto de cada real recebido vira lucro no seu bolso, depois de todos os custos, da corretagem e do imposto. É a medida mais usada para comparar projetos.',
    },
    {
      termo: 'ROI anualizado',
      explicacao:
        'O retorno sobre o seu capital, convertido para uma taxa ao ano. Permite comparar a obra com outras aplicações: 30% em dois anos não é a mesma coisa que 30% em um.',
    },
    {
      termo: 'Preço de equilíbrio',
      explicacao:
        'O preço de venda em que o lucro é exatamente zero. Abaixo dele você perde dinheiro.',
    },
    {
      termo: 'Método residual',
      explicacao:
        'A forma profissional de avaliar terreno: parte-se do preço de venda, descontam-se todos os custos e a margem desejada, e o que sobra é o máximo que o terreno pode custar.',
    },
    {
      termo: 'CUB',
      explicacao:
        'Custo Unitário Básico da construção, publicado mensalmente pelos sindicatos da indústria da construção de cada estado. Serve de régua para saber se o seu orçamento está dentro da realidade.',
    },
    {
      termo: 'Curva S',
      explicacao:
        'O desembolso da obra acumulado no tempo. Tem esse nome porque começa devagar na fundação, acelera na estrutura e desacelera no acabamento.',
    },
    {
      termo: 'Pico de caixa',
      explicacao:
        'O momento de maior exposição financeira. É o valor que você precisa ter disponível — e não o custo total, que nunca sai todo de uma vez.',
    },
  ];
}
