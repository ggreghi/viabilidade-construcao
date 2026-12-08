import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  ROTULO_PADRAO,
  ROTULO_STATUS,
  calcular,
  dinheiro,
  meses as fmtMeses,
  metrosQuadrados,
  pct,
  type DocumentoProjeto,
  type Resultado,
} from '@construcao/calculo';

import { ProjetosService } from '../../nucleo/projetos.service';
import { ReferenciasService } from '../../nucleo/referencias.service';
import { AutenticacaoService } from '../../nucleo/autenticacao.service';
import { Dialogos } from '../../compartilhado/dialogo/dialogos';

interface Linha {
  projeto: DocumentoProjeto;
  resultado: Resultado;
  compartilhado: boolean;
}

@Component({
  selector: 'app-projetos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    MatCheckboxModule,
  ],
  template: `
    <div class="conteudo">
      <header class="cabecalho">
        <div>
          <h1>Meus projetos</h1>
          <p class="apoio">
            Cada terreno é um projeto. O semáforo diz se vale construir com os números de hoje.
          </p>
        </div>
        <button mat-flat-button routerLink="/novo" type="button">
          <mat-icon>add</mat-icon>
          Novo projeto
        </button>
      </header>

      @if (linhas().length === 0) {
        <section class="vazio cartao">
          <mat-icon class="vazio__icone">foundation</mat-icon>
          <h2>Comece pelo primeiro terreno</h2>
          <p>
            Você não precisa saber os preços. Informe só a área que pretende construir e o padrão
            de acabamento: o app monta o orçamento pela referência de mercado e já mostra se a
            conta fecha. Depois você refina com os seus orçamentos.
          </p>
          <button mat-flat-button routerLink="/novo" type="button">
            <mat-icon>auto_awesome</mat-icon>
            Montar meu primeiro projeto
          </button>
        </section>
      } @else {
        @if (selecionados().length >= 2) {
          <section class="cartao comparacao">
            <div class="cartao__titulo">
              <h2>Comparando {{ selecionados().length }} projetos</h2>
              <button mat-button type="button" (click)="limparSelecao()">Limpar</button>
            </div>
            <div class="rolagem">
              <table class="tabela">
                <thead>
                  <tr>
                    <th>Indicador</th>
                    @for (l of selecionados(); track l.projeto.id) {
                      <th class="num">{{ l.projeto.apelido }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (ind of comparacao(); track ind.rotulo) {
                    <tr>
                      <td>{{ ind.rotulo }}</td>
                      @for (v of ind.valores; track $index) {
                        <td class="num" [class]="v.classe">{{ v.texto }}</td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </section>
        }

        @if (linhas().length >= 2 && selecionados().length < 2) {
          <p class="dica-comparar nao-imprimir">
            <mat-icon aria-hidden="true">compare_arrows</mat-icon>
            Marque dois ou três projetos para comparar os números lado a lado.
          </p>
        }

        <ul class="lista" role="list">
          @for (l of linhas(); track l.projeto.id) {
            <li class="projeto cartao" [attr.data-semaforo]="l.resultado.semaforo">
              <div class="projeto__selecao nao-imprimir">
                <mat-checkbox
                  [checked]="estaSelecionado(l.projeto.id)"
                  [disabled]="!estaSelecionado(l.projeto.id) && selecionados().length >= 3"
                  (change)="alternarSelecao(l.projeto.id)"
                  [attr.aria-label]="'Comparar ' + l.projeto.apelido"
                />
              </div>

              <a class="projeto__principal" [routerLink]="['/projeto', l.projeto.id]">
                <div class="projeto__topo">
                  <h2>{{ l.projeto.apelido }}</h2>
                  <span class="etiqueta" [class]="'etiqueta--' + l.resultado.semaforo">
                    {{ rotuloSemaforo(l.resultado.semaforo) }}
                  </span>
                </div>

                <p class="projeto__local">
                  {{ localDe(l.projeto) }}
                  @if (l.compartilhado) {
                    <span class="etiqueta">compartilhado com você</span>
                  }
                </p>

                <p class="projeto__veredito">{{ l.resultado.veredito }}</p>

                <dl class="projeto__numeros">
                  <div>
                    <dt>Custo total</dt>
                    <dd>{{ dinheiro(l.resultado.custoTotal) }}</dd>
                  </div>
                  <div>
                    <dt>Venda prevista</dt>
                    <dd>{{ dinheiro(l.resultado.precoVenda) }}</dd>
                  </div>
                  <div>
                    <dt>Margem</dt>
                    <dd [class]="classeMargem(l.resultado)">{{ pct(l.resultado.margemLiquida) }}</dd>
                  </div>
                  <div>
                    <dt>Situação</dt>
                    <dd>{{ rotuloStatus[l.projeto.status] }}</dd>
                  </div>
                </dl>
              </a>

              <div class="projeto__acoes nao-imprimir">
                <button
                  mat-icon-button
                  type="button"
                  [matMenuTriggerFor]="acoes"
                  [attr.aria-label]="'Ações de ' + l.projeto.apelido"
                >
                  <mat-icon>more_vert</mat-icon>
                </button>
                <mat-menu #acoes="matMenu">
                  <button mat-menu-item type="button" [routerLink]="['/projeto', l.projeto.id]">
                    <mat-icon>open_in_new</mat-icon>
                    <span>Abrir</span>
                  </button>
                  <button mat-menu-item type="button" (click)="duplicar(l.projeto)">
                    <mat-icon>content_copy</mat-icon>
                    <span>Duplicar para outro terreno</span>
                  </button>
                  @if (l.projeto.membros[uid() ?? ''] === 'dono') {
                    <button mat-menu-item type="button" (click)="excluir(l.projeto)">
                      <mat-icon>delete_outline</mat-icon>
                      <span>Excluir</span>
                    </button>
                  }
                </mat-menu>
              </div>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styles: `
    .cabecalho {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: var(--espaco-3);
      margin-bottom: var(--espaco-6);
    }
    h1 {
      font-size: var(--t-titulo);
    }
    .apoio {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      margin-top: var(--espaco-1);
    }
    .dica-comparar {
      display: flex;
      align-items: center;
      gap: var(--espaco-2);
      margin: 0 0 var(--espaco-3);
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
    .dica-comparar mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
      flex: none;
    }
    .vazio {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.7rem;
      max-width: 560px;
      padding: 1.6rem 1.4rem;
    }
    .vazio__icone {
      font-size: 2rem;
      width: 2rem;
      height: 2rem;
      color: var(--serie-0);
    }
    .vazio h2 {
      font-size: var(--t-secao);
    }
    .vazio p {
      font-size: var(--t-corpo);
      color: var(--texto-suave);
    }
    .lista {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: var(--espaco-3);
    }
    .projeto {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: start;
      gap: var(--espaco-2);
      padding: var(--espaco-4);
      border-left: 4px solid var(--borda);
      transition: border-color 120ms ease, box-shadow 120ms ease;
    }
    /* O cartão inteiro abre o projeto: ele reage ao passar o mouse e ao
       foco do teclado, não só o título. */
    .projeto:has(.projeto__principal:hover) {
      border-top-color: var(--borda-forte);
      border-right-color: var(--borda-forte);
      border-bottom-color: var(--borda-forte);
      box-shadow: 0 1px 4px color-mix(in srgb, var(--texto) 8%, transparent);
    }
    .projeto__principal:focus-visible {
      outline: 2px solid var(--mat-sys-primary);
      outline-offset: 4px;
      border-radius: 4px;
    }
    .projeto[data-semaforo='verde'] {
      border-left-color: var(--verde);
    }
    .projeto[data-semaforo='amarelo'] {
      border-left-color: var(--amarelo);
    }
    .projeto[data-semaforo='vermelho'] {
      border-left-color: var(--vermelho);
    }
    .projeto__selecao {
      padding-top: 0.15rem;
    }
    .projeto__principal {
      display: flex;
      flex-direction: column;
      gap: var(--espaco-2);
      text-decoration: none;
      color: inherit;
      min-width: 0;
    }
    .projeto__topo {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espaco-2);
    }
    .projeto__topo h2 {
      font-size: var(--t-secao);
    }
    .projeto__local {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.4rem;
    }
    .projeto__veredito {
      font-size: var(--t-apoio);
      color: var(--texto);
      line-height: 1.45;
    }
    .projeto__numeros {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(118px, 1fr));
      gap: var(--espaco-2) var(--espaco-4);
      margin: var(--espaco-1) 0 0;
    }
    .projeto__numeros dt {
      font-size: var(--t-rotulo);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--texto-suave);
      font-weight: 650;
    }
    .projeto__numeros dd {
      margin: 0;
      font-size: var(--t-corpo);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
    .comparacao {
      margin-bottom: var(--espaco-4);
    }
    @media (max-width: 560px) {
      .projeto {
        grid-template-columns: auto 1fr auto;
      }
      .projeto__numeros {
        grid-template-columns: repeat(2, 1fr);
      }
    }
  `,
})
export class Projetos {
  private readonly servico = inject(ProjetosService);
  private readonly refs = inject(ReferenciasService);
  private readonly auth = inject(AutenticacaoService);
  private readonly router = inject(Router);
  private readonly dialogos = inject(Dialogos);

  protected readonly dinheiro = dinheiro;
  protected readonly pct = pct;
  protected readonly rotuloStatus = ROTULO_STATUS;
  protected readonly uid = this.auth.uid;

  private readonly selecao = signal<string[]>([]);

  /**
   * Os indicadores são recalculados aqui, no cliente, em vez de lidos do
   * `consolidado` gravado pelas Functions. Assim a lista mostra o número certo
   * mesmo offline, e mesmo antes de a Function rodar na primeira gravação.
   */
  protected readonly linhas = computed<Linha[]>(() => {
    const refs = this.refs.referencias();
    const uid = this.auth.uid();
    return this.servico.projetos().map((projeto) => ({
      projeto,
      resultado: calcular(projeto, refs),
      compartilhado: !!uid && projeto.criadoPor !== uid,
    }));
  });

  protected readonly selecionados = computed(() =>
    this.linhas().filter((l) => this.selecao().includes(l.projeto.id)),
  );

  protected readonly comparacao = computed(() => {
    const linhas = this.selecionados();
    const def: Array<{ rotulo: string; ler: (l: Linha) => string; destaque?: boolean }> = [
      { rotulo: 'Área construída', ler: (l) => metrosQuadrados(l.resultado.area) },
      { rotulo: 'Padrão', ler: (l) => ROTULO_PADRAO[l.projeto.padrao] },
      { rotulo: 'Custo total', ler: (l) => dinheiro(l.resultado.custoTotal) },
      { rotulo: 'Custo por m²', ler: (l) => dinheiro(l.resultado.custoPorM2) },
      { rotulo: 'Venda prevista', ler: (l) => dinheiro(l.resultado.precoVenda) },
      { rotulo: 'Lucro líquido', ler: (l) => dinheiro(l.resultado.lucroLiquido) },
      { rotulo: 'Margem líquida', ler: (l) => pct(l.resultado.margemLiquida), destaque: true },
      { rotulo: 'Retorno anualizado', ler: (l) => pct(l.resultado.roiAnualizado), destaque: true },
      { rotulo: 'Caixa máximo necessário', ler: (l) => dinheiro(l.resultado.picoDeCaixa) },
      { rotulo: 'Prazo até vender', ler: (l) => fmtMeses(l.resultado.prazoTotalMeses) },
      { rotulo: 'Teto para o terreno', ler: (l) => dinheiro(l.resultado.tetoDoTerreno) },
    ];

    return def.map((d) => ({
      rotulo: d.rotulo,
      valores: linhas.map((l) => ({
        texto: d.ler(l),
        classe: d.destaque ? this.classeMargem(l.resultado) : '',
      })),
    }));
  });

  protected estaSelecionado(id: string): boolean {
    return this.selecao().includes(id);
  }

  protected alternarSelecao(id: string): void {
    this.selecao.update((atual) =>
      atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id].slice(0, 3),
    );
  }

  protected limparSelecao(): void {
    this.selecao.set([]);
  }

  protected localDe(p: DocumentoProjeto): string {
    const partes = [p.bairro, p.cidade].filter(Boolean);
    const local = partes.join(', ');
    // Espaço que não quebra: no celular, "120" e "m²" iam para linhas diferentes.
    const area = p.areaConstruida
      ? metrosQuadrados(p.areaConstruida).replace(' ', '\u00a0')
      : 'área a definir';
    return local ? `${local} · ${area}` : area;
  }

  protected rotuloSemaforo(s: Resultado['semaforo']): string {
    return s === 'verde' ? 'vale construir' : s === 'amarelo' ? 'pouca folga' : 'não fecha';
  }

  protected classeMargem(r: Resultado): string {
    return r.semaforo === 'vermelho'
      ? 'num-vermelho'
      : r.semaforo === 'verde'
        ? 'num-verde'
        : '';
  }

  protected async duplicar(projeto: DocumentoProjeto): Promise<void> {
    const id = await this.servico.duplicar(projeto);
    await this.router.navigate(['/projeto', id]);
  }

  protected async excluir(projeto: DocumentoProjeto): Promise<void> {
    const confirmado = await this.dialogos.confirmar({
      titulo: `Excluir "${projeto.apelido}"?`,
      mensagem: 'Os lançamentos e o diário de obra vão junto, e isso não dá para desfazer.',
      confirmar: 'Excluir projeto',
      destrutiva: true,
    });
    if (!confirmado) return;
    this.selecao.update((s) => s.filter((x) => x !== projeto.id));
    await this.servico.excluir(projeto.id);
  }
}
