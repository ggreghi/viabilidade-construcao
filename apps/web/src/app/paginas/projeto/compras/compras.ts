import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { dinheiro, numero } from '@construcao/calculo';
import { firstValueFrom } from 'rxjs';

import { ValorDigitado } from '../../../compartilhado/campo/valor-digitado';
import { Dialogos, TAMANHO_DIALOGO } from '../../../compartilhado/dialogo/dialogos';
import { Indicador } from '../../../compartilhado/indicador/indicador';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { InsumosService, type Insumo } from '../../../nucleo/subcolecoes.service';
import { DialogoCotacao, type ItemCotado, type NovaCotacao } from './dialogo-cotacao';

@Component({
  selector: 'app-compras',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ValorDigitado,
    Indicador,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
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

        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>Novo item</h2></div>
            <p class="cartao__apoio">
              Vincule o item a uma etapa: o app calcula o <strong>teto de preço</strong> a partir
              do que ainda sobra no orçamento daquela etapa.
            </p>
          </header>

          <form class="formulario" novalidate (submit)="adicionar($event)">
            <mat-form-field class="formulario__nome" floatLabel="always">
              <mat-label>Item</mat-label>
              <input
                matInput
                #campoNome
                name="nome"
                placeholder="Ex.: porcelanato 60x60"
                autocomplete="off"
                [value]="novoNome()"
                (input)="novoNome.set(campoNome.value)"
              />
            </mat-form-field>
            <mat-form-field floatLabel="always">
              <mat-label>Quantidade</mat-label>
              <input
                matInput
                appValor="numero"
                name="quantidade"
                placeholder="0"
                [valor]="novaQuantidade()"
                (valorChange)="novaQuantidade.set($event)"
              />
            </mat-form-field>
            <mat-form-field floatLabel="always">
              <mat-label>Unidade</mat-label>
              <input
                matInput
                #campoUnidade
                name="unidade"
                placeholder="un"
                autocomplete="off"
                [value]="novaUnidade()"
                (input)="novaUnidade.set(campoUnidade.value)"
              />
            </mat-form-field>
            <mat-form-field class="formulario__etapa" floatLabel="always">
              <mat-label>Etapa</mat-label>
              <mat-select [value]="novaEtapa()" (selectionChange)="novaEtapa.set($event.value)">
                <mat-option value="">Sem etapa</mat-option>
                @for (e of r.etapas; track e.id) {
                  <mat-option [value]="e.id">{{ e.nome }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <button
              mat-flat-button
              type="submit"
              class="formulario__botao"
              [disabled]="!podeEditar() || !novoNome().trim()"
            >
              <mat-icon>add</mat-icon>
              Adicionar
            </button>
          </form>
        </section>

        <section class="cartao bloco">
          <div class="cartao__titulo"><h2>Itens e cotações</h2></div>

          @if (linhas().length === 0) {
            <p class="vazio">
              Nenhum item ainda. Cadastre o que você vai comprar e registre as cotações: o
              histórico de preço por fornecedor é o que te dá poder de negociação na próxima obra.
            </p>
          } @else {
            <div class="rolagem">
              <table class="tabela tabela-insumos tabela-cartoes">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th class="num">Qtd.</th>
                    <th class="num">Preço unit.</th>
                    <th class="num">Total</th>
                    <th class="num">Teto por unidade</th>
                    <th>Cotações</th>
                    <th class="centro">Comprado</th>
                    <th><span class="sr-only">Remover</span></th>
                  </tr>
                </thead>
                <tbody>
                  @for (l of linhas(); track l.insumo.id) {
                    <tr [class.acima]="l.acimaDoTeto">
                      <td class="celula-principal">
                        <span class="item__nome">{{ l.insumo.nome }}</span>
                        <span class="item__nota">{{ l.nomeEtapa }}</span>
                      </td>
                      <td class="num" data-rotulo="Qtd.">
                        {{ l.insumo.quantidade ? numero(l.insumo.quantidade) : '—' }}
                        {{ l.insumo.unidade }}
                      </td>
                      <td class="num" data-rotulo="Preço unit.">
                        <label class="campo-compacto">
                          <input
                            appValor="moeda"
                            #preco="appValor"
                            [valor]="l.insumo.precoUnitario"
                            placeholder="0"
                            [disabled]="!podeEditar()"
                            [attr.aria-label]="'Preço por ' + l.insumo.unidade + ' de ' + l.insumo.nome"
                            [attr.aria-invalid]="preco.invalido() || null"
                            (valorChange)="guardarPreco(l.insumo.id, $event)"
                            (blur)="salvarPreco(l.insumo)"
                            (keydown.enter)="salvarPreco(l.insumo)"
                          />
                          <span class="campo-compacto__sufixo" aria-hidden="true"
                            >/{{ l.insumo.unidade }}</span
                          >
                        </label>
                      </td>
                      <td class="num" data-rotulo="Total">{{ dinheiro(l.total) }}</td>
                      <td class="num" data-rotulo="Teto por unidade">
                        @if (l.teto !== null) {
                          <span
                            [class.num-vermelho]="l.acimaDoTeto"
                            [class.num-verde]="!l.acimaDoTeto"
                            [matTooltip]="l.explicacaoTeto"
                          >
                            {{ dinheiro(l.teto) }}
                          </span>
                          <span class="sr-only">{{ l.explicacaoTeto }}</span>
                        } @else {
                          <span
                            class="suave"
                            aria-hidden="true"
                            matTooltip="Vincule a uma etapa e informe a quantidade"
                            >—</span
                          >
                          <span class="sr-only">Vincule a uma etapa e informe a quantidade</span>
                        }
                      </td>
                      <td class="celula-cotacoes" data-rotulo="Cotações">
                        <div class="cotacoes">
                          @for (c of l.insumo.cotacoes; track $index) {
                            <span
                              class="etiqueta"
                              [class.etiqueta--verde]="c.preco === l.melhorCotacao"
                            >
                              {{ c.fornecedor || 'sem nome' }}: {{ dinheiro(c.preco) }}
                              @if (c.preco === l.melhorCotacao) {
                                <span class="sr-only">(a melhor)</span>
                              }
                            </span>
                          }
                          @if (podeEditar() && l.insumo.cotacoes.length < 3) {
                            <button mat-button type="button" (click)="adicionarCotacao(l.insumo)">
                              <mat-icon>add</mat-icon>
                              Cotação
                            </button>
                          }
                        </div>
                      </td>
                      <td class="centro celula-comprado">
                        <mat-checkbox
                          [checked]="l.insumo.comprado"
                          [disabled]="!podeEditar()"
                          [attr.aria-label]="'Marcar ' + l.insumo.nome + ' como comprado'"
                          (change)="alternarComprado(l.insumo)"
                          ><span class="so-celular">Comprado</span></mat-checkbox
                        >
                      </td>
                      <td class="num celula-canto">
                        @if (podeEditar()) {
                          <button
                            mat-icon-button
                            type="button"
                            [attr.aria-label]="'Remover ' + l.insumo.nome"
                            (click)="remover(l.insumo)"
                          >
                            <mat-icon>delete_outline</mat-icon>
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
    .cartao__apoio strong {
      color: var(--texto);
    }

    /* Formulário em uma linha no desktop; no celular, nome e etapa ocupam a
       linha toda e quantidade e unidade dividem a do meio. */
    .formulario {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) minmax(0, 0.8fr) minmax(0, 2fr) auto;
      gap: var(--espaco-3);
      align-items: start;
    }
    .formulario mat-form-field {
      width: 100%;
    }
    /* 44 px de botão no meio dos 48 px do campo. */
    .formulario__botao {
      margin-top: 2px;
    }
    @media (max-width: 860px) {
      .formulario {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .formulario__nome,
      .formulario__etapa,
      .formulario__botao {
        grid-column: 1 / -1;
      }
      .formulario__botao {
        justify-self: start;
        margin-top: 0;
      }
    }

    .item__nome {
      font-weight: 600;
    }
    .item__nota {
      display: block;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
    .cotacoes {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espaco-1);
      align-items: center;
    }
    .centro {
      text-align: center;
    }
    .suave {
      color: var(--texto-suave);
    }
    .vazio {
      max-width: 60ch;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.5;
    }
    tr.acima td {
      background: color-mix(in srgb, var(--vermelho-fundo) 55%, transparent);
    }

    @media (min-width: 681px) {
      .tabela-insumos {
        min-width: 960px;
      }
      .tabela-insumos .celula-principal {
        min-width: 180px;
      }
      .cotacoes {
        min-width: 220px;
      }
    }

    @media (max-width: 680px) {
      table.tabela-cartoes td.celula-cotacoes {
        flex-basis: 100%;
      }
      /* "Comprado" vira o rótulo da própria caixa; a margem negativa alinha a
         caixa com o texto do cartão. */
      table.tabela-cartoes td.celula-comprado {
        align-self: center;
        align-items: flex-start;
      }
      .celula-comprado mat-checkbox {
        margin-left: -11px;
      }
      tr.acima {
        margin: 0 calc(-1 * var(--espaco-3));
        padding-inline: var(--espaco-3);
        border-radius: var(--raio-aviso);
        background: color-mix(in srgb, var(--vermelho-fundo) 55%, transparent);
      }
      tr.acima td {
        background: none;
      }
    }
  `,
})
export class Compras {
  protected readonly insumos = inject(InsumosService);
  private readonly servico = inject(ProjetoAtivoService);
  private readonly dialogo = inject(MatDialog);
  private readonly dialogos = inject(Dialogos);

  protected readonly dinheiro = dinheiro;
  protected readonly numero = numero;
  protected readonly String = String;
  protected readonly resultado = this.servico.resultado;
  protected readonly podeEditar = this.servico.podeEditar;

  protected readonly novoNome = signal('');
  protected readonly novaQuantidade = signal<number | null>(null);
  protected readonly novaUnidade = signal('');
  protected readonly novaEtapa = signal('');

  /** Preço digitado e ainda não gravado: grava ao sair do campo, como antes. */
  private readonly precosDigitados = new Map<string, number | null>();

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

  protected async adicionar(evento: Event): Promise<void> {
    evento.preventDefault();
    const nome = this.novoNome().trim();
    if (!this.podeEditar() || !nome) return;
    await this.insumos.adicionar({
      nome,
      unidade: this.novaUnidade().trim() || 'un',
      quantidade: this.novaQuantidade() ?? 0,
      etapaId: this.novaEtapa() || null,
      fornecedor: '',
      precoUnitario: null,
      cotacoes: [],
      comprado: false,
      criadoEm: new Date().toISOString(),
    });
    // A etapa fica: o próximo item costuma ser da mesma.
    this.novoNome.set('');
    this.novaQuantidade.set(null);
    this.novaUnidade.set('');
  }

  protected guardarPreco(id: string, preco: number | null): void {
    this.precosDigitados.set(id, preco);
  }

  protected async salvarPreco(insumo: Insumo): Promise<void> {
    if (!this.precosDigitados.has(insumo.id)) return;
    const preco = this.precosDigitados.get(insumo.id) ?? null;
    this.precosDigitados.delete(insumo.id);
    if (preco === insumo.precoUnitario) return;
    await this.insumos.atualizar(insumo.id, { precoUnitario: preco });
  }

  protected async alternarComprado(insumo: Insumo): Promise<void> {
    await this.insumos.atualizar(insumo.id, { comprado: !insumo.comprado });
  }

  protected async adicionarCotacao(insumo: Insumo): Promise<void> {
    const ref = this.dialogo.open<DialogoCotacao, ItemCotado, NovaCotacao>(DialogoCotacao, {
      ...TAMANHO_DIALOGO,
      data: { nome: insumo.nome, unidade: insumo.unidade },
      autoFocus: 'first-tabbable',
      restoreFocus: true,
    });
    const nova = await firstValueFrom(ref.afterClosed());
    if (!nova) return;

    const cotacoes = [...insumo.cotacoes, nova];
    const melhor = Math.min(...cotacoes.map((c) => c.preco));
    await this.insumos.atualizar(insumo.id, {
      cotacoes,
      // Adotar a melhor cotação como preço de trabalho poupa um passo manual.
      precoUnitario: insumo.precoUnitario === null ? melhor : insumo.precoUnitario,
    });
  }

  protected async remover(insumo: Insumo): Promise<void> {
    const confirmado = await this.dialogos.confirmar({
      titulo: 'Remover da lista de compras?',
      mensagem: `"${insumo.nome}" sai da lista, junto com as cotações registradas.`,
      confirmar: 'Remover',
      destrutiva: true,
    });
    if (!confirmado) return;
    await this.insumos.remover(insumo.id);
  }
}
