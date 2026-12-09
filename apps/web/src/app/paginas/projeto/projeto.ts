import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ROTULO_STATUS, metrosQuadrados, pct } from '@construcao/calculo';

import { ProjetoAtivoService } from '../../nucleo/projeto-ativo.service';

interface Aba {
  rota: string;
  rotulo: string;
  icone: string;
}

const ABAS: Aba[] = [
  { rota: 'painel', rotulo: 'Vale a pena?', icone: 'insights' },
  { rota: 'terreno', rotulo: 'Terreno', icone: 'landscape' },
  { rota: 'obra', rotulo: 'Obra', icone: 'construction' },
  { rota: 'custos', rotulo: 'Outros custos', icone: 'receipt_long' },
  { rota: 'venda', rotulo: 'Venda e impostos', icone: 'sell' },
  { rota: 'cenarios', rotulo: 'Cenários', icone: 'alt_route' },
  { rota: 'caixa', rotulo: 'Caixa', icone: 'account_balance_wallet' },
  { rota: 'compras', rotulo: 'Compras', icone: 'shopping_cart' },
  { rota: 'diario', rotulo: 'Diário', icone: 'edit_note' },
  { rota: 'guia', rotulo: 'Guia', icone: 'menu_book' },
  { rota: 'ajustes', rotulo: 'Ajustes', icone: 'settings' },
];

