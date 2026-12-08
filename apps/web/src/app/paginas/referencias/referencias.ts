import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { numero, type Padrao } from '@construcao/calculo';

import { Campo, type TipoCampo } from '../../compartilhado/campo/campo';
import { Dialogos } from '../../compartilhado/dialogo/dialogos';
import { ReferenciasService } from '../../nucleo/referencias.service';

/** Um campo da tela, pelo caminho do valor dentro das referências. */
interface CampoReferencia {
  caminho: string;
  rotulo: string;
  tipo: TipoCampo;
  sufixo: string;
  dica?: string;
}

const PADROES: Padrao[] = ['popular', 'normal', 'alto'];

const porPadrao = (raiz: string, prefixo: string): CampoReferencia[] =>
  PADROES.map((pa) => ({
    caminho: `${raiz}.${pa}`,
    rotulo: `${prefixo} ${pa}`,
    tipo: 'moeda',
    sufixo: '/m²',
  }));

const pct = (caminho: string, rotulo: string, dica?: string): CampoReferencia => ({
  caminho,
  rotulo,
  tipo: 'percentual',
  sufixo: '%',
  dica,
});

const prazo = (caminho: string, rotulo: string): CampoReferencia => ({
  caminho,
  rotulo,
  tipo: 'meses',
  sufixo: 'meses',
});

@Component({
  selector: 'app-referencias',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, Campo, MatIconModule, MatButtonModule],
  template: `
    <div class="conteudo secao referencias">
      <header>
        <h1>Referências de mercado</h1>
        <p class="apoio">
          São os números que o app usa quando você deixa um campo em branco. Ajuste para a sua
          região e eles passam a valer em todos os seus projetos.
        </p>
      </header>

      @let ajustados = servico.quantidadeAjustes();
      <p
        class="aviso"
        [class.aviso--atencao]="servico.origem() === 'local'"
        [class.aviso--info]="servico.origem() !== 'local'"
      >
        <mat-icon>{{ servico.origem() === 'local' ? 'edit' : 'public' }}</mat-icon>
        <span>
          @switch (servico.origem()) {
            @case ('local') {
              Você está usando <strong>referências ajustadas por você</strong> em
              {{ ajustados }} {{ ajustados === 1 ? 'campo' : 'campos' }}, salvas neste aparelho.
              Elas têm precedência sobre o benchmark publicado.
            }
            @case ('remoto') {
              Usando o <strong>benchmark publicado</strong>, base de
              {{ r().dataReferencia }}, atualizado sem precisar de nova versão do app.
            }
            @default {
              Usando os <strong>valores embutidos no app</strong>, base de
              {{ r().dataReferencia }}.
            }
          }
        </span>
      </p>

      <section class="cartao bloco">
        <header class="bloco__cabecalho">
          <div class="cartao__titulo"><h2>Custo de obra por m²</h2></div>
          <p class="cartao__apoio">
            Material e mão de obra juntos, como no R$/m² de mercado. É daqui que sai o orçamento
            das 15 etapas quando você informa só a área.
          </p>
        </header>
        <ng-container *ngTemplateOutlet="grade; context: { $implicit: custo }" />
      </section>

      <section class="cartao bloco">
        <header class="bloco__cabecalho">
          <div class="cartao__titulo"><h2>CUB de referência</h2></div>
          <p class="cartao__apoio">
            Só serve de régua: o app compara o seu custo por m² com este valor para avisar quando
            o orçamento parece irreal. Publicado mensalmente pelo sindicato da construção do seu
            estado.
          </p>
        </header>
        <ng-container *ngTemplateOutlet="grade; context: { $implicit: cub }" />
      </section>

      <section class="cartao bloco">
        <header class="bloco__cabecalho">
          <div class="cartao__titulo"><h2>Preço de venda por m²</h2></div>
          <p class="cartao__apoio">
            O ponto de partida sugerido em projetos novos. Varia enormemente por bairro — vale
            calibrar com o que você conhece da sua cidade.
          </p>
        </header>
        <ng-container *ngTemplateOutlet="grade; context: { $implicit: venda }" />
      </section>

      <section class="cartao bloco">
        <header class="bloco__cabecalho">
          <div class="cartao__titulo"><h2>Percentuais e prazos</h2></div>
        </header>
        <fieldset class="grupo">
          <legend class="grupo__titulo">Compra e venda</legend>
          <ng-container *ngTemplateOutlet="grade; context: { $implicit: compraEVenda }" />
        </fieldset>
        <fieldset class="grupo">
          <legend class="grupo__titulo">Obra</legend>
          <ng-container *ngTemplateOutlet="grade; context: { $implicit: obra }" />
        </fieldset>
        <fieldset class="grupo">
          <legend class="grupo__titulo">Prazos e margem</legend>
          <ng-container *ngTemplateOutlet="grade; context: { $implicit: prazosEMargem }" />
        </fieldset>
      </section>

      <section class="cartao bloco">
        <header class="bloco__cabecalho">
          <div class="cartao__titulo"><h2>Metas do semáforo</h2></div>
          <p class="cartao__apoio">
            Os critérios que decidem se um projeto aparece verde, amarelo ou vermelho. São seus:
            ajuste ao seu apetite de risco.
          </p>
        </header>
        <ng-container *ngTemplateOutlet="grade; context: { $implicit: metas }" />
      </section>

      <section class="cartao bloco">
        <header class="bloco__cabecalho">
          <div class="cartao__titulo"><h2>Alíquotas tributárias</h2></div>
        </header>
        <p class="aviso aviso--atencao">
          <mat-icon>gavel</mat-icon>
          <span>
            Estas alíquotas são <strong>referência, não aconselhamento</strong>. Elas desconsideram
            particularidades da sua situação, como outras receitas no ano, isenções de ganho de
            capital, custo de manter empresa e os requisitos do RET. Confirme com seu contador
            antes de escolher como vender.
          </span>
        </p>
        <div class="tributos">
          <ng-container *ngTemplateOutlet="grade; context: { $implicit: tributos }" />
          <p class="nota">
            Lucro Presumido para atividade imobiliária, como usado nos cálculos: IRPJ com
            presunção de {{ numero(r().tributos.presumido.irpjPresuncao) }}%, adicional de
            {{ numero(r().tributos.presumido.adicionalAliquota) }}%, CSLL com presunção de
            {{ numero(r().tributos.presumido.csllPresuncao) }}%, PIS de {{ numero(r().tributos.presumido.pis) }}% e
            COFINS de {{ numero(r().tributos.presumido.cofins) }}%. Ganho de capital da pessoa física em
            faixas de 15% a 22,5%.
          </p>
        </div>
      </section>

      <div class="rodape">
        <button
          mat-stroked-button
          type="button"
          [disabled]="ajustados === 0"
          (click)="restaurar()"
        >
          <mat-icon>restart_alt</mat-icon>
          Restaurar os valores originais
        </button>
        <a mat-button routerLink="/projetos">Voltar aos projetos</a>
      </div>
    </div>

    <!-- Vazio é o valor original, em roxo; o número digitado é o seu ajuste.
         Apagar o campo desfaz o ajuste. -->
    <ng-template #grade let-campos>
      <div class="grade-campos">
        @for (c of campos; track c.caminho) {
          <app-campo
            [rotulo]="c.rotulo"
            [tipo]="c.tipo"
            [sufixo]="c.sufixo"
            [dica]="c.dica ?? ''"
            nomeReferencia="Valor original"
            rotuloComparacao="Original"
            [valor]="servico.ajuste(c.caminho)"
            [referencia]="servico.original(c.caminho)"
            (alterado)="servico.ajustar(c.caminho, $event)"
          />
        }
      </div>
    </ng-template>
  `,
  styles: `
    .referencias {
      max-width: 900px;
    }
    h1 {
      font-size: var(--t-titulo);
    }
    .apoio {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      margin-top: var(--espaco-1);
    }
    .tributos {
      display: flex;
      flex-direction: column;
      gap: var(--espaco-3);
    }
    .nota {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.5;
      max-width: 70ch;
    }
    .rodape {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espaco-2);
      align-items: center;
    }
  `,
})
export class ReferenciasPagina {
  protected readonly servico = inject(ReferenciasService);
  private readonly dialogos = inject(Dialogos);

