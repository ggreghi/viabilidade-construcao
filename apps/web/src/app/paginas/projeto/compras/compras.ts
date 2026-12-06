import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { dinheiro, lerValorBR } from '@construcao/calculo';

import { Indicador } from '../../../compartilhado/indicador/indicador';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { InsumosService, type Insumo } from '../../../nucleo/subcolecoes.service';

@Component({
  selector: 'app-compras',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    Indicador,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    MatCheckboxModule,
  ],
  template: `
    @let r = resultado();
    @if (r) {
      <div class="conteudo secao">
        <div class="grade-indicadores">
          <app-indicador
            rotulo="Itens cadastrados"
            [valor]="String(insumos.itens().length)"
            explicacao="materiais e serviços cotados"
          />
          <app-indicador
            rotulo="Já comprado"
            [valor]="dinheiro(totais().comprado)"
            explicacao="itens marcados como comprados"
          />
          <app-indicador
            rotulo="A comprar"
            [valor]="dinheiro(totais().aComprar)"
            explicacao="ao preço escolhido"
          />
          <app-indicador
            rotulo="Economia nas cotações"
            [valor]="dinheiro(totais().economia)"
            explicacao="diferença entre a pior e a melhor cotação"
            [tom]="totais().economia > 0 ? 'verde' : 'neutro'"
          />
        </div>

        <section class="cartao">
          <div class="cartao__titulo"><h2>Novo item</h2></div>
          <p class="cartao__apoio">
            Vincule o item a uma etapa: o app calcula o <strong>teto de preço</strong> a partir do
            que ainda sobra no orçamento daquela etapa.
          </p>

          <form class="formulario" (ngSubmit)="adicionar()">
            <input
              class="entrada entrada--texto"
              type="text"
              name="nome"
              placeholder="Porcelanato 60x60"
              aria-label="Nome do item"
              [(ngModel)]="novoNome"
              required
            />
            <input
              class="entrada entrada--curta"
              type="text"
              name="quantidade"
              inputmode="decimal"
              placeholder="Qtd."
              aria-label="Quantidade"
              [(ngModel)]="novaQuantidade"
            />
            <input
              class="entrada entrada--curta"
              type="text"
              name="unidade"
              placeholder="m²"
              aria-label="Unidade"
              [(ngModel)]="novaUnidade"
            />
            <select
              class="entrada entrada--texto"
              name="etapa"
              aria-label="Etapa"
              [(ngModel)]="novaEtapa"
            >
              <option value="">Sem etapa</option>
              @for (e of r.etapas; track e.id) {
                <option [value]="e.id">{{ e.nome }}</option>
              }
            </select>
            <button mat-flat-button type="submit" [disabled]="!podeEditar() || !novoNome.trim()">
              <mat-icon>add</mat-icon>
              Adicionar
            </button>
          </form>
        </section>

        <section class="cartao">
          <div class="cartao__titulo"><h2>Itens e cotações</h2></div>

          @if (linhas().length === 0) {
            <p class="vazio">
              Nenhum item ainda. Cadastre o que você vai comprar e registre as cotações: o
              histórico de preço por fornecedor é o que te dá poder de negociação na próxima obra.
            </p>
          } @else {
            <div class="rolagem">
              <table class="tabela tabela-insumos">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th class="num">Qtd.</th>
                    <th class="num">Preço unit.</th>
                    <th class="num">Total</th>
                    <th class="num">Teto por unidade</th>
                    <th>Cotações</th>
                    <th class="num">Comprado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  @for (l of linhas(); track l.insumo.id) {
                    <tr [class.acima]="l.acimaDoTeto">
                      <td>
                        <div class="item">
                          <strong>{{ l.insumo.nome }}</strong>
                          <span class="item__nota">{{ l.nomeEtapa }}</span>
                        </div>
                      </td>
                      <td class="num suave">
                        {{ l.insumo.quantidade || '—' }} {{ l.insumo.unidade }}
                      </td>
                      <td class="num">
                        <input
                          class="entrada"
                          type="text"
                          inputmode="decimal"
                          [disabled]="!podeEditar()"
                          [value]="l.insumo.precoUnitario ?? ''"
                          placeholder="0"
                          [attr.aria-label]="'Preço unitário de ' + l.insumo.nome"
                          (change)="definirPreco(l.insumo, $event)"
                        />
                      </td>
                      <td class="num">{{ dinheiro(l.total) }}</td>
                      <td class="num">
                        @if (l.teto !== null) {
                          <span
                            [class.num-vermelho]="l.acimaDoTeto"
                            [class.num-verde]="!l.acimaDoTeto"
                            [matTooltip]="l.explicacaoTeto"
                          >
                            {{ dinheiro(l.teto) }}
                          </span>
                        } @else {
                          <span class="suave" matTooltip="Vincule a uma etapa e informe a quantidade">—</span>
                        }
                      </td>
                      <td>
                        <div class="cotacoes">
                          @for (c of l.insumo.cotacoes; track $index) {
                            <span
                              class="etiqueta"
                              [class.etiqueta--verde]="c.preco === l.melhorCotacao"
                            >
                              {{ c.fornecedor || 'sem nome' }}: {{ dinheiro(c.preco) }}
                            </span>
                          }
                          @if (podeEditar() && l.insumo.cotacoes.length < 3) {
                            <button
                              mat-button
                              type="button"
                              class="botao-mini"
                              (click)="adicionarCotacao(l.insumo)"
                            >
                              <mat-icon>add</mat-icon>
                              cotação
                            </button>
                          }
                        </div>
                      </td>
                      <td class="num">
                        <mat-checkbox
                          [checked]="l.insumo.comprado"
                          [disabled]="!podeEditar()"
                          [attr.aria-label]="'Marcar ' + l.insumo.nome + ' como comprado'"
                          (change)="alternarComprado(l.insumo)"
                        />
                      </td>
                      <td class="num">
                        @if (podeEditar()) {
                          <button
                            mat-icon-button
                            type="button"
                            [attr.aria-label]="'Remover ' + l.insumo.nome"
                            (click)="remover(l.insumo)"
                          >
                            <mat-icon>close</mat-icon>
                          </button>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>

            @if (acimaDoTeto() > 0) {
              <p class="aviso aviso--atencao">
                <mat-icon>warning_amber</mat-icon>
                <span>
                  {{ acimaDoTeto() }}
                  {{ acimaDoTeto() === 1 ? 'item está' : 'itens estão' }} acima do teto da etapa.
                  Comprar assim estoura o orçamento daquela etapa — ou negocie, ou remaneje de
                  outra etapa conscientemente.
                </span>
              </p>
            }
          }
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
    .formulario {
      display: flex;
      flex-wrap: wrap;
      gap: 0.4rem;
      align-items: center;
    }
    .tabela-insumos {
      min-width: 900px;
    }
    .item {
      display: flex;
      flex-direction: column;
      min-width: 180px;
    }
    .item__nota {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
    }
    .cotacoes {
      display: flex;
      flex-wrap: wrap;
      gap: 0.25rem;
      align-items: center;
      min-width: 200px;
    }
    .botao-mini {
      --mdc-text-button-container-height: 26px;
      font-size: var(--t-rotulo);
      min-width: 0;
      padding: 0 0.4rem;
    }
    .botao-mini mat-icon {
      font-size: 0.9rem;
      width: 0.9rem;
      height: 0.9rem;
    }
    tr.acima td {
      background: color-mix(in srgb, var(--vermelho-fundo) 50%, transparent);
    }
    .entrada {
      /* Alvo de toque: 24px era impossível de acertar com o polegar no
         canteiro. 36px no desktop, 44px no celular — o mínimo confortável. */
      min-height: 36px;
      padding: 0.35rem 0.45rem;
      border: 1px solid var(--borda);
      border-radius: 7px;
      background: var(--superficie);
      color: var(--texto);
      font: inherit;
      font-size: var(--t-apoio);
      text-align: right;
      font-variant-numeric: tabular-nums;
      min-width: 88px;
      max-width: 120px;
    }
    .entrada--texto {
      text-align: left;
      min-width: 160px;
      max-width: 240px;
    }
    .entrada--curta {
      min-width: 64px;
      max-width: 80px;
    }
    .entrada:focus-visible {
      outline: 2px solid var(--serie-0);
      outline-offset: -1px;
    }
    .suave {
      color: var(--texto-suave);
    }
    .vazio {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.5;
    }

    @media (max-width: 680px) {
      .entrada {
        min-height: 44px;
        font-size: var(--t-corpo);
      }
    }
  `,
})
export class Compras {
  protected readonly insumos = inject(InsumosService);
  private readonly servico = inject(ProjetoAtivoService);

