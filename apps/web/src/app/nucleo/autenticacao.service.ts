import { Injectable, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  Auth,
  GoogleAuthProvider,
  authState,
  signInWithPopup,
  signOut,
  type User,
} from '@angular/fire/auth';
import { Firestore, doc, serverTimestamp, setDoc } from '@angular/fire/firestore';
import type { Observable } from 'rxjs';

/**
 * Entrada no app: Google em um clique.
 *
 * É o único provedor ativo no projeto Firebase, e é só o que a tela oferece —
 * sem formulário de cadastro. Quem está começando a construir não quer
 * preencher ficha, quer saber se o terreno fecha a conta.
 */
@Injectable({ providedIn: 'root' })
export class AutenticacaoService {
  private readonly auth = inject(Auth);
  private readonly firestore = inject(Firestore);

  /** `undefined` enquanto o Firebase ainda não respondeu; `null` = deslogado. */
  private readonly usuario$ = authState(this.auth) as Observable<User | null | undefined>;
  readonly usuario = toSignal(this.usuario$, { initialValue: undefined });

  readonly carregando = computed(() => this.usuario() === undefined);
  readonly autenticado = computed(() => !!this.usuario());
  readonly uid = computed(() => this.usuario()?.uid ?? null);
  readonly nome = computed(() => {
    const u = this.usuario();
    if (!u) return '';
    return u.displayName || u.email?.split('@')[0] || 'você';
  });

  readonly erro = signal<string | null>(null);
  readonly ocupado = signal(false);

  async entrarComGoogle(): Promise<boolean> {
    return this.tentar(async () => {
      const provedor = new GoogleAuthProvider();
      provedor.setCustomParameters({ prompt: 'select_account' });
      const { user } = await signInWithPopup(this.auth, provedor);
      this.registrarPerfil(user);
    });
  }

  async sair(): Promise<void> {
    await signOut(this.auth);
  }

  /**
   * Guarda o mínimo necessário para convidar por e-mail e enviar avisos.
   *
   * Deliberadamente sem `await`: com persistência offline ligada, a promessa
   * do `setDoc` só resolve quando o servidor confirma a escrita. Esperar por
   * ela deixaria a tela de entrada travada depois de um login que já deu
   * certo, justamente para quem está sem sinal. A gravação fica na fila local
   * e sobe sozinha quando a conexão voltar.
   */
  private registrarPerfil(user: User): void {
    void setDoc(
      doc(this.firestore, 'usuarios', user.uid),
      {
        email: user.email ?? null,
        nome: user.displayName ?? null,
        ultimoAcesso: serverTimestamp(),
      },
      { merge: true },
    ).catch(() => {
      // Sem permissão ou sem rede: o perfil não é essencial para usar o app.
    });
  }

  private async tentar(acao: () => Promise<void>): Promise<boolean> {
    this.ocupado.set(true);
    this.erro.set(null);
    try {
      await acao();
      return true;
    } catch (erro: unknown) {
      this.erro.set(mensagemAmigavel(erro));
      return false;
    } finally {
      this.ocupado.set(false);
    }
  }
}

/** Traduz o código do Firebase para algo que uma pessoa entende. */
function mensagemAmigavel(erro: unknown): string {
  const codigo = (erro as { code?: string })?.code ?? '';
  const mapa: Record<string, string> = {
    'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de concluir.',
    'auth/cancelled-popup-request': 'A entrada foi cancelada. Tente de novo.',
    'auth/unauthorized-domain': 'Este endereço não está autorizado no Firebase Authentication.',
    'auth/operation-not-allowed': 'A entrada com Google não está ativa neste projeto.',
    'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere os pop-ups e tente de novo.',
    'auth/network-request-failed': 'Sem conexão agora. Tente novamente quando voltar o sinal.',
    'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos.',
  };
  return mapa[codigo] ?? 'Não foi possível entrar agora. Tente de novo em instantes.';
}
