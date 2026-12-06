import { Injectable, computed, inject, signal } from '@angular/core';
import { Messaging, getToken, isSupported, onMessage } from '@angular/fire/messaging';
import { Functions, httpsCallable } from '@angular/fire/functions';

import { ambiente } from '../../environments/environment';

export type EstadoNotificacao =
  /** Ainda verificando o suporte do navegador. */
  | 'verificando'
  /** O navegador não tem push, ou o projeto não tem chave VAPID configurada. */
  | 'indisponivel'
  /** Dá para ativar, o usuário ainda não decidiu. */
  | 'disponivel'
  /** O usuário bloqueou os avisos nas permissões do navegador. */
  | 'negado'
  /** Token registrado: os avisos chegam. */
  | 'ativo';

/** Aviso recebido com o app aberto — o service worker não mostra esses. */
export interface AvisoRecebido {
  titulo: string;
  corpo: string;
  projetoId?: string;
  recebidoEm: number;
}

/**
 * Avisos de estouro de etapa e de necessidade de caixa.
 *
 * O envio já existe nas Cloud Functions; o que este serviço faz é o lado do
 * aparelho: pedir permissão, registrar o token e exibir o que chega enquanto
 * o app está aberto.
 *
 * O service worker do FCM é registrado num escopo próprio porque o Angular já
 * ocupa a raiz com o `ngsw-worker.js`. Sem isso, um dos dois perde o controle
 * da página.
 */
@Injectable({ providedIn: 'root' })
export class NotificacoesService {
  private readonly messaging = inject(Messaging, { optional: true });
  private readonly functions = inject(Functions);

  readonly estado = signal<EstadoNotificacao>('verificando');
  readonly erro = signal<string | null>(null);
  readonly ocupado = signal(false);
  readonly ultimoAviso = signal<AvisoRecebido | null>(null);

  readonly podeAtivar = computed(() => this.estado() === 'disponivel');

  readonly explicacao = computed(() => {
    switch (this.estado()) {
      case 'ativo':
        return 'Você recebe aviso no aparelho quando uma etapa estoura ou quando o caixa do mês aperta.';
      case 'negado':
        return 'Os avisos estão bloqueados nas permissões deste navegador. Para voltar a receber, libere as notificações do site nas configurações.';
      case 'indisponivel':
        return 'Este navegador não suporta avisos, ou o projeto Firebase ainda não tem a chave de push configurada.';
      case 'verificando':
        return 'Verificando se este aparelho suporta avisos...';
      default:
        return 'Ative para ser avisado no aparelho quando uma etapa estourar o orçamento ou quando o caixa do mês seguinte não fechar.';
    }
  });

  constructor() {
    void this.verificar();
  }

  private async verificar(): Promise<void> {
    if (!this.messaging || !ambiente.vapidKey || typeof Notification === 'undefined') {
      this.estado.set('indisponivel');
      return;
    }

    try {
      if (!(await isSupported())) {
        this.estado.set('indisponivel');
        return;
      }
    } catch {
      this.estado.set('indisponivel');
      return;
    }

    switch (Notification.permission) {
      case 'granted':
        // Já autorizado antes: renova o token em silêncio. O token do FCM
        // troca sozinho de tempos em tempos, e token velho é aviso perdido.
        await this.registrar(true);
        break;
      case 'denied':
        this.estado.set('negado');
        break;
      default:
        this.estado.set('disponivel');
    }
  }

  /** Pede permissão e registra o aparelho. Chamado por um clique do usuário. */
  async ativar(): Promise<void> {
    if (!this.messaging) return;

    this.ocupado.set(true);
    this.erro.set(null);
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== 'granted') {
        this.estado.set(permissao === 'denied' ? 'negado' : 'disponivel');
        return;
      }
      await this.registrar(false);
    } catch {
      this.erro.set('Não foi possível ativar os avisos agora.');
    } finally {
      this.ocupado.set(false);
    }
  }

  private async registrar(silencioso: boolean): Promise<void> {
    if (!this.messaging) return;

    try {
      const registration = await navigator.serviceWorker.register(
        '/firebase-messaging-sw.js',
        { scope: '/firebase-cloud-messaging-push-scope' },
      );

      const token = await getToken(this.messaging, {
        vapidKey: ambiente.vapidKey,
        serviceWorkerRegistration: registration,
      });

      if (!token) {
        this.estado.set('disponivel');
        return;
      }

      const chamar = httpsCallable<{ token: string }, { ok: boolean }>(
        this.functions,
        'registrarToken',
      );
      await chamar({ token });

      this.estado.set('ativo');
      this.escutarEmPrimeiroPlano();
    } catch (e: unknown) {
      // Em silêncio não vale incomodar: o usuário não pediu nada agora.
      if (!silencioso) {
        this.erro.set(
          (e as { message?: string })?.message ??
            'Não foi possível registrar este aparelho para receber avisos.',
        );
      }
      this.estado.set('disponivel');
    }
  }

  private escutando = false;

  /**
   * Com o app aberto o service worker não mostra notificação — o FCM entrega
   * direto para a página. Sem isto, um estouro lançado pelo sócio no celular
   * passaria despercebido por quem está com o app aberto no computador.
   */
  private escutarEmPrimeiroPlano(): void {
    if (!this.messaging || this.escutando) return;
    this.escutando = true;

    onMessage(this.messaging, (payload) => {
      this.ultimoAviso.set({
        titulo: payload.notification?.title ?? 'Aviso',
        corpo: payload.notification?.body ?? '',
        projetoId: payload.data?.['projetoId'],
        recebidoEm: Date.now(),
      });
    });
  }

  descartarAviso(): void {
    this.ultimoAviso.set(null);
  }
}