  protected readonly dinheiro = dinheiro;
  protected readonly String = String;
  protected readonly resultado = this.servico.resultado;
  protected readonly podeEditar = this.servico.podeEditar;

  protected novoNome = '';
  protected novaQuantidade = '';
  protected novaUnidade = '';
  protected novaEtapa = '';

  protected readonly linhas = computed(() => {
    const r = this.resultado();
    if (!r) return [];

    // Quanto já foi comprometido por etapa com os insumos cadastrados.
    const porEtapa = new Map<string, number>();
    for (const i of this.insumos.itens()) {
      if (!i.etapaId) continue;
      const total = (i.precoUnitario ?? 0) * (i.quantidade || 0);
      porEtapa.set(i.etapaId, (porEtapa.get(i.etapaId) ?? 0) + total);
    }

    return this.insumos.itens().map((insumo) => {
      const etapa = r.etapas.find((e) => e.id === insumo.etapaId);
      const total = (insumo.precoUnitario ?? 0) * (insumo.quantidade || 0);
      const precos = insumo.cotacoes.map((c) => c.preco).filter((x) => x > 0);

      // Teto: o que ainda sobra na etapa, dividido pela quantidade deste item.
      let teto: number | null = null;
      let explicacaoTeto = '';
      if (etapa && insumo.quantidade > 0) {
        const outros = (porEtapa.get(etapa.id) ?? 0) - total;
        const disponivel = etapa.orcadoSensibilizado - etapa.realizado - Math.max(0, outros);
        teto = Math.max(0, disponivel) / insumo.quantidade;
        explicacaoTeto =
          `Sobram ${dinheiro(Math.max(0, disponivel))} na etapa "${etapa.nome}". ` +
          `Para ${insumo.quantidade} ${insumo.unidade}, o teto é ${dinheiro(teto)} por unidade.`;
      }

      return {
        insumo,
        total,
        teto,
        explicacaoTeto,
        acimaDoTeto: teto !== null && (insumo.precoUnitario ?? 0) > teto && teto > 0,
        melhorCotacao: precos.length ? Math.min(...precos) : null,
        nomeEtapa: etapa?.nome ?? 'sem etapa vinculada',
      };
    });
  });

