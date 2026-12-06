import { Injectable, inject, signal } from '@angular/core';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { Storage, getDownloadURL, ref } from '@angular/fire/storage';

interface RespostaRelatorio {
  caminho: string;
  geradoEm: string;
}

/**
 * Relatório de viabilidade de uma página, em PDF.
 *
 * O PDF é montado na Cloud Function, com o mesmo motor de cálculo da tela —
 * então o número que você mostra ao banco é exatamente o que está no app.
 */
@Injectable({ providedIn: 'root' })
export class RelatorioService {
  private readonly functions = inject(Functions);
  private readonly storage = inject(Storage);

  readonly gerando = signal(false);
  readonly erro = signal<string | null>(null);

  async gerar(projetoId: string): Promise<string | null> {
    this.gerando.set(true);
    this.erro.set(null);
    try {
      const chamar = httpsCallable<{ projetoId: string }, RespostaRelatorio>(
        this.functions,
        'gerarRelatorioViabilidade',
      );
      const { data } = await chamar({ projetoId });
      return await getDownloadURL(ref(this.storage, data.caminho));
    } catch (erro: unknown) {
      const codigo = (erro as { code?: string })?.code ?? '';
      this.erro.set(
        codigo.includes('unauthenticated')
          ? 'Entre na sua conta para gerar o relatório.'
          : codigo.includes('permission-denied')
            ? 'Você não tem acesso a este projeto.'
            : 'Não foi possível gerar o relatório agora. Isso precisa de internet.',
      );
      return null;
    } finally {
      this.gerando.set(false);
    }
  }
}
