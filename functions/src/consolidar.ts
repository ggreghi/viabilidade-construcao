import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { logger } from 'firebase-functions';
import {
  calcular,
  dinheiro,
  montarConsolidado,
  pct,
  type Consolidado,
  type Resultado,
} from '@construcao/calculo';

import { carregarReferencias, normalizar, type DocumentoProjeto } from './projeto.js';
import { avisarMembros } from './alertas.js';

/** Chaves cuja alteração NÃO deve disparar um novo recálculo. */
const DERIVADAS = ['consolidado', 'consolidadoEm'];

function mudouAlgoRelevante(
  antes: Record<string, unknown> | undefined,
  depois: Record<string, unknown> | undefined,
): boolean {
  if (!antes || !depois) return true;
  const chaves = new Set([...Object.keys(antes), ...Object.keys(depois)]);
  for (const chave of chaves) {
    if (DERIVADAS.includes(chave)) continue;
    if (JSON.stringify(antes[chave]) !== JSON.stringify(depois[chave])) return true;
  }
  return false;
}

/**
 * Recalcula e grava os indicadores do projeto a cada escrita.
 *
 * O cliente já calcula tudo localmente para a tela responder na hora; esta
 * função existe para que listagens, relatórios e alertas leiam números em que
 * se pode confiar, vindos do mesmo motor, sem depender do que o cliente mandou.
 */
export const consolidarProjeto = onDocumentWritten(
  'projetos/{projetoId}',
  async (evento) => {
    const projetoId = evento.params.projetoId;
    const depois = evento.data?.after;
    if (!depois?.exists) return;

    const antes = evento.data?.before;
    if (!mudouAlgoRelevante(antes?.data(), depois.data())) return;

    const projeto = normalizar(depois.data() as Partial<DocumentoProjeto>, projetoId);
    const refs = await carregarReferencias();

    let resultado: Resultado;
    try {
      resultado = calcular(projeto, refs);
    } catch (erro) {
      logger.error('Falha ao calcular o projeto', { projetoId, erro });
      return;
    }

    const consolidado = montarConsolidado(resultado);
    await depois.ref.set(
      { consolidado, consolidadoEm: consolidado.calculadoEm },
      { merge: true },
    );

    await notificarNovidades(projetoId, projeto, antes?.data(), resultado, consolidado);
  },
);

/**
 * Avisa só o que é novo. Reavisar todo estouro em cada escrita transformaria
 * a notificação em ruído, e ruído é ignorado.
 */
async function notificarNovidades(
  projetoId: string,
  projeto: DocumentoProjeto,
  antes: Record<string, unknown> | undefined,
  resultado: Resultado,
  consolidado: Consolidado,
): Promise<void> {
  const estouradasAntes = new Set(
    ((antes?.['consolidado'] as Consolidado | undefined)?.etapasEstouradas ?? []) as string[],
  );
  const novas = resultado.etapas.filter((e) => e.estourou && !estouradasAntes.has(e.id));

  for (const etapa of novas) {
    await avisarMembros(projeto, {
      titulo: `Estouro em ${etapa.nome}`,
      corpo:
        `${projeto.apelido}: pagos ${dinheiro(etapa.realizado)} contra ` +
        `${dinheiro(etapa.orcadoSensibilizado)} orçados. Desvio de ${dinheiro(etapa.desvio)}.`,
      projetoId,
    });
  }

  const semaforoAntes = (antes?.['consolidado'] as Consolidado | undefined)?.semaforo;
  if (semaforoAntes && semaforoAntes !== 'vermelho' && consolidado.semaforo === 'vermelho') {
    await avisarMembros(projeto, {
      titulo: `${projeto.apelido} ficou vermelho`,
      corpo: `A margem caiu para ${pct(consolidado.margemLiquida)}. ${consolidado.veredito}`,
      projetoId,
    });
  }
}
