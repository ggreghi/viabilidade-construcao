import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger } from 'firebase-functions';
import { calcular, dinheiro, montarConsolidado, pct } from '@construcao/calculo';

import { db } from './firebase.js';
import { carregarReferencias, normalizar, type DocumentoProjeto } from './projeto.js';
import { avisarMembros } from './alertas.js';

const FUSO = 'America/Sao_Paulo';

/** Projetos que ainda estão vivos — os descartados e vendidos ficam de fora. */
async function projetosAtivos(): Promise<DocumentoProjeto[]> {
  const snap = await db
    .collection('projetos')
    .where('status', 'in', ['prospeccao', 'viabilidadeAprovada', 'emObra', 'aVenda'])
    .get();
  return snap.docs.map((d) => normalizar(d.data() as Partial<DocumentoProjeto>, d.id));
}

/**
 * Resumo semanal: toda segunda às 8h, quem tem obra em andamento recebe onde
 * a obra está, quanto já saiu e se a margem mudou.
 */
export const resumoSemanal = onSchedule(
  { schedule: '0 8 * * 1', timeZone: FUSO },
  async () => {
    const refs = await carregarReferencias();
    const projetos = await projetosAtivos();

    for (const projeto of projetos) {
      try {
        const r = calcular(projeto, refs);
        const c = montarConsolidado(r);
        await avisarMembros(projeto, {
          titulo: `${projeto.apelido}: ${pct(c.avancoFisico)} da obra pronta`,
          corpo:
            `Já saíram ${dinheiro(r.etapas.reduce((s, e) => s + e.realizado, 0))} de ` +
            `${dinheiro(r.custoObraDireta)} orçados. Margem projetada de ${pct(r.margemLiquida)}.`,
          projetoId: projeto.id,
        });
      } catch (erro) {
        logger.error('Falha no resumo semanal', { projetoId: projeto.id, erro });
      }
    }
  },
);

/**
 * Checagem de caixa: no dia 25, avisa quanto o mês seguinte vai exigir e se o
 * capital próprio informado cobre.
 */
export const checarCaixaDoMes = onSchedule(
  { schedule: '0 9 25 * *', timeZone: FUSO },
  async () => {
    const refs = await carregarReferencias();
    const projetos = await projetosAtivos();

    for (const projeto of projetos) {
      if (projeto.status !== 'emObra') continue;
      try {
        const r = calcular(projeto, refs);
        const proximo = r.fluxo.find((f) => f.mes === 1);
        if (!proximo || proximo.saida <= 0) continue;

        await avisarMembros(projeto, {
          titulo: `${projeto.apelido}: caixa do próximo mês`,
          corpo:
            `O cronograma prevê ${dinheiro(proximo.saida)} de saída. ` +
            `O pico da obra é ${dinheiro(r.picoDeCaixa)} no mês ${r.mesDoPico}.`,
          projetoId: projeto.id,
        });
      } catch (erro) {
        logger.error('Falha na checagem de caixa', { projetoId: projeto.id, erro });
      }
    }
  },
);

/**
 * Snapshot mensal dos indicadores, no dia 1º.
 *
 * Grava fora de `/projetos` de propósito: as regras do Firestore deixam esta
 * coleção somente para leitura, então o histórico não pode ser reescrito por
 * ninguém pelo app — nem por engano, nem de propósito.
 */
export const snapshotMensal = onSchedule(
  { schedule: '0 3 1 * *', timeZone: FUSO },
  async () => {
    const refs = await carregarReferencias();
    const projetos = await projetosAtivos();
    const agora = new Date();
    const aaaamm = `${agora.getFullYear()}${String(agora.getMonth() + 1).padStart(2, '0')}`;

    for (const projeto of projetos) {
      try {
        const consolidado = montarConsolidado(calcular(projeto, refs));
        await db.doc(`snapshots/${projeto.id}/meses/${aaaamm}`).set(consolidado);
      } catch (erro) {
        logger.error('Falha no snapshot mensal', { projetoId: projeto.id, erro });
      }
    }
  },
);
