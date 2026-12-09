import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';

import { ValorDigitado } from '../../../compartilhado/campo/valor-digitado';

export interface ItemCotado {
  nome: string;
  unidade: string;
}

export interface NovaCotacao {
  fornecedor: string;
  preco: number;
}

/**
 * Cotação nova num diálogo só, no lugar dos dois `prompt()` em sequência:
 * fornecedor e preço no mesmo lugar, o preço com a mesma máscara do resto do
 * app, e Enter adiciona.
 */
@Component({
  selector: 'app-dialogo-cotacao',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, ValorDigitado],
  template: `
    <form novalidate (submit)="salvar($event)">
      <h2 mat-dialog-title>Nova cotação</h2>
      <mat-dialog-content>
        <p class="dialogo-cotacao__item">{{ item.nome }}</p>
        <div class="dialogo-cotacao__campos">
          <mat-form-field floatLabel="always">
            <mat-label>Fornecedor</mat-label>
            <input
              matInput
              #fornecedor
              name="fornecedor"
              placeholder="Ex.: Depósito Central"
              autocomplete="off"
              required
              (input)="nome.set(fornecedor.value)"
            />
          </mat-form-field>
          <mat-form-field floatLabel="always">
            <mat-label>Preço por {{ item.unidade }}</mat-label>
            <span matTextPrefix class="dialogo-cotacao__unidade">R$&nbsp;</span>
            <input
              matInput
              appValor="moeda"
              name="preco"
              placeholder="0"
              required
              [valor]="preco()"
              (valorChange)="preco.set($event)"
            />
          </mat-form-field>
        </div>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancelar</button>
        <button mat-flat-button type="submit" [disabled]="!valida()">Adicionar cotação</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .dialogo-cotacao__item {
      margin: 0 0 var(--espaco-4);
      color: var(--texto-suave);
    }
    .dialogo-cotacao__campos {
      display: grid;
      gap: var(--espaco-4);
    }
    .dialogo-cotacao__campos mat-form-field {
      width: 100%;
    }
    .dialogo-cotacao__unidade {
      color: var(--texto-suave);
    }
  `,
})
export class DialogoCotacao {
  protected readonly item = inject<ItemCotado>(MAT_DIALOG_DATA);
  private readonly ref = inject<MatDialogRef<DialogoCotacao, NovaCotacao>>(MatDialogRef);

  protected readonly nome = signal('');
  protected readonly preco = signal<number | null>(null);
  protected readonly valida = computed(() => {
    const preco = this.preco();
    return this.nome().trim() !== '' && preco !== null && preco > 0;
  });

  protected salvar(evento: Event): void {
    evento.preventDefault();
    const preco = this.preco();
    if (!this.valida() || preco === null) return;
    this.ref.close({ fornecedor: this.nome().trim(), preco });
  }
}
