import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { lerValorBR, pct } from '@construcao/calculo';

import { Dialogos } from '../../../compartilhado/dialogo/dialogos';
import { ProjetoAtivoService } from '../../../nucleo/projeto-ativo.service';
import { DiarioService, type RegistroDiario } from '../../../nucleo/subcolecoes.service';

@Component({
  selector: 'app-diario',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    FormsModule,
    DatePipe,
    MatIconModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    @let r = resultado();
    @if (r) {
      <div class="conteudo secao">
        <section class="cartao bloco">
          <header class="bloco__cabecalho">
            <div class="cartao__titulo"><h2>O que andou hoje</h2></div>
            <p class="cartao__apoio">
              Anote em um minuto, de pé no canteiro. Funciona sem sinal: o registro fica no aparelho
              e sobe sozinho quando a internet voltar.
            </p>
          </header>

          <form class="formulario" (ngSubmit)="registrar()">
            <div class="formulario__linha">
              <mat-form-field class="data" floatLabel="always" hideRequiredMarker>
                <mat-label>Data</mat-label>
                <input matInput type="date" name="data" [(ngModel)]="data" required />
              </mat-form-field>

              <mat-form-field class="etapa" floatLabel="always">
                <mat-label>Etapa</mat-label>
                <mat-select name="etapa" [(ngModel)]="etapaId">
                  <mat-option value="">Geral</mat-option>
                  @for (e of r.etapas; track e.id) {
                    <mat-option [value]="e.id">{{ e.nome }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>

              <mat-form-field floatLabel="always">
                <mat-label>Avanço da etapa</mat-label>
                <input
                  matInput
                  type="text"
                  inputmode="decimal"
                  name="avanco"
                  autocomplete="off"
                  placeholder="—"
                  [(ngModel)]="avanco"
                />
                <span matTextSuffix>%</span>
              </mat-form-field>

              <mat-form-field floatLabel="always">
                <mat-label>Pessoas na obra</mat-label>
                <input
                  matInput
                  type="text"
                  inputmode="numeric"
                  name="pessoas"
                  autocomplete="off"
                  placeholder="0"
                  [(ngModel)]="pessoas"
                />
              </mat-form-field>

              <mat-form-field class="clima" floatLabel="always">
                <mat-label>Clima</mat-label>
                <mat-select name="clima" [(ngModel)]="clima">
                  <mat-option value="bom">Bom</mat-option>
                  <mat-option value="chuva">Chuva</mat-option>
                  <mat-option value="parado">Obra parada</mat-option>
                </mat-select>
              </mat-form-field>
            </div>

            <div class="formulario__textos">
              <mat-form-field floatLabel="always">
                <mat-label>O que foi feito</mat-label>
                <textarea
                  matInput
                  name="descricao"
                  rows="3"
                  placeholder="Ex.: Concretagem da laje do pavimento térreo, 12 m³."
                  [(ngModel)]="descricao"
                ></textarea>
              </mat-form-field>

              <mat-form-field floatLabel="always">
                <mat-label>Pendências e ocorrências</mat-label>
                <textarea
                  matInput
                  name="pendencias"
                  rows="3"
                  placeholder="Ex.: Faltou vergalhão 10 mm. Combinar entrega com o fornecedor."
                  [(ngModel)]="pendencias"
                ></textarea>
              </mat-form-field>
            </div>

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
                <span class="dica-acao" role="status">
                  O avanço informado também atualiza a etapa no orçamento.
                </span>
              }
            </div>
          </form>
        </section>

        <section class="cartao bloco">
          @let total = diario.itens().length;
          <header class="bloco__cabecalho">
            <div class="cartao__titulo">
              <h2>Histórico</h2>
              <span class="contagem">{{ total }} {{ total === 1 ? 'registro' : 'registros' }}</span>
            </div>
          </header>

          @if (total === 0) {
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
                        <mat-icon aria-hidden="true">flag</mat-icon>
                        <span><span class="sr-only">Pendência: </span>{{ reg.registro.pendencias }}</span>
                      </p>
                    }
                  </div>
                  @if (podeEditar()) {
                    <button
                      mat-icon-button
                      type="button"
                      [attr.aria-label]="'Remover o registro de ' + (reg.registro.data | date: 'dd/MM/yyyy')"
                      (click)="remover(reg.registro)"
                    >
                      <mat-icon>delete_outline</mat-icon>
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
    /* Uma linha no desktop: data, etapa (o nome é longo), avanço, pessoas e
       clima. No celular, data e etapa na linha toda e os outros três
       dividindo as linhas de baixo. */
    .formulario {
      display: flex;
      flex-direction: column;
      gap: var(--espaco-4);
    }
    .formulario__linha {
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(0, 2fr) repeat(3, minmax(0, 1fr));
      gap: var(--espaco-3);
      align-items: start;
    }
    .formulario__textos {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--espaco-3);
      align-items: start;
    }
    .formulario mat-form-field {
      width: 100%;
    }
    /* Três linhas para começar e cresce com o texto, onde o navegador sabe
       (field-sizing); nos outros, a pessoa puxa o canto. */
    textarea {
      field-sizing: content;
      min-height: 72px;
      max-height: 240px;
      resize: vertical;
    }
    /* O Material esconde o ícone de calendário do campo de data; sem ele,
       no desktop, não há como abrir o calendário com o mouse. */
    input[type='date']::-webkit-calendar-picker-indicator {
      display: block;
      cursor: pointer;
    }
    .acoes {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--espaco-3);
    }
    .dica-acao {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
    .contagem {
      font-size: var(--t-apoio);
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
      grid-template-columns: 52px minmax(0, 1fr) auto;
      gap: var(--espaco-3);
      padding: var(--espaco-3) 0;
      border-top: 1px solid var(--borda);
      align-items: start;
    }
    .registro:first-child {
      border-top: 0;
      padding-top: 0;
    }
    .registro__data {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding-top: 2px;
    }
    .registro__data strong {
      font-size: var(--t-corpo);
      font-variant-numeric: tabular-nums;
    }
    .registro__data span {
      font-size: var(--t-apoio);
      color: var(--texto-suave);
    }
    .registro__corpo {
      display: flex;
      flex-direction: column;
      gap: var(--espaco-2);
      min-width: 0;
    }
    .registro__topo {
      display: flex;
      flex-wrap: wrap;
      gap: var(--espaco-1);
    }
    .registro__descricao {
      margin: 0;
      font-size: var(--t-corpo);
      line-height: 1.5;
      overflow-wrap: anywhere;
    }
    .registro__pendencia {
      display: flex;
      align-items: flex-start;
      gap: var(--espaco-2);
      margin: 0;
      font-size: var(--t-apoio);
      color: var(--amarelo);
      line-height: 1.45;
    }
    .registro__pendencia mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      flex: none;
      margin-top: 2px;
    }
    .vazio {
      margin: 0;
      font-size: var(--t-apoio);
      color: var(--texto-suave);
      line-height: 1.5;
    }

    @media (max-width: 860px) {
      .formulario__linha {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .data,
      .etapa,
      .clima {
        grid-column: 1 / -1;
      }
      .formulario__textos {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Diario {
  protected readonly diario = inject(DiarioService);
  private readonly servico = inject(ProjetoAtivoService);
  private readonly dialogos = inject(Dialogos);

  protected readonly pct = pct;
  protected readonly resultado = this.servico.resultado;
  protected readonly podeEditar = this.servico.podeEditar;

  protected data = hojeLocal();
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
    const confirmado = await this.dialogos.confirmar({
      titulo: 'Remover este registro?',
      mensagem: `O registro de ${registro.data.split('-').reverse().join('/')} sai do diário. Isso não dá para desfazer.`,
      confirmar: 'Remover',
      destrutiva: true,
    });
    if (!confirmado) return;
    await this.diario.remover(registro.id);
  }
}

/**
 * A data de hoje no fuso do aparelho. `toISOString()` dá a data em UTC: no
 * Brasil, depois das 21h, o diário já abria com o dia seguinte.
 */
function hojeLocal(): string {
  const d = new Date();
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}
