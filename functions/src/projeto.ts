import {
  REFERENCIAS_PADRAO,
  mesclarReferencias,
  normalizarProjeto,
  type Projeto,
  type Referencias,
} from '@construcao/calculo';

import { db } from './firebase.js';

export type { DocumentoProjeto, Papel } from '@construcao/calculo';
import type { DocumentoProjeto, Papel } from '@construcao/calculo';

/**
 * O projeto inteiro mora em um único documento, com as etapas, o checklist de
 * pré-obra e os indiretos como arrays dentro dele.
 *
 * Isso é uma decisão deliberada: são conjuntos pequenos e de tamanho fixo, que
 * só fazem sentido lidos juntos. Em documento único a leitura é uma só, a
 * escrita é atômica e o recálculo na tela é instantâneo. As coleções que
 * crescem sem limite — lançamentos, insumos, cotações e diário — essas sim
 * ficam em subcoleções.
 */
export async function carregarProjeto(projetoId: string): Promise<DocumentoProjeto | null> {
  const snap = await db.doc(`projetos/${projetoId}`).get();
  if (!snap.exists) return null;
  return normalizar(snap.data() as Partial<DocumentoProjeto>, projetoId);
}

/**
 * Preenche o que faltar com a estrutura padrão, reusando a mesma normalização
 * do app web — o servidor e a tela nunca interpretam o documento de formas
 * diferentes.
 */
export function normalizar(
  dados: Partial<DocumentoProjeto>,
  projetoId: string,
): DocumentoProjeto {
  return {
    ...normalizarProjeto(dados as Partial<Projeto>, projetoId, REFERENCIAS_PADRAO),
    membros: dados.membros ?? {},
    membrosIds: dados.membrosIds ?? [],
    criadoPor: dados.criadoPor ?? '',
    ...(dados.consolidado ? { consolidado: dados.consolidado } : {}),
    ...(dados.consolidadoEm ? { consolidadoEm: dados.consolidadoEm } : {}),
  };
}

/**
 * Referências de mercado vigentes. Vêm do Firestore (espelho do Remote
 * Config, atualizado pelo console) e caem no padrão embutido se não houver
 * documento — o servidor nunca fica sem referência para calcular.
 */
export async function carregarReferencias(): Promise<Referencias> {
  try {
    const snap = await db.doc('referencias/vigente').get();
    if (!snap.exists) return REFERENCIAS_PADRAO;
    return mesclarReferencias(snap.data() as Partial<Referencias>);
  } catch {
    return REFERENCIAS_PADRAO;
  }
}

export function papelDe(projeto: DocumentoProjeto, uid: string | undefined): Papel | null {
  if (!uid) return null;
  return projeto.membros?.[uid] ?? null;
}
