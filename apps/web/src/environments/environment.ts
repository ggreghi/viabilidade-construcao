/**
 * Configuração do Firebase — projeto `viabilidade-obra-bf366`.
 *
 * Estas chaves são públicas por natureza: toda aplicação web Firebase as expõe
 * no bundle. Quem protege os dados são as Security Rules, não o sigilo da
 * `apiKey`.
 *
 * Em `localhost` o app fala com o Emulator Suite; publicado, com este projeto.
 * A detecção é por hostname (ver `usarEmuladores` abaixo), o que evita manter
 * dois arquivos de ambiente em sincronia — e evita o acidente clássico de
 * subir para produção ainda apontando para o emulador.
 */
export const ambiente = {
  firebase: {
    apiKey: 'AIzaSyAtwzGH7QAYbKiw5PJEQl7to7kfgryP_0g',
    authDomain: 'viabilidade-obra-bf366.firebaseapp.com',
    projectId: 'viabilidade-obra-bf366',
    storageBucket: 'viabilidade-obra-bf366.firebasestorage.app',
    messagingSenderId: '24798561749',
    appId: '1:24798561749:web:1cc65f970aafbde5f1e95c',
    measurementId: 'G-FRSXNE50NS',
  },

  /** Região das Cloud Functions. Precisa casar com a das Functions. */
  regiaoFunctions: 'southamerica-east1',

  /**
   * reCAPTCHA v3 para o App Check.
   * Console → Build → App Check → registrar o app web com reCAPTCHA v3.
   * Vazio = App Check desligado (o app funciona, só sem essa proteção).
   */
  recaptchaSiteKey: '',

  /**
   * Chave pública de Web Push.
   * Console → Configurações do projeto → Cloud Messaging → Web Push certificates.
   * Vazio = avisos no aparelho desligados.
   * Ao preencher, repita a configuração em `public/firebase-messaging-sw.js`.
   */
  vapidKey: '',
};

/**
 * Em localhost falamos com o Emulator Suite; publicado, com o Firebase de
 * verdade. Detectar pelo hostname evita ter que manter dois arquivos de
 * ambiente em sincronia — e evita o acidente clássico de subir para produção
 * ainda apontando para o emulador.
 */
export function usarEmuladores(): boolean {
  if (typeof location === 'undefined') return false;
  return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
}
