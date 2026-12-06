import type { Projeto, Resultado, Semaforo } from './tipos.js';

/**
 * Contrato do que fica gravado no banco.
 *
 * Fica no pacote de cálculo porque é a fronteira compartilhada entre o app e
 * as Cloud Functions: os dois leem e escrevem o mesmo documento, e um tipo só
 * evita que um lado grave um campo que o outro não entende.
 */

export type Papel = 'dono' | 'editor' | 'leitor';

export interface DocumentoProjeto extends Projeto {
  /** Quem tem acesso e com qual papel. */
  membros: Record<string, Papel>;
  /** Os mesmos uids em array — único formato que o Firestore consulta. */
  membrosIds: string[];
  criadoPor: string;
  /** Indicadores gravados pelas Functions. O cliente lê, nunca escreve. */
  consolidado?: Consolidado;
  consolidadoEm?: string;
  criadoEm?: string;
  atualizadoEm?: string;
}

/** Resumo gravado no projeto para listagens e relatórios não recalcularem nada. */
export interface Consolidado {
  custoTotal: number;
  custoPorM2: number;
  precoVenda: number;
  lucroLiquido: number;
  margemLiquida: number;
  roiAnualizado: number;
  precoEquilibrio: number | null;
  precoAlvo: number | null;
  tetoDoTerreno: number | null;
  picoDeCaixa: number;
  paybackMeses: number | null;
  prazoTotalMeses: number;
  semaforo: Semaforo;
  veredito: string;
  pctEstimado: number;
  avancoFisico: number;
  avancoFinanceiro: number;
  etapasEstouradas: string[];
  calculadoEm: string;
}

export function montarConsolidado(r: Resultado): Consolidado {
  const orcado = r.etapas.reduce((s, e) => s + e.orcadoSensibilizado, 0);
  const realizado = r.etapas.reduce((s, e) => s + e.realizado, 0);
  const fisico =
    orcado > 0
      ? r.etapas.reduce((s, e) => s + e.fisico * e.orcadoSensibilizado, 0) / orcado
      : 0;

  return {
    custoTotal: r.custoTotal,
    custoPorM2: r.custoPorM2,
    precoVenda: r.precoVenda,
    lucroLiquido: r.lucroLiquido,
    margemLiquida: r.margemLiquida,
    roiAnualizado: r.roiAnualizado,
    precoEquilibrio: r.precoEquilibrio,
    precoAlvo: r.precoAlvo,
    tetoDoTerreno: r.tetoDoTerreno,
    picoDeCaixa: r.picoDeCaixa,
    paybackMeses: r.paybackMeses,
    prazoTotalMeses: r.prazoTotalMeses,
    semaforo: r.semaforo,
    veredito: r.veredito,
    pctEstimado: r.pctEstimado,
    avancoFisico: fisico,
    avancoFinanceiro: orcado > 0 ? (realizado / orcado) * 100 : 0,
    etapasEstouradas: r.etapas.filter((e) => e.estourou).map((e) => e.id),
    calculadoEm: new Date().toISOString(),
  };
}

/** Rótulos de status em português, para a listagem e os filtros. */
export const ROTULO_STATUS: Record<Projeto['status'], string> = {
  prospeccao: 'Prospecção',
  viabilidadeAprovada: 'Viabilidade aprovada',
  emObra: 'Em obra',
  aVenda: 'À venda',
  vendido: 'Vendido',
  descartado: 'Descartado',
};

export const ROTULO_PADRAO: Record<Projeto['padrao'], string> = {
  popular: 'Popular',
  normal: 'Normal',
  alto: 'Alto',
};

export const ROTULO_PAPEL: Record<Papel, string> = {
  dono: 'Dono',
  editor: 'Editor',
  leitor: 'Leitor',
};
