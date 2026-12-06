import { Injectable, computed, effect, signal } from '@angular/core';

export type Tema = 'sistema' | 'claro' | 'escuro';

const CHAVE = 'tema';

/** Tema claro, escuro ou seguindo o sistema. A escolha fica salva no aparelho. */
@Injectable({ providedIn: 'root' })
export class TemaService {
  readonly tema = signal<Tema>(this.lerSalvo());

  readonly icone = computed(() => {
    switch (this.tema()) {
      case 'claro':
        return 'light_mode';
      case 'escuro':
        return 'dark_mode';
      default:
        return 'brightness_auto';
    }
  });

  readonly rotulo = computed(() => {
    switch (this.tema()) {
      case 'claro':
        return 'Tema claro';
      case 'escuro':
        return 'Tema escuro';
      default:
        return 'Tema do sistema';
    }
  });

  constructor() {
    effect(() => {
      const tema = this.tema();
      if (typeof document === 'undefined') return;
      if (tema === 'sistema') {
        document.documentElement.removeAttribute('data-tema');
      } else {
        document.documentElement.setAttribute('data-tema', tema);
      }
      try {
        localStorage.setItem(CHAVE, tema);
      } catch {
        /* navegador sem armazenamento: vale só para a sessão */
      }
    });
  }

  alternar(): void {
    const ordem: Tema[] = ['sistema', 'claro', 'escuro'];
    const proximo = ordem[(ordem.indexOf(this.tema()) + 1) % ordem.length]!;
    this.tema.set(proximo);
  }

  private lerSalvo(): Tema {
    try {
      const salvo = localStorage.getItem(CHAVE);
      if (salvo === 'claro' || salvo === 'escuro' || salvo === 'sistema') return salvo;
    } catch {
      /* ignora */
    }
    return 'sistema';
  }
}
