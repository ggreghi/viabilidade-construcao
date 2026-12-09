import { ChangeDetectionStrategy, Component, Injectable, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  type MatDialogConfig,
} from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

export interface Pergunta {
  titulo: string;
  mensagem: string;
  /** Rótulo do botão que faz a ação: um verbo, nunca "OK". */
  confirmar: string;
  cancelar?: string;
  /** Apaga ou desfaz algo: botão em vermelho e o foco começa em Cancelar. */
  destrutiva?: boolean;
}

@Component({
  selector: 'app-dialogo-pergunta',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ dados.titulo }}</h2>
    <mat-dialog-content>
      <p>{{ dados.mensagem }}</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" [mat-dialog-close]="false">
        {{ dados.cancelar ?? 'Cancelar' }}
      </button>
      <button
        mat-flat-button
        type="button"
        class="dialogo__acao"
        [class.botao-perigo]="dados.destrutiva"
        [mat-dialog-close]="true"
      >
        {{ dados.confirmar }}
      </button>
    </mat-dialog-actions>
  `,
})
export class DialogoPergunta {
  protected readonly dados = inject<Pergunta>(MAT_DIALOG_DATA);
}

/** Largura dos diálogos: 440 px, com 16 px de margem no celular. */
export const TAMANHO_DIALOGO: MatDialogConfig = {
  width: '440px',
  maxWidth: 'calc(100vw - 32px)',
};

/**
 * Perguntas ao usuário em diálogo do Material, no lugar do `confirm()` do
 * navegador — que não segue o tema, não dá para ler no escuro e, no celular,
 * mostra o endereço do site no título.
 */
@Injectable({ providedIn: 'root' })
export class Dialogos {
  private readonly dialogo = inject(MatDialog);

  /** Resolve `true` só quando a pessoa escolhe a ação. Fechar é desistir. */
  async confirmar(pergunta: Pergunta): Promise<boolean> {
    const ref = this.dialogo.open<DialogoPergunta, Pergunta, boolean>(DialogoPergunta, {
      ...TAMANHO_DIALOGO,
      data: pergunta,
      // Ação destrutiva começa em Cancelar (o primeiro botão): Enter não apaga nada.
      autoFocus: pergunta.destrutiva ? 'first-tabbable' : '.dialogo__acao',
      restoreFocus: true,
    });
    return (await firstValueFrom(ref.afterClosed())) === true;
  }
}
