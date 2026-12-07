import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressBarModule } from '@angular/material/progress-bar';

import { AutenticacaoService } from './nucleo/autenticacao.service';
import { NotificacoesService } from './nucleo/notificacoes.service';
import { SincronizacaoService } from './nucleo/sincronizacao.service';
import { TemaService } from './nucleo/tema.service';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterOutlet,
    RouterLink,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
    MatProgressBarModule,
  ],
  template: `
    <mat-toolbar class="barra nao-imprimir">
      <a class="marca" routerLink="/projetos" aria-label="Início">
        <mat-icon>home_work</mat-icon>
        <span class="marca__nome">Vale Construir?</span>
      </a>

      <span class="espaco"></span>

      @if (autenticado()) {
        <button
          mat-icon-button
          class="sincronizacao"
          [class.sincronizacao--alerta]="sincronizacao.estado() === 'aguardandoSinal'"
          [matTooltip]="sincronizacao.rotulo()"
          [attr.aria-label]="sincronizacao.rotulo()"
          type="button"
        >
          <mat-icon>{{ sincronizacao.icone() }}</mat-icon>
        </button>
      }

      <button
        mat-icon-button
        type="button"
        [matTooltip]="tema.rotulo() + ' — clique para trocar'"
        [attr.aria-label]="tema.rotulo()"
        (click)="tema.alternar()"
      >
        <mat-icon>{{ tema.icone() }}</mat-icon>
      </button>

      @if (autenticado()) {
        <button
          mat-icon-button
          type="button"
          [matMenuTriggerFor]="menu"
          [matTooltip]="'Conta de ' + auth.nome()"
          aria-label="Sua conta"
        >
          <mat-icon>account_circle</mat-icon>
        </button>
        <mat-menu #menu="matMenu">
          <div class="menu__cabecalho">
            <strong>{{ auth.nome() }}</strong>
            <span>{{ auth.usuario()?.email }}</span>
          </div>
          <button mat-menu-item routerLink="/projetos" type="button">
            <mat-icon>folder</mat-icon>
            <span>Meus projetos</span>
          </button>
          <button mat-menu-item routerLink="/referencias" type="button">
            <mat-icon>tune</mat-icon>
            <span>Referências de mercado</span>
          </button>
          <button mat-menu-item type="button" (click)="sair()">
            <mat-icon>logout</mat-icon>
            <span>Sair</span>
          </button>
        </mat-menu>
      }
    </mat-toolbar>

    @if (auth.carregando()) {
      <mat-progress-bar mode="indeterminate" class="nao-imprimir" />
    }

    @if (sincronizacao.estado() === 'aguardandoSinal') {
      <p class="faixa-offline nao-imprimir" role="status">
        <mat-icon>cloud_off</mat-icon>
        Sem internet agora. Você pode continuar lançando: tudo fica salvo no aparelho e sobe
        sozinho quando o sinal voltar.
      </p>
    }

    <main>
      <router-outlet />
    </main>
  `,
  styles: `
    .barra {
      position: sticky;
      top: 0;
      z-index: 10;
      background: var(--superficie);
      color: var(--texto);
      border-bottom: 1px solid var(--borda);
      padding-inline: 0.4rem;
      gap: 0.1rem;
      height: 56px;
    }
    .marca {
      display: inline-flex;
      align-items: center;
      gap: 0.45rem;
      color: var(--texto);
      text-decoration: none;
      padding: 0.35rem 0.5rem;
      min-height: 44px;
      min-width: 44px;
      border-radius: 8px;
      font-weight: 650;
      letter-spacing: -0.01em;
    }
    .marca:hover {
      background: var(--superficie-2);
    }
    .marca mat-icon {
      color: var(--serie-0);
    }
    .marca__nome {
      font-size: var(--t-secao);
    }
    .espaco {
      flex: 1 1 auto;
    }
    /* O padrão do Material é 40px; 44 é o mínimo confortável para o polegar. */
    .barra button[mat-icon-button] {
      --mdc-icon-button-state-layer-size: 44px;
      width: 44px;
      height: 44px;
    }
    .sincronizacao mat-icon {
      color: var(--texto-suave);
    }
    .sincronizacao--alerta mat-icon {
      color: var(--amarelo);
    }
    .menu__cabecalho {
      display: flex;
      flex-direction: column;
      padding: 0.5rem 1rem 0.6rem;
      border-bottom: 1px solid var(--borda);
      margin-bottom: 0.25rem;
      line-height: 1.3;
    }
    .menu__cabecalho strong {
      font-size: var(--t-corpo);
    }
    .menu__cabecalho span {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
    }
    .faixa-offline {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin: 0;
      padding: 0.5rem 1rem;
      background: var(--amarelo-fundo);
      color: var(--amarelo);
      font-size: var(--t-apoio);
      line-height: 1.4;
      border-bottom: 1px solid color-mix(in srgb, var(--amarelo) 30%, transparent);
    }
    .faixa-offline mat-icon {
      font-size: 1.1rem;
      width: 1.1rem;
      height: 1.1rem;
      flex: none;
    }
    @media (max-width: 420px) {
      .marca__nome {
        display: none;
      }
    }
  `,
})
export class App {
  protected readonly auth = inject(AutenticacaoService);
  protected readonly sincronizacao = inject(SincronizacaoService);
  protected readonly tema = inject(TemaService);
  private readonly notificacoes = inject(NotificacoesService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly router = inject(Router);

  protected readonly autenticado = computed(() => this.auth.autenticado());

  constructor() {
    // Aviso que chega com o app aberto não passa pelo service worker, então o
    // navegador não mostra nada — é esta faixa que evita o estouro lançado
    // pelo sócio no celular passar despercebido em quem está no computador.
    effect(() => {
      const aviso = this.notificacoes.ultimoAviso();
      if (!aviso) return;

      const referencia = this.snackBar.open(
        `${aviso.titulo} — ${aviso.corpo}`,
        aviso.projetoId ? 'Ver obra' : 'Fechar',
        { duration: 10000, horizontalPosition: 'center', verticalPosition: 'bottom' },
      );

      referencia.onAction().subscribe(() => {
        if (aviso.projetoId) {
          void this.router.navigate(['/projeto', aviso.projetoId, 'painel']);
        }
      });

      this.notificacoes.descartarAviso();
    });
  }

  protected async sair(): Promise<void> {
    await this.auth.sair();
    await this.router.navigate(['/entrar']);
  }
}
