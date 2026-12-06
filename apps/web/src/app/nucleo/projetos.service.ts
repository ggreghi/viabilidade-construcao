import { Injectable, Injector, computed, inject, runInInjectionContext } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  Firestore,
  collection,
  collectionData,
  deleteDoc,
  doc,
  orderBy,
  query,
  setDoc,
  where,
} from '@angular/fire/firestore';
import { type Observable, of, switchMap } from 'rxjs';
import {
  normalizarProjeto,
  novoProjeto,
  type DocumentoProjeto,
  type Projeto,
} from '@construcao/calculo';

import { AutenticacaoService } from './autenticacao.service';
import { ReferenciasService } from './referencias.service';

@Injectable({ providedIn: 'root' })
export class ProjetosService {
  private readonly firestore = inject(Firestore);
  private readonly auth = inject(AutenticacaoService);
  private readonly refs = inject(ReferenciasService);

  /**
   * Lista reativa dos projetos do usuário.
   *
   * A consulta usa `membrosIds` com array-contains porque é o único formato
   * que o Firestore indexa — e é exatamente o que a regra de segurança
   * verifica, para que a consulta e a permissão nunca discordem.
   */
  private readonly injector = inject(Injector);

  private readonly lista$: Observable<DocumentoProjeto[]> = toObservable(this.auth.uid).pipe(
    switchMap((uid) =>
      uid
        ? // `switchMap` roda fora do contexto de injeção; o AngularFire precisa
          // dele para não desestabilizar a detecção de mudanças.
          runInInjectionContext(
            this.injector,
            () =>
              collectionData(
                query(
                  collection(this.firestore, 'projetos'),
                  where('membrosIds', 'array-contains', uid),
                  orderBy('atualizadoEm', 'desc'),
                ),
                { idField: 'id' },
              ) as Observable<DocumentoProjeto[]>,
          )
        : of<DocumentoProjeto[]>([]),
    ),
  );

  readonly projetos = toSignal(this.lista$, { initialValue: [] as DocumentoProjeto[] });

  readonly ativos = computed(() =>
    this.projetos().filter((p) => p.status !== 'descartado' && p.status !== 'vendido'),
  );
  readonly vazio = computed(() => this.projetos().length === 0);

  async criar(parcial: Partial<Projeto> = {}): Promise<string> {
    const uid = this.auth.uid();
    if (!uid) throw new Error('Entre na sua conta para criar um projeto.');

    const agora = new Date().toISOString();
    const base = novoProjeto(this.refs.referencias(), parcial);
    const documento: Omit<DocumentoProjeto, 'id'> & { id?: string } = {
      ...base,
      membros: { [uid]: 'dono' },
      membrosIds: [uid],
      criadoPor: uid,
      criadoEm: agora,
      atualizadoEm: agora,
    };
    delete documento.id;

    return this.gravarNovo(documento);
  }

  /**
   * Cria o documento sem esperar o servidor.
   *
   * O id é gerado no cliente, e a promessa do `setDoc` é deliberadamente não
   * aguardada: com persistência offline ligada ela só resolve quando o
   * servidor confirma. Esperar por ela travaria o botão "Criar projeto" de
   * quem está sem sinal — e o cache local já responde pelo documento na hora,
   * então a navegação para o projeto funciona do mesmo jeito.
   */
  private gravarNovo(documento: Record<string, unknown>): string {
    const ref = doc(collection(this.firestore, 'projetos'));
    void setDoc(ref, documento).catch(() => {
      // A escrita fica na fila local do Firestore e sobe quando o sinal voltar.
    });
    return ref.id;
  }

  /** Copia um projeto para orçar um terreno novo sem começar do zero. */
  async duplicar(origem: DocumentoProjeto): Promise<string> {
    const uid = this.auth.uid();
    if (!uid) throw new Error('Entre na sua conta.');

    const limpo = normalizarProjeto(origem, '', this.refs.referencias());
    const agora = new Date().toISOString();
    const copia = {
      ...limpo,
      apelido: `${origem.apelido} (cópia)`,
      status: 'prospeccao' as const,
      // O andamento da obra não se copia: a cópia é um projeto novo.
      etapas: limpo.etapas.map((e) => ({ ...e, comprometido: 0, realizado: 0, fisico: 0 })),
      preObra: limpo.preObra.map((l) => ({ ...l, pago: 0 })),
      indiretos: limpo.indiretos.map((l) => ({ ...l, pago: 0 })),
      membros: { [uid]: 'dono' as const },
      membrosIds: [uid],
      criadoPor: uid,
      criadoEm: agora,
      atualizadoEm: agora,
    } as Record<string, unknown>;
    delete copia['id'];
    delete copia['consolidado'];
    delete copia['consolidadoEm'];

    return this.gravarNovo(copia);
  }

  async excluir(projetoId: string): Promise<void> {
    await deleteDoc(doc(this.firestore, 'projetos', projetoId));
  }

  papelNoProjeto(projeto: DocumentoProjeto | null): 'dono' | 'editor' | 'leitor' | null {
    const uid = this.auth.uid();
    if (!projeto || !uid) return null;
    return projeto.membros?.[uid] ?? null;
  }
}
