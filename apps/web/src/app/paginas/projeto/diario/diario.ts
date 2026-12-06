import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { lerValorBR, pct } from '@construcao/calculo';

import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { DiarioService, type RegistroDiario } from '../../../nucleo/subcolecoes.service';

@Component({
  selector: 'app-diario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DatePipe, MatIconModule, MatButtonModule],
  template: `
    @let r = resultado();
    @if (r) {
      <div class="conteudo secao">
        <section class="cartao">
          <div class="cartao__titulo"><h2>O que andou hoje</h2></div>
          <p class="cartao__apoio">
            Anote em um minuto, de pé no canteiro. Funciona sem sinal: o registro fica no aparelho
            e sobe sozinho quando a internet voltar.
          </p>

          <form class="formulario" (ngSubmit)="registrar()">
            <div class="linha">
              <label class="campo">
                <span>Data</span>
                <input class="entrada" type="date" name="data" [(ngModel)]="data" required />
              </label>

              <label class="campo">
                <span>Etapa</span>
                <select class="entrada entrada--larga" name="etapa" [(ngModel)]="etapaId">
                  <option value="">Geral</option>
                  @for (e of r.etapas; track e.id) {
                    <option [value]="e.id">{{ e.nome }}</option>
                  }
                </select>
              </label>

              <label class="campo campo--estreito">
                <span>Avanço da etapa</span>
                <input
                  class="entrada"
                  type="text"
                  inputmode="numeric"
                  name="avanco"
                  placeholder="%"
                  [(ngModel)]="avanco"
                />
              </label>

              <label class="campo campo--estreito">
                <span>Pessoas</span>
                <input
                  class="entrada"
                  type="text"
                  inputmode="numeric"
                  name="pessoas"
                  placeholder="0"
                  [(ngModel)]="pessoas"
                />
              </label>

              <label class="campo campo--estreito">
                <span>Clima</span>
                <select class="entrada" name="clima" [(ngModel)]="clima">
                  <option value="bom">Bom</option>
                  <option value="chuva">Chuva</option>
                  <option value="parado">Obra parada</option>
                </select>
              </label>
            </div>

            <label class="campo">
              <span>O que foi feito</span>
              <textarea
                class="entrada entrada--area"
                name="descricao"
                rows="2"
                placeholder="Concretagem da laje do pavimento térreo, 12 m³."
                [(ngModel)]="descricao"
              ></textarea>
            </label>

            <label class="campo">
              <span>Pendências e ocorrências</span>
              <textarea
                class="entrada entrada--area"
                name="pendencias"
                rows="2"
                placeholder="Faltou vergalhão 10 mm. Combinar entrega com o fornecedor."
                [(ngModel)]="pendencias"
              ></textarea>
            </label>

            <div class="acoes">
              <button
                mat-flat-button
                type="submit"
                [disabled]="!podeEditar() || !descricao.trim()"
              >
                <mat-icon>save</mat-icon>
                Registrar
              </button>
              @if (avanco.trim() && etapaId) {
                <span class="dica-acao">
                  O avanço informado também atualiza a etapa no orçamento.
                </span>
              }
            </div>
          </form>
        </section>

        <section class="cartao">
          <div class="cartao__titulo">
            <h2>Histórico</h2>
            <span class="cartao__apoio">{{ diario.itens().length }} registros</span>
          </div>

          @if (diario.itens().length === 0) {
            <p class="vazio">
              Nenhum registro ainda. O diário é o que te salva em discussão com empreiteiro e o
              que explica, meses depois, por que a obra atrasou.
            </p>
          } @else {
            <ol class="historico" role="list">
              @for (reg of registros(); track reg.registro.id) {
                <li class="registro">
                  <div class="registro__data">
                    <strong>{{ reg.registro.data | date: 'dd/MM' }}</strong>
                    <span>{{ reg.registro.data | date: 'yyyy' }}</span>
                  </div>
                  <div class="registro__corpo">
                    <div class="registro__topo">
                      <span class="etiqueta">{{ reg.nomeEtapa }}</span>
                      @if (reg.registro.avanco !== null) {
                        <span class="etiqueta">{{ pct(reg.registro.avanco, 0) }} pronta</span>
                      }
                      @if (reg.registro.pessoas) {
                        <span class="etiqueta">{{ reg.registro.pessoas }} na obra</span>
                      }
                      @if (reg.registro.clima && reg.registro.clima !== 'bom') {
                        <span class="etiqueta etiqueta--amarelo">
                          {{ reg.registro.clima === 'chuva' ? 'chuva' : 'obra parada' }}
                        </span>
                      }
                    </div>
                    <p class="registro__descricao">{{ reg.registro.descricao }}</p>
                    @if (reg.registro.pendencias) {
                      <p class="registro__pendencia">
                        <mat-icon>flag</mat-icon>
                        {{ reg.registro.pendencias }}
                      </p>
                    }
                  </div>
                  @if (podeEditar()) {
                    <button
                      mat-icon-button
                      type="button"
                      aria-label="Remover registro"
                      (click)="remover(reg.registro)"
                    >
                      <mat-icon>close</mat-icon>
                    </button>
                  }
                </li>
              }
            </ol>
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
    .formulario {
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }
    .linha {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
    }
    .campo {
      display: flex;
      flex-direction: column;
      gap: 0.2rem;
      flex: 1 1 150px;
      min-width: 0;
    }
    .campo--estreito {
      flex: 0 1 110px;
    }
    .campo span {
      font-size: var(--t-rotulo);
      font-weight: 650;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--texto-suave);
    }
    .entrada {
      /* Alvo de toque: 24px era impossível de acertar com o polegar no
         canteiro. 36px no desktop, 44px no celular — o mínimo confortável. */
      min-height: 36px;
      width: 100%;
      padding: 0.45rem 0.5rem;
      border: 1px solid var(--borda);
      border-radius: 8px;
      background: var(--superficie);
      color: var(--texto);
      font: inherit;
      font-size: var(--t-apoio);
    }
    .entrada--area {
      resize: vertical;
      line-height: 1.45;
    }
    .entrada:focus-visible {
      outline: 2px solid var(--serie-0);
      outline-offset: -1px;
    }
    .acoes {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.6rem;
    }
    .dica-acao {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
    }
    .historico {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
    }
    .registro {
      display: grid;
      grid-template-columns: 52px 1fr auto;
      gap: 0.7rem;
      padding: 0.7rem 0;
      border-top: 1px solid var(--borda);
      align-items: start;
    }
    .registro:first-child {
      border-top: 0;
    }
    .registro__data {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding-top: 0.1rem;
    }
    .registro__data strong {
      font-size: var(--t-corpo);
      font-variant-numeric: tabular-nums;
    }
    .registro__data span {
      font-size: var(--t-rotulo);
      color: var(--texto-suave);
    }
    .registro__corpo {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
      min-width: 0;
    }
    .registro__topo {
      display: flex;
      flex-wrap: wrap;
      gap: 0.3rem;
    }
    .registro__descricao {
      font-size: var(--t-apoio);
      line-height: 1.5;
      overflow-wrap: anywhere;
    }
    .registro__pendencia {
      display: flex;
      align-items: flex-start;
      gap: 0.3rem;
      font-size: var(--t-apoio);
      color: var(--amarelo);
      line-height: 1.45;
    }
    .registro__pendencia mat-icon {
      font-size: 0.95rem;
      width: 0.95rem;
      height: 0.95rem;
      flex: none;
      margin-top: 0.12rem;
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
export class Diario {
  protected readonly diario = inject(DiarioService);
  private readonly servico = inject(ProjetoAtivoService);

  protected readonly pct = pct;
  protected readonly resultado = this.servico.resultado;
  protected readonly podeEditar = this.servico.podeEditar;

  protected data = new Date().toISOString().slice(0, 10);
  protected etapaId = '';
  protected avanco = '';
  protected pessoas = '';
  protected clima = 'bom';
  protected descricao = '';
  protected pendencias = '';

  protected readonly registros = computed(() => {
    const etapas = this.resultado()?.etapas ?? [];
    return this.diario.itens().map((registro) => ({
      registro,
      nomeEtapa: etapas.find((e) => e.id === registro.etapaId)?.nome ?? 'Geral',
    }));
  });

  protected async registrar(): Promise<void> {
    if (!this.podeEditar() || !this.descricao.trim()) return;

    const avanco = lerValorBR(this.avanco);
    await this.diario.adicionar({
      data: this.data,
      etapaId: this.etapaId || null,
      descricao: this.descricao.trim(),
      avanco,
      pessoas: lerValorBR(this.pessoas),
      clima: this.clima,
      pendencias: this.pendencias.trim(),
      criadoEm: new Date().toISOString(),
    });

    // Medir avanço no diário e ter que repetir no orçamento seria trabalho
    // duplicado — e, na prática, o segundo nunca acontece.
    if (avanco !== null && this.etapaId) {
      this.servico.alterar((p) => {
        const etapa = p.etapas.find((e) => e.id === this.etapaId);
        if (etapa) etapa.fisico = Math.min(100, Math.max(0, avanco));
      });
    }

    this.descricao = '';
    this.pendencias = '';
    this.avanco = '';
    this.pessoas = '';
  }

  protected async remover(registro: RegistroDiario): Promise<void> {
    if (!confirm('Remover este registro do diário?')) return;
    await this.diario.remover(registro.id);
  }
}
