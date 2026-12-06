import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { dinheiro, type Padrao, type Referencias } from '@construcao/calculo';

import { Campo } from '../../compartilhado/campo/campo';
import { ReferenciasService } from '../../nucleo/referencias.service';

@Component({
  selector: 'app-referencias',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, Campo, MatIconModule, MatButtonModule],
  template: `
    <div class="conteudo secao referencias">
      <header>
        <h1>Referências de mercado</h1>
        <p class="apoio">
          São os números que o app usa quando você deixa um campo em branco. Ajuste para a sua
          região e eles passam a valer em todos os seus projetos.
        </p>
      </header>

      <p class="aviso" [class]="'aviso--' + (servico.origem() === 'local' ? 'atencao' : 'info')">
        <mat-icon>{{ servico.origem() === 'local' ? 'edit' : 'public' }}</mat-icon>
        <span>
          @switch (servico.origem()) {
            @case ('local') {
              Você está usando <strong>referências ajustadas por você</strong>, salvas neste
              aparelho. Elas têm precedência sobre o benchmark publicado.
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

      <section class="cartao">
        <div class="cartao__titulo"><h2>Custo de obra por m²</h2></div>
        <p class="cartao__apoio">
          Material e mão de obra juntos, como no R$/m² de mercado. É daqui que sai o orçamento das
          15 etapas quando você informa só a área.
        </p>
        <div class="grade-campos">
          @for (pa of padroes; track pa) {
            <app-campo
              [rotulo]="'Padrão ' + nome[pa]"
              sufixo="/m²"
              [valor]="r().custoM2Padrao[pa]"
              [referencia]="r().custoM2Padrao[pa]"
              (alterado)="definirCustoM2(pa, $event)"
            />
          }
        </div>
      </section>

      <section class="cartao">
        <div class="cartao__titulo"><h2>CUB de referência</h2></div>
        <p class="cartao__apoio">
          Só serve de régua: o app compara o seu custo por m² com este valor para avisar quando o
          orçamento parece irreal. Publicado mensalmente pelo sindicato da construção do seu
          estado.
        </p>
        <div class="grade-campos">
          @for (pa of padroes; track pa) {
            <app-campo
              [rotulo]="'CUB ' + nome[pa]"
              sufixo="/m²"
              [valor]="r().cubM2Padrao[pa]"
              [referencia]="r().cubM2Padrao[pa]"
              (alterado)="definirCub(pa, $event)"
            />
          }
        </div>
      </section>

      <section class="cartao">
        <div class="cartao__titulo"><h2>Preço de venda por m²</h2></div>
        <p class="cartao__apoio">
          O ponto de partida sugerido em projetos novos. Varia enormemente por bairro — vale
          calibrar com o que você conhece da sua cidade.
        </p>
        <div class="grade-campos">
          @for (pa of padroes; track pa) {
            <app-campo
              [rotulo]="'Venda ' + nome[pa]"
              sufixo="/m²"
              [valor]="r().precoVendaM2Padrao[pa]"
              [referencia]="r().precoVendaM2Padrao[pa]"
              (alterado)="definirVenda(pa, $event)"
            />
          }
        </div>
      </section>

      <section class="cartao">
        <div class="cartao__titulo"><h2>Percentuais e prazos</h2></div>
        <div class="grade-campos">
          <app-campo
            rotulo="ITBI"
            tipo="percentual"
            sufixo="%"
            [valor]="r().pctItbi"
            [referencia]="r().pctItbi"
            dica="Varia por município."
            (alterado)="definirNumero('pctItbi', $event)"
          />
          <app-campo
            rotulo="Escritura e registro"
            tipo="percentual"
            sufixo="%"
            [valor]="r().pctRegistro"
            [referencia]="r().pctRegistro"
            (alterado)="definirNumero('pctRegistro', $event)"
          />
          <app-campo
            rotulo="Corretagem na venda"
            tipo="percentual"
            sufixo="%"
            [valor]="r().pctCorretagemVenda"
            [referencia]="r().pctCorretagemVenda"
            (alterado)="definirNumero('pctCorretagemVenda', $event)"
          />
          <app-campo
            rotulo="Contingência"
            tipo="percentual"
            sufixo="%"
            [valor]="r().pctContingencia"
            [referencia]="r().pctContingencia"
            (alterado)="definirNumero('pctContingencia', $event)"
          />
          <app-campo
            rotulo="Mão de obra no orçamento"
            tipo="percentual"
            sufixo="%"
            [valor]="r().pctMaoObraImplicita"
            [referencia]="r().pctMaoObraImplicita"
            dica="Quanto do R$/m² corresponde a mão de obra."
            (alterado)="definirNumero('pctMaoObraImplicita', $event)"
          />
          <app-campo
            rotulo="Encargos sobre a folha"
            tipo="percentual"
            sufixo="%"
            [valor]="r().pctEncargosFolha"
            [referencia]="r().pctEncargosFolha"
            (alterado)="definirNumero('pctEncargosFolha', $event)"
          />
          <app-campo
            rotulo="Prazo de obra padrão"
            tipo="meses"
            sufixo="meses"
            [valor]="r().prazoObraMeses"
            [referencia]="r().prazoObraMeses"
            (alterado)="definirNumero('prazoObraMeses', $event)"
          />
          <app-campo
            rotulo="Prazo de venda padrão"
            tipo="meses"
            sufixo="meses"
            [valor]="r().prazoVendaMeses"
            [referencia]="r().prazoVendaMeses"
            (alterado)="definirNumero('prazoVendaMeses', $event)"
          />
          <app-campo
            rotulo="Margem desejada padrão"
            tipo="percentual"
            sufixo="%"
            [valor]="r().margemDesejada"
            [referencia]="r().margemDesejada"
            (alterado)="definirNumero('margemDesejada', $event)"
          />
        </div>
      </section>

      <section class="cartao">
        <div class="cartao__titulo"><h2>Metas do semáforo</h2></div>
        <p class="cartao__apoio">
          Os critérios que decidem se um projeto aparece verde, amarelo ou vermelho. São seus:
          ajuste ao seu apetite de risco.
        </p>
        <div class="grade-campos">
          <app-campo
            rotulo="Margem para ficar verde"
            tipo="percentual"
            sufixo="%"
            [valor]="r().metas.margemVerde"
            [referencia]="r().metas.margemVerde"
            (alterado)="definirMeta('margemVerde', $event)"
          />
          <app-campo
            rotulo="Retorno anual para ficar verde"
            tipo="percentual"
            sufixo="%"
            [valor]="r().metas.roiVerde"
            [referencia]="r().metas.roiVerde"
            (alterado)="definirMeta('roiVerde', $event)"
          />
          <app-campo
            rotulo="Margem mínima aceitável"
            tipo="percentual"
            sufixo="%"
            [valor]="r().metas.margemAmarela"
            [referencia]="r().metas.margemAmarela"
            dica="Abaixo disso o projeto fica vermelho."
            (alterado)="definirMeta('margemAmarela', $event)"
          />
          <app-campo
            rotulo="Descolamento que gera alerta"
            tipo="percentual"
            sufixo="pontos"
            [valor]="r().metas.desvioFisicoFinanceiro"
            [referencia]="r().metas.desvioFisicoFinanceiro"
            dica="Diferença entre avanço financeiro e físico que dispara o aviso de ritmo."
            (alterado)="definirMeta('desvioFisicoFinanceiro', $event)"
          />
        </div>
      </section>

      <section class="cartao">
        <div class="cartao__titulo"><h2>Alíquotas tributárias</h2></div>
        <p class="aviso aviso--atencao">
          <mat-icon>gavel</mat-icon>
          <span>
            Estas alíquotas são <strong>referência, não aconselhamento</strong>. Elas desconsideram
            particularidades da sua situação, como outras receitas no ano, isenções de ganho de
            capital, custo de manter empresa e os requisitos do RET. Confirme com seu contador
            antes de escolher como vender.
          </span>
        </p>
        <div class="grade-campos">
          <app-campo
            rotulo="RET"
            tipo="percentual"
            sufixo="% da receita"
            [valor]="r().tributos.ret.aliquota"
            [referencia]="r().tributos.ret.aliquota"
            dica="4% no geral, 1% em programas habitacionais."
            (alterado)="definirRet($event)"
          />
        </div>
        <p class="nota">
          Lucro Presumido para atividade imobiliária, como usado nos cálculos: IRPJ com presunção
          de {{ r().tributos.presumido.irpjPresuncao }}%, adicional de
          {{ r().tributos.presumido.adicionalAliquota }}%, CSLL com presunção de
          {{ r().tributos.presumido.csllPresuncao }}%, PIS de {{ r().tributos.presumido.pis }}% e
          COFINS de {{ r().tributos.presumido.cofins }}%. Ganho de capital da pessoa física em
          faixas de 15% a 22,5%.
        </p>
      </section>

      <div class="rodape">
        <button mat-stroked-button type="button" (click)="servico.restaurarPadrao()">
          <mat-icon>restart_alt</mat-icon>
          Restaurar os valores padrão
        </button>
        <a mat-button routerLink="/projetos">Voltar aos projetos</a>
      </div>
    </div>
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
      margin-top: 0.2rem;
    }
    .cartao {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }
    .cartao__titulo h2 {
      font-size: 1rem;
    }
    .cartao__apoio {
      margin-bottom: 0;
    }
    .nota {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
      line-height: 1.5;
    }
    .rodape {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
    }
  `,
})
export class ReferenciasPagina {
  protected readonly servico = inject(ReferenciasService);

