import { Injectable, Injector, inject, runInInjectionContext } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  Firestore,
  addDoc,
  collection,
  collectionData,
  deleteDoc,
  doc,
  orderBy,
  query,
  updateDoc,
} from '@angular/fire/firestore';
import { type Observable, of, switchMap } from 'rxjs';

import { ProjetoAtivoService } from './projeto-ativo.service';

/** Uma compra de material, com as cotações que você levantou. */
export interface Insumo {
  id: string;
  nome: string;
  unidade: string;
  quantidade: number;
  etapaId: string | null;
  /** Fornecedor escolhido e preço unitário fechado. */
  fornecedor: string;
  precoUnitario: number | null;
  cotacoes: Array<{ fornecedor: string; preco: number }>;
  comprado: boolean;
  criadoEm: string;
}

/** Um dia de obra. */
export interface RegistroDiario {
  id: string;
  data: string;
  etapaId: string | null;
  descricao: string;
  avanco: number | null;
  pessoas: number | null;
  clima: string;
  pendencias: string;
  criadoEm: string;
}

/**
 * Subcoleções que crescem sem limite ficam fora do documento do projeto:
 * insumos e diário de obra. O resto do projeto — etapas, pré-obra, indiretos —
 * mora no documento principal, porque é um conjunto pequeno e fixo que só faz
 * sentido lido junto.
 */
abstract class ColecaoDoProjeto<T extends { id: string }> {
  protected readonly firestore = inject(Firestore);
  protected readonly projetoAtivo = inject(ProjetoAtivoService);

  protected abstract readonly nome: string;
  protected abstract readonly ordem: string;

  private readonly injector = inject(Injector);

  private readonly lista$: Observable<T[]> = toObservable(this.projetoAtivo.projetoId).pipe(
    switchMap((projetoId) =>
      projetoId
        ? runInInjectionContext(
            this.injector,
            () =>
              collectionData(
                query(
                  collection(this.firestore, `projetos/${projetoId}/${this.nome}`),
                  orderBy(this.ordem, 'desc'),
                ),
                { idField: 'id' },
              ) as Observable<T[]>,
          )
        : of<T[]>([]),
    ),
  );

  readonly itens = toSignal(this.lista$, { initialValue: [] as T[] });

  async adicionar(dados: Omit<T, 'id'>): Promise<void> {
    const projetoId = this.projetoAtivo.projetoId();
    if (!projetoId) return;
    await addDoc(collection(this.firestore, `projetos/${projetoId}/${this.nome}`), dados);
  }

  async atualizar(id: string, dados: Partial<T>): Promise<void> {
    const projetoId = this.projetoAtivo.projetoId();
    if (!projetoId) return;
    await updateDoc(
      doc(this.firestore, `projetos/${projetoId}/${this.nome}/${id}`),
      dados as Record<string, unknown>,
    );
  }

  async remover(id: string): Promise<void> {
    const projetoId = this.projetoAtivo.projetoId();
    if (!projetoId) return;
    await deleteDoc(doc(this.firestore, `projetos/${projetoId}/${this.nome}/${id}`));
  }
}

@Injectable({ providedIn: 'root' })
export class InsumosService extends ColecaoDoProjeto<Insumo> {
  protected readonly nome = 'insumos';
  protected readonly ordem = 'criadoEm';
}

@Injectable({ providedIn: 'root' })
export class DiarioService extends ColecaoDoProjeto<RegistroDiario> {
  protected readonly nome = 'diario';
  protected readonly ordem = 'data';
}