@Component({
  selector: 'app-projeto',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatIconModule,
    MatButtonModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
  ],
  template: `
    @if (servico.naoEncontrado()) {
      <div class="conteudo">
        <section class="cartao aviso-pagina">
          <mat-icon>search_off</mat-icon>
          <h1>Projeto não encontrado</h1>
          <p>
            Ou ele foi excluído, ou o link é de um projeto que não está compartilhado com a sua
            conta.
          </p>
          <button mat-flat-button routerLink="/projetos" type="button">Ver meus projetos</button>
        </section>
      </div>
    } @else if (!projeto()) {
      <div class="carregando">
        <mat-spinner diameter="28" />
        <span>Abrindo o projeto...</span>
      </div>
    } @else {
      <header class="cabecalho nao-imprimir">
        <div class="conteudo cabecalho__interno">
          <div class="cabecalho__titulo">
            <a routerLink="/projetos" class="voltar" aria-label="Voltar para meus projetos">
              <mat-icon>arrow_back</mat-icon>
            </a>
            <div>
              <h1>{{ projeto()!.apelido }}</h1>
              <p class="cabecalho__apoio">
                {{ resumo() }}
                <span class="etiqueta">{{ rotuloStatus[projeto()!.status] }}</span>
                @if (servico.somenteLeitura()) {
                  <span class="etiqueta" matTooltip="Você tem acesso de leitura neste projeto">
                    somente leitura
                  </span>
                }
              </p>
            </div>
          </div>

          @if (resultado()) {
            <div class="cabecalho__semaforo" [attr.data-semaforo]="resultado()!.semaforo">
              <span class="cabecalho__semaforo-rotulo">{{ rotuloSemaforo() }}</span>
              <strong>{{ pct(resultado()!.margemLiquida) }}</strong>
              <span class="cabecalho__semaforo-nota">margem líquida</span>
            </div>
          }
        </div>

        <nav class="abas" aria-label="Seções do projeto">
          <div class="abas__interno">
            @for (aba of abas; track aba.rota) {
              <a
                class="aba"
                [routerLink]="[aba.rota]"
                routerLinkActive="aba--ativa"
                #link="routerLinkActive"
                [attr.aria-current]="link.isActive ? 'page' : null"
              >
                <mat-icon>{{ aba.icone }}</mat-icon>
                <span>{{ aba.rotulo }}</span>
              </a>
            }
          </div>
        </nav>
      </header>

      @if (servico.erroSalvamento()) {
        <div class="conteudo">
          <p class="aviso aviso--atencao" role="status">
            <mat-icon>cloud_off</mat-icon>
            {{ servico.erroSalvamento() }}
          </p>
        </div>
      }

      <router-outlet />
    }
  `,
  styles: `
    .carregando {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.6rem;
      padding: 4rem 1rem;
      color: var(--texto-suave);
      font-size: var(--t-apoio);
    }
    .aviso-pagina {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 0.6rem;
      max-width: 520px;
      margin-top: 1.5rem;
    }
    .aviso-pagina mat-icon {
      font-size: 1.8rem;
      width: 1.8rem;
      height: 1.8rem;
      color: var(--texto-suave);
    }
    .aviso-pagina h1 {
      font-size: 1.1rem;
    }
    .aviso-pagina p {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
    .cabecalho {
      background: var(--superficie);
      border-bottom: 1px solid var(--borda);
      position: sticky;
      top: 56px;
      z-index: 8;
    }
    .cabecalho__interno {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding-block: 0.7rem 0.55rem;
      padding-bottom: 0.55rem;
    }
    .cabecalho__titulo {
      display: flex;
      align-items: flex-start;
      gap: 0.4rem;
      min-width: 0;
    }
    .voltar {
      color: var(--texto-suave);
      display: inline-grid;
      place-items: center;
      /* 44px é o mínimo confortável para o polegar; o ícone continua pequeno. */
      width: 44px;
      height: 44px;
      margin-left: -0.6rem;
      border-radius: 50%;
      flex: none;
    }
    .voltar:hover {
      background: var(--superficie-2);
      color: var(--texto);
    }
    .cabecalho h1 {
      font-size: var(--t-titulo);
      overflow-wrap: anywhere;
    }
    .cabecalho__apoio {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.4rem;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      margin-top: 0.2rem;
    }
    .cabecalho__semaforo {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      padding: 0.35rem 0.7rem;
      border-radius: 10px;
      border: 1px solid var(--borda);
      background: var(--superficie-2);
      flex: none;
      line-height: 1.15;
    }
    .cabecalho__semaforo strong {
      font-size: var(--t-titulo);
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
    }
    .cabecalho__semaforo-rotulo {
      font-size: var(--t-rotulo);
      text-transform: uppercase;
      letter-spacing: 0.05em;
      font-weight: 700;
    }
    .cabecalho__semaforo-nota {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
    }
    .cabecalho__semaforo[data-semaforo='verde'] {
      background: var(--verde-fundo);
      border-color: color-mix(in srgb, var(--verde) 30%, transparent);
      color: var(--verde);
    }
    .cabecalho__semaforo[data-semaforo='amarelo'] {
      background: var(--amarelo-fundo);
      border-color: color-mix(in srgb, var(--amarelo) 30%, transparent);
      color: var(--amarelo);
    }
    .cabecalho__semaforo[data-semaforo='vermelho'] {
      background: var(--vermelho-fundo);
      border-color: color-mix(in srgb, var(--vermelho) 30%, transparent);
      color: var(--vermelho);
    }
    .abas {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
    }
    .abas::-webkit-scrollbar {
      display: none;
    }
    .abas__interno {
      display: flex;
      gap: 0.1rem;
      width: max-content;
      min-width: 100%;
      max-width: var(--largura-maxima);
      margin: 0 auto;
      padding: 0 1rem;
    }
    .aba {
      display: inline-flex;
      align-items: center;
      gap: 0.35rem;
      padding: 0.5rem 0.7rem;
      font-size: var(--t-apoio);
      font-weight: 550;
      color: var(--texto-suave);
      text-decoration: none;
      white-space: nowrap;
      border-bottom: 2.5px solid transparent;
      /* 44 px em qualquer tela: aba também é alvo de toque. */
      min-height: 44px;
    }
    .aba mat-icon {
      font-size: 1.05rem;
      width: 1.05rem;
      height: 1.05rem;
    }
    .aba:hover {
      color: var(--texto);
      background: var(--superficie-2);
    }
    .aba--ativa {
      color: var(--serie-0);
      border-bottom-color: var(--serie-0);
    }
    @media (max-width: 680px) {
      .cabecalho {
        position: static;
      }
      /* No celular o selo da margem desce para baixo do nome, numa linha só:
         ao lado, ele espremia o título em três linhas e o cabeçalho passava
         de 260 px antes da primeira aba. */
      .cabecalho__interno {
        flex-direction: column;
        align-items: stretch;
        gap: var(--espaco-2);
      }
      .cabecalho__semaforo {
        flex-direction: row;
        align-items: baseline;
        align-self: flex-start;
        gap: var(--espaco-2);
        /* alinhado ao texto do título, depois da seta de voltar */
        margin-left: calc(44px - 0.6rem + 0.4rem);
        padding: var(--espaco-1) var(--espaco-3);
      }
      .cabecalho__semaforo strong {
        font-size: var(--t-secao);
      }
      /* O rótulo continua: onze ícones mudos não são navegação, e rolar uma
         faixa com nome escrito é melhor do que adivinhar pelo desenho. */
      .aba {
        padding: 0.7rem 0.75rem;
        min-height: 44px;
      }
      .aba mat-icon {
        font-size: 1.1rem;
        width: 1.1rem;
        height: 1.1rem;
      }
    }
  `,
})
export class Projeto {
  /** Vem do parâmetro `:id` da rota, via `withComponentInputBinding`. */
  readonly id = input.required<string>();

  protected readonly servico = inject(ProjetoAtivoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly abas = ABAS;
  protected readonly rotuloStatus = ROTULO_STATUS;
  protected readonly pct = pct;

  protected readonly projeto = this.servico.projeto;
  protected readonly resultado = this.servico.resultado;

  protected readonly resumo = computed(() => {
    const p = this.projeto();
    if (!p) return '';
    const partes = [
      [p.bairro, p.cidade].filter(Boolean).join(', '),
      p.areaConstruida ? metrosQuadrados(p.areaConstruida) : null,
    ].filter(Boolean);
    return partes.join(' · ');
  });

  protected readonly rotuloSemaforo = computed(() => {
    switch (this.resultado()?.semaforo) {
      case 'verde':
        return 'vale construir';
      case 'amarelo':
        return 'pouca folga';
      case 'vermelho':
        return 'não fecha';
      default:
        return '';
    }
  });

  constructor() {
    effect(() => this.servico.abrir(this.id()));
    this.destroyRef.onDestroy(() => this.servico.fechar());
  }
}
