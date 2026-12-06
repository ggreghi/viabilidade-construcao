/* eslint-disable no-undef */
/**
 * Service worker do Firebase Cloud Messaging.
 *
 * Recebe os avisos de estouro de etapa e de necessidade de caixa quando o app
 * está fechado ou em segundo plano.
 *
 * Por que ele é registrado num escopo próprio: o Angular já registra o
 * `ngsw-worker.js` no escopo raiz `/`, e dois service workers não controlam o
 * mesmo escopo. Este aqui fica em `/firebase-cloud-messaging-push-scope`, e o
 * `NotificacoesService` passa essa registration para o `getToken`.
 *
 * ATENÇÃO: a configuração abaixo precisa espelhar
 * `src/environments/environment.ts`. Um service worker não consegue importar
 * o bundle do app, então esta duplicação é inevitável — ao trocar de projeto
 * Firebase, atualize os dois lugares.
 */
importScripts('https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js');

firebase.initializeApp({
  projectId: 'viabilidade-obra-bf366',
  appId: '1:24798561749:web:1cc65f970aafbde5f1e95c',
  apiKey: 'AIzaSyAtwzGH7QAYbKiw5PJEQl7to7kfgryP_0g',
  authDomain: 'viabilidade-obra-bf366.firebaseapp.com',
  storageBucket: 'viabilidade-obra-bf366.firebasestorage.app',
  messagingSenderId: '24798561749',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const titulo = payload.notification?.title ?? 'Vale Construir?';
  const projetoId = payload.data?.projetoId;

  self.registration.showNotification(titulo, {
    body: payload.notification?.body ?? '',
    icon: '/icone.svg',
    badge: '/icone.svg',
    tag: projetoId ? `projeto-${projetoId}` : 'geral',
    // Avisos sobre a mesma obra se substituem em vez de empilhar.
    renotify: !!projetoId,
    data: { url: projetoId ? `/projeto/${projetoId}/painel` : '/projetos' },
  });
});

// Clicar no aviso abre a obra em questão, reusando a aba já aberta se houver.
self.addEventListener('notificationclick', (evento) => {
  evento.notification.close();
  const destino = evento.notification.data?.url ?? '/projetos';

  evento.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((abas) => {
      for (const aba of abas) {
        if ('focus' in aba) {
          aba.navigate?.(destino);
          return aba.focus();
        }
      }
      return self.clients.openWindow(destino);
    }),
  );
});