  protected readonly totais = computed(() => {
    let comprado = 0;
    let aComprar = 0;
    let economia = 0;
    for (const l of this.linhas()) {
      if (l.insumo.comprado) comprado += l.total;
      else aComprar += l.total;
      const precos = l.insumo.cotacoes.map((c) => c.preco).filter((x) => x > 0);
      if (precos.length > 1) {
        economia += (Math.max(...precos) - Math.min(...precos)) * (l.insumo.quantidade || 0);
      }
    }
    return { comprado, aComprar, economia };
  });

  protected readonly acimaDoTeto = computed(
    () => this.linhas().filter((l) => l.acimaDoTeto).length,
  );

  protected async adicionar(): Promise<void> {
    if (!this.podeEditar() || !this.novoNome.trim()) return;
    await this.insumos.adicionar({
      nome: this.novoNome.trim(),
      unidade: this.novaUnidade.trim() || 'un',
      quantidade: lerValorBR(this.novaQuantidade) ?? 0,
      etapaId: this.novaEtapa || null,
      fornecedor: '',
      precoUnitario: null,
      cotacoes: [],
      comprado: false,
      criadoEm: new Date().toISOString(),
    });
    this.novoNome = '';
    this.novaQuantidade = '';
    this.novaUnidade = '';
  }

  protected async definirPreco(insumo: Insumo, evento: Event): Promise<void> {
    const preco = lerValorBR((evento.target as HTMLInputElement).value);
    await this.insumos.atualizar(insumo.id, { precoUnitario: preco });
  }

  protected async alternarComprado(insumo: Insumo): Promise<void> {
    await this.insumos.atualizar(insumo.id, { comprado: !insumo.comprado });
  }

  protected async adicionarCotacao(insumo: Insumo): Promise<void> {
    const fornecedor = prompt('Nome do fornecedor:')?.trim();
    if (!fornecedor) return;
    const preco = lerValorBR(prompt(`Preço por ${insumo.unidade} na ${fornecedor}:`) ?? '');
    if (preco === null) return;

    const cotacoes = [...insumo.cotacoes, { fornecedor, preco }];
    const melhor = Math.min(...cotacoes.map((c) => c.preco));
    await this.insumos.atualizar(insumo.id, {
      cotacoes,
      // Adotar a melhor cotação como preço de trabalho poupa um passo manual.
      precoUnitario: insumo.precoUnitario === null ? melhor : insumo.precoUnitario,
    });
  }

  protected async remover(insumo: Insumo): Promise<void> {
    if (!confirm(`Remover "${insumo.nome}" da lista de compras?`)) return;
    await this.insumos.remover(insumo.id);
  }
}
