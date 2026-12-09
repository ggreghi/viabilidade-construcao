import {
  ApplicationConfig,
  DEFAULT_CURRENCY_CODE,
  LOCALE_ID,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
  type Provider,
  type EnvironmentProviders,
} from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localePt from '@angular/common/locales/pt';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideServiceWorker } from '@angular/service-worker';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';

import { getApp, initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { connectAuthEmulator, getAuth, provideAuth } from '@angular/fire/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  provideFirestore,
} from '@angular/fire/firestore';
import { connectFunctionsEmulator, getFunctions, provideFunctions } from '@angular/fire/functions';
import { connectStorageEmulator, getStorage, provideStorage } from '@angular/fire/storage';
import { getRemoteConfig, provideRemoteConfig } from '@angular/fire/remote-config';
import { getMessaging, provideMessaging } from '@angular/fire/messaging';
import { ReCaptchaV3Provider, initializeAppCheck, provideAppCheck } from '@angular/fire/app-check';

import { ambiente, usarEmuladores } from '../environments/environment';
import { routes } from './app.routes';

registerLocaleData(localePt);

/**
 * Projeto real é o que não começa com `demo-`. Remote Config e App Check
 * dependem de serviços que o Emulator Suite não serve, e tentar inicializá-los
 * contra um projeto `demo-` derruba o app na partida.
 */
function ehProjetoReal(): boolean {
  return !usarEmuladores() && !ambiente.firebase.projectId.startsWith('demo-');
}

/** Serviços que só fazem sentido com um projeto Firebase de verdade. */
function provedoresOpcionais(): (Provider | EnvironmentProviders)[] {
  if (!ehProjetoReal()) return [];

  const provedores: (Provider | EnvironmentProviders)[] = [
    provideRemoteConfig(() => getRemoteConfig()),
  ];

  // Push só faz sentido com chave VAPID; sem ela o `getToken` falharia sempre.
  if (ambiente.vapidKey) {
    provedores.push(provideMessaging(() => getMessaging()));
  }

  if (ambiente.recaptchaSiteKey) {
    provedores.push(
      provideAppCheck(() =>
        initializeAppCheck(getApp(), {
          provider: new ReCaptchaV3Provider(ambiente.recaptchaSiteKey),
          isTokenAutoRefreshEnabled: true,
        }),
      ),
    );
  }

  return provedores;
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
    ),
    provideAnimationsAsync(),

    { provide: LOCALE_ID, useValue: 'pt-BR' },
    { provide: DEFAULT_CURRENCY_CODE, useValue: 'BRL' },
    // `dynamic`: a dica embaixo do campo entra no fluxo e empurra o que vem
    // depois. No padrão (`fixed`) ela é posicionada por cima da linha de
    // baixo e, quando quebra em duas linhas, cobre o campo seguinte.
    {
      provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
      useValue: { appearance: 'outline', subscriptSizing: 'dynamic' },
    },

    provideFirebaseApp(() => initializeApp(ambiente.firebase)),

    provideAuth(() => {
      const auth = getAuth();
      if (usarEmuladores()) {
        connectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true });
      }
      return auth;
    }),

    // Cache local persistente: é o que faz o app continuar funcionando no
    // canteiro sem sinal e sincronizar sozinho quando a conexão volta.
    provideFirestore(() => {
      const firestore = initializeFirestore(getApp(), {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
        // Campos opcionais do domínio — a `nota` de uma linha de custo, por
        // exemplo — chegam como `undefined`, e o Firestore rejeita isso com um
        // erro síncrono. Aqui ausente significa ausente, não erro.
        ignoreUndefinedProperties: true,
      });
      if (usarEmuladores()) connectFirestoreEmulator(firestore, 'localhost', 8080);
      return firestore;
    }),

    provideFunctions(() => {
      const functions = getFunctions(getApp(), ambiente.regiaoFunctions);
      if (usarEmuladores()) connectFunctionsEmulator(functions, 'localhost', 5001);
      return functions;
    }),

    provideStorage(() => {
      const storage = getStorage();
      if (usarEmuladores()) connectStorageEmulator(storage, 'localhost', 9199);
      return storage;
    }),

    ...provedoresOpcionais(),

    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