  protected readonly r = this.servico.referencias;
  protected readonly numero = numero;

  protected readonly custo = porPadrao('custoM2Padrao', 'Padrão');
  protected readonly cub = porPadrao('cubM2Padrao', 'CUB');
  protected readonly venda = porPadrao('precoVendaM2Padrao', 'Venda');
  protected readonly compraEVenda = [
    pct('pctItbi', 'ITBI', 'Varia por município.'),
    pct('pctRegistro', 'Escritura e registro'),
    pct('pctCorretagemVenda', 'Corretagem na venda'),
  ];
  protected readonly obra = [
    pct('pctContingencia', 'Contingência'),
    pct('pctMaoObraImplicita', 'Mão de obra no orçamento', 'Quanto do R$/m² corresponde a mão de obra.'),
    pct('pctEncargosFolha', 'Encargos sobre a folha'),
  ];
  protected readonly prazosEMargem = [
    prazo('prazoObraMeses', 'Prazo de obra padrão'),
    prazo('prazoVendaMeses', 'Prazo de venda padrão'),
    pct('margemDesejada', 'Margem desejada padrão'),
  ];
  protected readonly metas = [
    pct('metas.margemVerde', 'Margem para ficar verde'),
    pct('metas.roiVerde', 'Retorno anual para ficar verde'),
    pct('metas.margemAmarela', 'Margem mínima aceitável', 'Abaixo disso o projeto fica vermelho.'),
    {
      ...pct(
        'metas.desvioFisicoFinanceiro',
        'Descolamento que gera alerta',
        'Diferença entre avanço financeiro e físico que dispara o aviso de ritmo.',
      ),
      sufixo: 'pontos',
    },
  ];
  protected readonly tributos = [
    {
      ...pct('tributos.ret.aliquota', 'RET', '4% no geral, 1% em programas habitacionais.'),
      sufixo: '% da receita',
    },
  ];

  protected async restaurar(): Promise<void> {
    const n = this.servico.quantidadeAjustes();
    const confirmado = await this.dialogos.confirmar({
      titulo: 'Restaurar os valores originais?',
      mensagem:
        n === 1
          ? 'O campo que você ajustou neste aparelho volta ao valor original, em todos os seus projetos.'
          : `Os ${n} campos que você ajustou neste aparelho voltam ao valor original, em todos os seus projetos.`,
      confirmar: 'Restaurar',
      destrutiva: true,
    });
    if (confirmado) this.servico.restaurarPadrao();
  }
}
