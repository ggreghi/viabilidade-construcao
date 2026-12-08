import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AutenticacaoService } from '../../nucleo/autenticacao.service';

/**
 * Entrada no app: só Google.
 *
 * O projeto Firebase tem apenas esse provedor ativo, e a tela reflete isso de
 * propósito — oferecer e-mail e senha aqui daria erro no clique. Um caminho
 * único também significa zero senha para gerenciar e zero fluxo de
 * recuperação de conta.
 */
@Component({
  selector: 'app-entrar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule, MatProgressSpinnerModule],
  template: `
    <div class="pagina">
      <section class="painel">
        <h1>Vale construir para vender?</h1>
        <p class="chamada">
          Informe o terreno e o que pretende construir. O app estima o custo pela referência de
          mercado e responde três coisas: <strong>vale a pena</strong>,
          <strong>quanto pode pagar pelo terreno</strong> e
          <strong>por quanto precisa vender</strong>.
        </p>

        <ul class="lista">
          <li><mat-icon>check_circle</mat-icon> Orçamento em 15 etapas gerado pela área e pelo padrão</li>
          <li><mat-icon>check_circle</mat-icon> Todos os custos, inclusive os que ninguém lembra</li>
          <li><mat-icon>check_circle</mat-icon> Funciona no canteiro, sem sinal de internet</li>
        </ul>

        <button
          mat-flat-button
          class="google"
          type="button"
          [disabled]="auth.ocupado()"
          (click)="entrar()"
        >
          @if (auth.ocupado()) {
            <mat-spinner diameter="18" />
          } @else {
            <mat-icon>login</mat-icon>
          }
          Entrar com o Google
        </button>

        @if (auth.erro()) {
          <p class="aviso aviso--erro" role="alert">
            <mat-icon>error_outline</mat-icon>
            {{ auth.erro() }}
          </p>
        }

        <p class="rodape">
          Os valores de referência de custo, CUB e alíquotas são pontos de partida editáveis.
          Confirme com seu contador e com o engenheiro responsável antes de decidir.
        </p>
      </section>
    </div>
  `,
  styles: `
    .pagina {
      min-height: calc(100dvh - 56px);
      display: grid;
      place-items: center;
      padding: 1.25rem 1rem 3rem;
    }
    .painel {
      width: 100%;
      max-width: 440px;
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
      background: var(--superficie);
      border: 1px solid var(--borda);
      border-radius: 16px;
      padding: 1.5rem 1.35rem;
      box-shadow: var(--sombra);
    }
    h1 {
      font-size: var(--t-titulo);
    }
    .chamada {
      font-size: var(--t-corpo);
      color: var(--texto-suave);
    }
    .chamada strong {
      color: var(--texto);
    }
    .lista {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
    .lista li {
      display: flex;
      align-items: flex-start;
      gap: 0.45rem;
      line-height: 1.4;
    }
    .lista mat-icon {
      font-size: 1.05rem;
      width: 1.05rem;
      height: 1.05rem;
      color: var(--verde);
      flex: none;
      margin-top: 0.1rem;
    }
    .google {
      height: 46px;
      font-size: var(--t-corpo);
      margin-top: 0.25rem;
    }
    /* 13 px: 11 fica só para rótulo em caixa-alta. É o aviso de que os
       números são referência; precisa dar para ler. */
    .rodape {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      border-top: 1px solid var(--borda);
      padding-top: var(--espaco-3);
      line-height: 1.5;
    }
  `,
})
export class Entrar {
  protected readonly auth = inject(AutenticacaoService);
  private readonly router = inject(Router);

  protected async entrar(): Promise<void> {
    if (!(await this.auth.entrarComGoogle())) return;
    const destino = new URLSearchParams(location.search).get('destino');
    await this.router.navigateByUrl(destino ?? '/projetos');
  }
}
