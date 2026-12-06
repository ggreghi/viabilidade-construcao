import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Functions, httpsCallable } from '@angular/fire/functions';
import {
  ROTULO_PADRAO,
  ROTULO_PAPEL,
  ROTULO_STATUS,
  type Padrao,
  type Papel,
  type StatusProjeto,
} from '@construcao/calculo';

import { Campo } from '../../../compartilhado/campo/campo';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { ProjetosService } from '../../../nucleo/projetos.service';
import { AutenticacaoService } from '../../../nucleo/autenticacao.service';
import { NotificacoesService } from '../../../nucleo/notificacoes.service';

@Component({
  selector: 'app-ajustes',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    Campo,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    @let p = projeto();
    @if (p) {
      <div class="conteudo secao ajustes">
        <section class="cartao">
          <div class="cartao__titulo"><h2>Identificação</h2></div>
          <div class="grade-campos">
            <mat-form-field>
              <mat-label>Apelido do projeto</mat-label>
              <input
                matInput
                [disabled]="!podeEditar()"
                [value]="p.apelido"
                (input)="definirTexto('apelido', $event)"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Endereço</mat-label>
              <input
                matInput
                [disabled]="!podeEditar()"
                [value]="p.endereco"
                (input)="definirTexto('endereco', $event)"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Bairro</mat-label>
              <input
                matInput
                [disabled]="!podeEditar()"
                [value]="p.bairro"
                (input)="definirTexto('bairro', $event)"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Cidade</mat-label>
              <input
                matInput
                [disabled]="!podeEditar()"
                [value]="p.cidade"
                (input)="definirTexto('cidade', $event)"
              />
            </mat-form-field>
            <mat-form-field>
              <mat-label>Situação</mat-label>
              <mat-select
                [disabled]="!podeEditar()"
                [value]="p.status"
                (selectionChange)="definirStatus($event.value)"
              >
                @for (s of statusDisponiveis; track s) {
                  <mat-option [value]="s">{{ rotuloStatus[s] }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Padrão de acabamento</mat-label>
              <mat-select
                [disabled]="!podeEditar()"
                [value]="p.padrao"
                (selectionChange)="definirPadrao($event.value)"
              >
                @for (pa of padroes; track pa) {
                  <mat-option [value]="pa">{{ rotuloPadrao[pa] }}</mat-option>
                }
              </mat-select>
              <mat-hint>Muda a referência de custo e de preço de venda por m².</mat-hint>
            </mat-form-field>
          </div>

          <div class="grade-campos">
            <app-campo
              rotulo="Unidades"
              tipo="numero"
              [valor]="p.unidades"
              [referencia]="1"
              dica="Quantas casas neste terreno."
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.unidades = $event ?? 1))"
            />
            <app-campo
              rotulo="Pavimentos"
              tipo="numero"
              [valor]="p.pavimentos"
              [referencia]="1"
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.pavimentos = $event ?? 1))"
            />
            <app-campo
              rotulo="Quartos"
              tipo="numero"
              [valor]="p.quartos"
              [referencia]="3"
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.quartos = $event))"
            />
            <app-campo
              rotulo="Banheiros"
              tipo="numero"
              [valor]="p.banheiros"
              [referencia]="2"
              [desabilitado]="!podeEditar()"
              (alterado)="alterar((x) => (x.banheiros = $event))"
            />
          </div>
        </section>

        <!-- ------------------------------------------------- pessoas -->
        <section class="cartao">
          <div class="cartao__titulo"><h2>Quem tem acesso</h2></div>
          <p class="cartao__apoio">
            Mostre a obra ao sócio, ao engenheiro ou ao contador sem entregar o controle.
            <strong>Editor</strong> lança custos e mede avanço; <strong>leitor</strong> só vê.
          </p>

          <ul class="membros" role="list">
            @for (m of membros(); track m.uid) {
              <li>
                <mat-icon>{{ m.papel === 'dono' ? 'star' : m.papel === 'editor' ? 'edit' : 'visibility' }}</mat-icon>
                <span class="membros__id">{{ m.uid === uid() ? 'Você' : m.uid }}</span>
                <span class="etiqueta">{{ rotuloPapel[m.papel] }}</span>
                @if (ehDono() && m.papel !== 'dono') {
                  <button
                    mat-icon-button
                    type="button"
                    aria-label="Remover acesso"
                    (click)="remover(m.uid)"
                  >
                    <mat-icon>close</mat-icon>
                  </button>
                }
              </li>
            }
          </ul>

          @if (ehDono()) {
            <form class="convite" (ngSubmit)="convidar()">
              <mat-form-field>
                <mat-label>E-mail de quem você quer convidar</mat-label>
                <input matInput type="email" name="email" [(ngModel)]="emailConvite" />
                <mat-hint>A pessoa precisa já ter entrado no app pelo menos uma vez.</mat-hint>
              </mat-form-field>
              <mat-form-field>
                <mat-label>Papel</mat-label>
                <mat-select name="papel" [(ngModel)]="papelConvite">
                  <mat-option value="editor">Editor</mat-option>
                  <mat-option value="leitor">Leitor</mat-option>
                </mat-select>
              </mat-form-field>
              <button mat-flat-button type="submit" [disabled]="convidando() || !emailConvite">
                <mat-icon>person_add</mat-icon>
                Convidar
              </button>
            </form>

            @if (mensagem()) {
              <p class="aviso" [class]="'aviso--' + (erro() ? 'erro' : 'info')" role="status">
                <mat-icon>{{ erro() ? 'error_outline' : 'check_circle' }}</mat-icon>
                {{ mensagem() }}
              </p>
            }
          }
        </section>

        <!-- ------------------------------------------------- avisos -->
        <section class="cartao">
          <div class="cartao__titulo">
            <h2>Avisos no aparelho</h2>
            @if (notificacoes.estado() === 'ativo') {
              <span class="etiqueta etiqueta--verde">ativos</span>
            }
          </div>
          <p class="cartao__apoio">{{ notificacoes.explicacao() }}</p>

          @if (notificacoes.podeAtivar()) {
            <button
              mat-flat-button
              type="button"
              class="alinhado"
              [disabled]="notificacoes.ocupado()"
              (click)="notificacoes.ativar()"
            >
              <mat-icon>notifications_active</mat-icon>
              Ativar avisos neste aparelho
            </button>
          }

          @if (notificacoes.erro()) {
            <p class="aviso aviso--atencao" role="alert">
              <mat-icon>warning_amber</mat-icon>
              {{ notificacoes.erro() }}
            </p>
          }
        </section>

        <!-- ------------------------------------------------- zona de risco -->
        @if (ehDono()) {
          <section class="cartao perigo">
            <div class="cartao__titulo"><h2>Excluir projeto</h2></div>
            <p class="cartao__apoio">
              Apaga o projeto, os insumos e o diário de obra. Não dá para desfazer. Se você só
              quer tirar da lista principal, mude a situação para "Descartado".
            </p>
            <button mat-stroked-button class="botao-perigo" type="button" (click)="excluir()">
              <mat-icon>delete_outline</mat-icon>
              Excluir "{{ p.apelido }}"
            </button>
          </section>
        }
      </div>
    }
  `,
  styles: `
    .ajustes {
      max-width: 880px;
    }
    .cartao {
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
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
    .membros {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
    }
    .membros li {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      padding: 0.45rem 0;
      border-top: 1px solid var(--borda);
      font-size: var(--t-apoio);
    }
    .membros li:first-child {
      border-top: 0;
    }
    .membros mat-icon {
      font-size: 1.05rem;
      width: 1.05rem;
      height: 1.05rem;
      color: var(--texto-suave);
    }
    .membros__id {
      flex: 1;
      overflow-wrap: anywhere;
      font-family: ui-monospace, 'Cascadia Code', monospace;
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
    }
    .convite {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) auto;
      gap: 0.6rem;
      align-items: start;
    }
    .alinhado {
      align-self: flex-start;
    }
    .perigo {
      border-color: color-mix(in srgb, var(--vermelho) 30%, var(--borda));
      align-items: flex-start;
    }
    .botao-perigo {
      color: var(--vermelho);
      border-color: color-mix(in srgb, var(--vermelho) 45%, transparent);
    }
    @media (max-width: 620px) {
      .convite {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Ajustes {
  private readonly servico = inject(ProjetoAtivoService);
  private readonly projetos = inject(ProjetosService);
  private readonly auth = inject(AutenticacaoService);
  private readonly functions = inject(Functions);
  private readonly router = inject(Router);
  protected readonly notificacoes = inject(NotificacoesService);

  protected readonly rotuloStatus = ROTULO_STATUS;
  protected readonly rotuloPadrao = ROTULO_PADRAO;
  protected readonly rotuloPapel = ROTULO_PAPEL;
  protected readonly statusDisponiveis = Object.keys(ROTULO_STATUS) as StatusProjeto[];
  protected readonly padroes = Object.keys(ROTULO_PADRAO) as Padrao[];

  protected readonly projeto = this.servico.projeto;
  protected readonly podeEditar = this.servico.podeEditar;
  protected readonly uid = this.auth.uid;
  protected readonly ehDono = computed(() => this.servico.papel() === 'dono');

  protected readonly membros = computed(() =>
    Object.entries(this.projeto()?.membros ?? {}).map(([uid, papel]) => ({
      uid,
      papel: papel as Papel,
    })),
  );

  protected emailConvite = '';
  protected papelConvite: 'editor' | 'leitor' = 'editor';
  protected readonly convidando = signal(false);
  protected readonly mensagem = signal<string | null>(null);
  protected readonly erro = signal(false);

  protected alterar(mutacao: Parameters<ProjetoAtivoService['alterar']>[0]): void {
    this.servico.alterar(mutacao);
  }

  protected definirTexto(
    campo: 'apelido' | 'endereco' | 'bairro' | 'cidade',
    evento: Event,
  ): void {
    const valor = (evento.target as HTMLInputElement).value;
    this.servico.alterar((p) => {
      p[campo] = valor;
    });
  }

  protected definirStatus(status: StatusProjeto): void {
    this.servico.alterar((p) => (p.status = status));
  }

  protected definirPadrao(padrao: Padrao): void {
    this.servico.alterar((p) => (p.padrao = padrao));
  }

  protected async convidar(): Promise<void> {
    const projetoId = this.projeto()?.id;
    if (!projetoId || !this.emailConvite.trim()) return;

    this.convidando.set(true);
    this.mensagem.set(null);
    try {
      const chamar = httpsCallable<
        { projetoId: string; email: string; papel: 'editor' | 'leitor' },
        { nome: string }
      >(this.functions, 'convidarMembro');
      const { data } = await chamar({
        projetoId,
        email: this.emailConvite.trim(),
        papel: this.papelConvite,
      });
      this.erro.set(false);
      this.mensagem.set(`${data.nome} agora tem acesso como ${this.papelConvite}.`);
      this.emailConvite = '';
    } catch (e: unknown) {
      this.erro.set(true);
      this.mensagem.set(
        (e as { message?: string })?.message ??
          'Não foi possível convidar agora. Convidar precisa de internet.',
      );
    } finally {
      this.convidando.set(false);
    }
  }

  protected async remover(uid: string): Promise<void> {
    const projetoId = this.projeto()?.id;
    if (!projetoId || !confirm('Remover o acesso desta pessoa ao projeto?')) return;
    try {
      const chamar = httpsCallable<{ projetoId: string; uid: string }, unknown>(
        this.functions,
        'removerMembro',
      );
      await chamar({ projetoId, uid });
      this.erro.set(false);
      this.mensagem.set('Acesso removido.');
    } catch {
      this.erro.set(true);
      this.mensagem.set('Não foi possível remover agora.');
    }
  }

  protected async excluir(): Promise<void> {
    const p = this.projeto();
    if (!p) return;
    if (!confirm(`Excluir "${p.apelido}" definitivamente? Isso não dá para desfazer.`)) return;
    await this.projetos.excluir(p.id);
    await this.router.navigate(['/projetos']);
  }
}
