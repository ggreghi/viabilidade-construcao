import { logger } from 'firebase-functions';
import { FieldValue } from 'firebase-admin/firestore';

import { db, messaging } from './firebase.js';
import type { DocumentoProjeto } from './projeto.js';

export interface Aviso {
  titulo: string;
  corpo: string;
  projetoId: string;
}

/**
 * Envia um aviso por FCM para todos os membros do projeto.
 *
 * Tokens inválidos são removidos do perfil: sem isso a lista de tokens só
 * cresce, e com ela o custo e a latência de cada envio.
 */
export async function avisarMembros(
  projeto: DocumentoProjeto,
  aviso: Aviso,
): Promise<void> {
  const uids = projeto.membrosIds ?? [];
  if (uids.length === 0) return;

  const perfis = await db.getAll(...uids.map((uid) => db.doc(`usuarios/${uid}`)));

  const porToken = new Map<string, string>();
  for (const perfil of perfis) {
    const tokens = (perfil.get('tokensFcm') as string[] | undefined) ?? [];
    for (const token of tokens) porToken.set(token, perfil.id);
  }
  if (porToken.size === 0) return;

  const tokens = [...porToken.keys()];
  try {
    const resposta = await messaging.sendEachForMulticast({
      tokens,
      notification: { title: aviso.titulo, body: aviso.corpo },
      data: { projetoId: aviso.projetoId },
      webpush: {
        fcmOptions: { link: `/projeto/${aviso.projetoId}` },
      },
    });

    const invalidos = new Map<string, string[]>();
    resposta.responses.forEach((r, i) => {
      if (r.success) return;
      const codigo = r.error?.code ?? '';
      if (
        codigo === 'messaging/registration-token-not-registered' ||
        codigo === 'messaging/invalid-registration-token' ||
        codigo === 'messaging/invalid-argument'
      ) {
        const token = tokens[i]!;
        const uid = porToken.get(token)!;
        invalidos.set(uid, [...(invalidos.get(uid) ?? []), token]);
      }
    });

    await Promise.all(
      [...invalidos].map(([uid, mortos]) =>
        db.doc(`usuarios/${uid}`).set(
          { tokensFcm: FieldValue.arrayRemove(...mortos) },
          { merge: true },
        ),
      ),
    );
  } catch (erro) {
    logger.error('Falha ao enviar aviso', { aviso, erro });
  }
}
