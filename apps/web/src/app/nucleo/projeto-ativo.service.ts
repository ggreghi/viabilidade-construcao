import {
  Injectable,
  Injector,
  computed,
  effect,
  inject,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { Firestore, doc, docData, updateDoc } from '@angular/fire/firestore';
import {
  SEM_SENSIBILIDADE,
  calcular,
  montarCenarios,
  normalizarProjeto,
  regimesDoProjeto,
  type DocumentoProjeto,
  type Papel,
  type Referencias,
  type Resultado,
  type Sensibilidade,
} from '@construcao/calculo';

import { AutenticacaoService } from './autenticacao.service';
import { ReferenciasService } from './referencias.service';

/** Intervalo entre a última tecla e a gravação no banco. */
const ESPERA_SALVAMENTO = 700;

function normalizarDocumento(
  dados: Partial<DocumentoProjeto> | undefined,
  id: string,
  refs: Referencias,
): DocumentoProjeto {
  return {
    ...normalizarProjeto(dados, id, refs),
    membros: dados?.membros ?? {},
    membrosIds: dados?.membrosIds ?? [],
    criadoPor: dados?.criadoPor ?? '',
    consolidado: dados?.consolidado,
    consolidadoEm: dados?.consolidadoEm,
    criadoEm: dados?.criadoEm,
    atualizadoEm: dados?.atualizadoEm,
  };
}

/**
 * O projeto que está aberto na tela.
 *
 * Arquitetura da reatividade: a tela edita um rascunho local em signal, e
 * `resultado` é um `computed` sobre ele. Por isso o recálculo é instantâneo e
 * não existe botão "calcular" — mexer em qualquer campo já atualiza o semáforo,
 * a margem e o fluxo de caixa. A gravação no Firestore é separada e com atraso,
 * para digitar não virar uma escrita por tecla.
 */
@Injectable({ providedIn: 'root' })
export class ProjetoAtivoService {
  private readonly firestore = inject(Firestore);
  private readonly refs = inject(ReferenciasService);
  private readonly auth = inject(AutenticacaoService);
  private readonly injector = inject(Injector);

  readonly projetoId = signal<string | null>(null);

  private readonly rascunho = signal<DocumentoProjeto | null>(null);
  readonly projeto = this.rascunho.asReadonly();

  readonly carregando = signal(false);
  readonly naoEncontrado = signal(false);
  readonly salvando = signal(false);
  readonly erroSalvamento = signal<string | null>(null);

  readonly sensibilidade = signal<Sensibilidade>(SEM_SENSIBILIDADE);

  /** O cálculo completo. Derivado, nunca armazenado. */
  readonly resultado = computed<Resultado | null>(() => {
    const p = this.rascunho();
    if (!p) return null;
    return calcular(p, this.refs.referencias(), this.sensibilidade());
  });

  readonly cenarios = computed(() => {
    const p = this.rascunho();
    return p ? montarCenarios(p, this.refs.referencias()) : [];
  });

  readonly regimes = computed(() => {
    const p = this.rascunho();
    return p ? regimesDoProjeto(p, this.refs.referencias(), this.sensibilidade()) : [];
  });

  readonly papel = computed<Papel | null>(() => {
    const p = this.rascunho();
    const uid = this.auth.uid();
    if (!p || !uid) return null;
    return p.membros?.[uid] ?? null;
  });

  readonly podeEditar = computed(() => {
    const papel = this.papel();
    return papel === 'dono' || papel === 'editor';
  });

  readonly somenteLeitura = computed(() => !!this.rascunho() && !this.podeEditar());

  private temporizador: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect((aoLimpar) => {
      const id = this.projetoId();
      const refs = this.refs.referencias();

      this.naoEncontrado.set(false);
      if (!id) {
        this.rascunho.set(null);
        return;
      }

      this.carregando.set(true);
      // `effect` roda fora do contexto de injeção, e o AngularFire precisa dele
      // para manter a detecção de mudanças estável.
      const fonte$ = runInInjectionContext(this.injector, () =>
        docData(doc(this.firestore, 'projetos', id), { idField: 'id' }),
      );
      const assinatura = fonte$.subscribe({
        next: (dados) => {
          this.carregando.set(false);
          if (!dados) {
            this.naoEncontrado.set(true);
            this.rascunho.set(null);
            return;
          }
          this.aplicarRemoto(
            normalizarDocumento(dados as Partial<DocumentoProjeto>, id, refs),
          );
        },
        error: () => {
          this.carregando.set(false);
          this.naoEncontrado.set(true);
        },
      });

      aoLimpar(() => assinatura.unsubscribe());
    });
  }

  abrir(projetoId: string): void {
    if (this.projetoId() === projetoId) return;
    this.descartarSalvamentoPendente();
    this.sensibilidade.set(SEM_SENSIBILIDADE);
    this.rascunho.set(null);
    this.projetoId.set(projetoId);
  }

  fechar(): void {
    void this.salvarAgora();
    this.projetoId.set(null);
    this.rascunho.set(null);
  }

  /**
   * Aplica uma mudança no projeto e agenda a gravação.
   *
   * `mutacao` recebe uma cópia profunda: nada do estado anterior é alterado no
   * lugar, para o `computed` do resultado sempre ver um objeto novo.
   */
  alterar(mutacao: (projeto: DocumentoProjeto) => void): void {
    const atual = this.rascunho();
    if (!atual || !this.podeEditar()) return;

    const copia = structuredClone(atual) as DocumentoProjeto;
    mutacao(copia);
    copia.atualizadoEm = new Date().toISOString();
    this.rascunho.set(copia);
    this.agendarSalvamento();
  }

  definirSensibilidade(parcial: Partial<Sensibilidade>): void {
    this.sensibilidade.update((s) => ({ ...s, ...parcial }));
  }

  zerarSensibilidade(): void {
    this.sensibilidade.set(SEM_SENSIBILIDADE);
  }

  /**
   * Só aceita o que vem do servidor quando é realmente mais novo do que o
   * rascunho. Sem isso, o eco da nossa própria gravação sobrescreveria o que o
   * usuário está digitando. O consolidado é exceção: vem das Functions e não
   * existe localmente, então entra sempre.
   */
  private aplicarRemoto(vindo: DocumentoProjeto): void {
    const atual = this.rascunho();
    const maisNovo = (vindo.atualizadoEm ?? '') > (atual?.atualizadoEm ?? '');

    if (!atual || atual.id !== vindo.id || maisNovo) {
      this.rascunho.set(vindo);
      return;
    }

    if (vindo.consolidadoEm && vindo.consolidadoEm !== atual.consolidadoEm) {
      this.rascunho.set({
        ...atual,
        consolidado: vindo.consolidado,
        consolidadoEm: vindo.consolidadoEm,
      });
    }
  }

  private agendarSalvamento(): void {
    this.salvando.set(true);
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => void this.salvarAgora(), ESPERA_SALVAMENTO);
  }

  private descartarSalvamentoPendente(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = null;
    this.salvando.set(false);
  }

  /** Grava já. Chamada ao sair da tela, para não perder a última tecla. */
  async salvarAgora(): Promise<void> {
    if (this.temporizador) {
      clearTimeout(this.temporizador);
      this.temporizador = null;
    }
    const p = this.rascunho();
    if (!p || !p.id || !this.podeEditar()) {
      this.salvando.set(false);
      return;
    }

    // `consolidado`, `membros` e `criadoPor` nunca saem do cliente: o primeiro
    // é das Functions, os outros dois têm função dedicada e regra própria.
    const {
      id,
      consolidado: _consolidado,
      consolidadoEm: _consolidadoEm,
      membros: _membros,
      membrosIds: _membrosIds,
      criadoPor: _criadoPor,
      criadoEm: _criadoEm,
      ...conteudo
    } = p;

    this.erroSalvamento.set(null);

    // A promessa do `updateDoc` só resolve quando o servidor confirma; offline
    // ela nunca resolve. Como o cache local do Firestore já aplicou a
    // alteração, consideramos salvo assim que a escrita entra na fila — quem
    // avisa que ainda falta subir é o indicador de sincronização na barra.
    void updateDoc(doc(this.firestore, 'projetos', id), {
      ...conteudo,
      atualizadoEm: p.atualizadoEm ?? new Date().toISOString(),
    }).catch((erro: unknown) => {
      if ((erro as { code?: string })?.code === 'permission-denied') {
        this.erroSalvamento.set('Você não tem permissão para alterar este projeto.');
      }
    });

    this.salvando.set(false);
  }
}
