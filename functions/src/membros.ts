import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue } from 'firebase-admin/firestore';

import { db } from './firebase.js';
import { carregarProjeto, papelDe } from './projeto.js';

type Papel = 'editor' | 'leitor';

/**
 * Convida alguém para o projeto pelo e-mail.
 *
 * Precisa ser uma Function: o cliente não tem como descobrir o uid de outra
 * pessoa a partir do e-mail, e as regras do Firestore só deixam o dono mexer
 * na lista de membros. É assim que se mostra a obra ao sócio, ao engenheiro ou
 * ao contador sem entregar o controle do projeto.
 */
export const convidarMembro = onCall<{ projetoId: string; email: string; papel: Papel }>(
  { cors: true },
  async (req) => {
    const uid = req.auth?.uid;
    if (!uid) throw new HttpsError('unauthenticated', 'Entre na sua conta.');

    const { projetoId, email, papel } = req.data ?? {};
    if (!projetoId || !email) throw new HttpsError('invalid-argument', 'Informe o projeto e o e-mail.');
    if (papel !== 'editor' && papel !== 'leitor') {
      throw new HttpsError('invalid-argument', 'O papel deve ser "editor" ou "leitor".');
    }

    const projeto = await carregarProjeto(projetoId);
    if (!projeto) throw new HttpsError('not-found', 'Projeto não encontrado.');
    if (papelDe(projeto, uid) !== 'dono') {
      throw new HttpsError('permission-denied', 'Só o dono do projeto pode convidar.');
    }

    let convidado;
    try {
      convidado = await getAuth().getUserByEmail(email.trim().toLowerCase());
    } catch {
      throw new HttpsError(
        'not-found',
        'Não existe conta com esse e-mail ainda. Peça para a pessoa entrar uma vez no app e tente de novo.',
      );
    }

    if (convidado.uid === uid) {
      throw new HttpsError('failed-precondition', 'Você já é o dono deste projeto.');
    }

    await db.doc(`projetos/${projetoId}`).update({
      [`membros.${convidado.uid}`]: papel,
      membrosIds: FieldValue.arrayUnion(convidado.uid),
      atualizadoEm: new Date().toISOString(),
    });

    return { uid: convidado.uid, nome: convidado.displayName ?? convidado.email, papel };
  },
);

export const removerMembro = onCall<{ projetoId: string; uid: string }>(
  { cors: true },
  async (req) => {
    const solicitante = req.auth?.uid;
    if (!solicitante) throw new HttpsError('unauthenticated', 'Entre na sua conta.');

    const { projetoId, uid: alvo } = req.data ?? {};
    if (!projetoId || !alvo) throw new HttpsError('invalid-argument', 'Informe o projeto e o membro.');

    const projeto = await carregarProjeto(projetoId);
    if (!projeto) throw new HttpsError('not-found', 'Projeto não encontrado.');
    if (papelDe(projeto, solicitante) !== 'dono') {
      throw new HttpsError('permission-denied', 'Só o dono do projeto pode remover membros.');
    }
    if (papelDe(projeto, alvo) === 'dono') {
      throw new HttpsError('failed-precondition', 'O dono não pode ser removido do próprio projeto.');
    }

    await db.doc(`projetos/${projetoId}`).update({
      [`membros.${alvo}`]: FieldValue.delete(),
      membrosIds: FieldValue.arrayRemove(alvo),
      atualizadoEm: new Date().toISOString(),
    });

    return { removido: alvo };
  },
);

/** Guarda o token de push do aparelho para os alertas de estouro e de caixa. */
export const registrarToken = onCall<{ token: string }>({ cors: true }, async (req) => {
  const uid = req.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Entre na sua conta.');

  const token = req.data?.token;
  if (!token) throw new HttpsError('invalid-argument', 'Token ausente.');

  await db.doc(`usuarios/${uid}`).set(
    {
      email: req.auth?.token.email ?? null,
      nome: req.auth?.token.name ?? null,
      tokensFcm: FieldValue.arrayUnion(token),
    },
    { merge: true },
  );

  return { ok: true };
});