  protected readonly dinheiro = dinheiro;
  protected readonly r = this.servico.referencias;
  protected readonly padroes: Padrao[] = ['popular', 'normal', 'alto'];
  protected readonly nome: Record<Padrao, string> = {
    popular: 'popular',
    normal: 'normal',
    alto: 'alto',
  };

  protected definirCustoM2(padrao: Padrao, valor: number | null): void {
    if (valor === null) return;
    this.servico.salvarLocal({
      custoM2Padrao: { ...this.r().custoM2Padrao, [padrao]: valor },
    });
  }

  protected definirCub(padrao: Padrao, valor: number | null): void {
    if (valor === null) return;
    this.servico.salvarLocal({ cubM2Padrao: { ...this.r().cubM2Padrao, [padrao]: valor } });
  }

  protected definirVenda(padrao: Padrao, valor: number | null): void {
    if (valor === null) return;
    this.servico.salvarLocal({
      precoVendaM2Padrao: { ...this.r().precoVendaM2Padrao, [padrao]: valor },
    });
  }

  protected definirNumero(
    campo:
      | 'pctItbi'
      | 'pctRegistro'
      | 'pctCorretagemVenda'
      | 'pctContingencia'
      | 'pctMaoObraImplicita'
      | 'pctEncargosFolha'
      | 'prazoObraMeses'
      | 'prazoVendaMeses'
      | 'margemDesejada',
    valor: number | null,
  ): void {
    if (valor === null) return;
    this.servico.salvarLocal({ [campo]: valor } as Partial<Referencias>);
  }

  protected definirMeta(campo: keyof Referencias['metas'], valor: number | null): void {
    if (valor === null) return;
    this.servico.salvarLocal({ metas: { ...this.r().metas, [campo]: valor } });
  }

  protected definirRet(valor: number | null): void {
    if (valor === null) return;
    this.servico.salvarLocal({
      tributos: { ...this.r().tributos, ret: { aliquota: valor } },
    });
  }
}
