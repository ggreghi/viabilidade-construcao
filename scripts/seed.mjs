/**
 * Carrega dados de exemplo no Emulator Suite.
 *
 * Cria um usuário, dois projetos com perfis bem diferentes — um que fecha e
 * outro que não fecha — e alguns registros de obra. Serve para abrir o app e
 * ver todas as telas com conteúdo real, sem ter que digitar nada.
 *
 *   npm run emuladores          (em um terminal)
 *   npm run seed                (em outro)
 */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

import {
  REFERENCIAS_PADRAO,
  calcular,
  montarConsolidado,
  novoProjeto,
} from '../packages/calculo/dist/index.js';

const PROJETO = process.env.GCLOUD_PROJECT ?? 'demo-construcao';
process.env.FIRESTORE_EMULATOR_HOST ??= 'localhost:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= 'localhost:9099';

initializeApp({ projectId: PROJETO });
const db = getFirestore();
// Mesmo ajuste do app (app.config.ts): campos opcionais do domínio, como a
// `nota` de uma linha de custo, chegam como `undefined`. Ausente é ausente.
db.settings({ ignoreUndefinedProperties: true });
const auth = getAuth();

const EMAIL = 'voce@exemplo.com';
const SENHA = 'construir123';

async function garantirUsuario() {
  try {
    return await auth.getUserByEmail(EMAIL);
  } catch {
    return auth.createUser({
      email: EMAIL,
      password: SENHA,
      displayName: 'Construtor de Exemplo',
    });
  }
}

function montar(uid, parcial, ajustes = () => {}) {
  const p = novoProjeto(REFERENCIAS_PADRAO, parcial);
  ajustes(p);
  const agora = new Date().toISOString();
  const { id: _id, ...conteudo } = p;
  return {
    ...conteudo,
    membros: { [uid]: 'dono' },
    membrosIds: [uid],
    criadoPor: uid,
    criadoEm: agora,
    atualizadoEm: agora,
    consolidado: montarConsolidado(calcular(p, REFERENCIAS_PADRAO)),
    consolidadoEm: agora,
  };
}

async function main() {
  const usuario = await garantirUsuario();
  const uid = usuario.uid;

  await db.doc(`usuarios/${uid}`).set(
    { email: EMAIL, nome: usuario.displayName ?? null, tokensFcm: [] },
    { merge: true },
  );

  // Projeto 1 — em obra, com avanço lançado e uma etapa estourada de propósito.
  const emObra = montar(
    uid,
    {
      apelido: 'Casa 120 m² — Jardim Aeroporto',
      status: 'emObra',
      bairro: 'Jardim Aeroporto',
      cidade: 'São Paulo',
      areaTerreno: 250,
      areaConstruida: 120,
      quartos: 3,
      banheiros: 2,
      prazoObraMeses: 12,
      prazoVendaMeses: 6,
      capitalProprio: 700_000,
    },
    (p) => {
      p.terreno.preco = 180_000;
      p.venda.precoMercadoM2 = 8_500;
      p.venda.regime = 'presumido';
      const avancos = [
        ['preliminares', 100],
        ['fundacao', 100],
        ['estrutura', 80],
        ['alvenaria', 45],
      ];
      for (const [id, fisico] of avancos) {
        const e = p.etapas.find((x) => x.id === id);
        if (!e) continue;
        const orcado = 120 * REFERENCIAS_PADRAO.custoM2Padrao.normal * (e.pct / 100);
        e.fisico = fisico;
        e.realizado = Math.round(orcado * (fisico / 100));
      }
      // Fundação com 18% de estouro — para o alerta aparecer na tela.
      const fundacao = p.etapas.find((x) => x.id === 'fundacao');
      if (fundacao) fundacao.realizado = Math.round(fundacao.realizado * 1.18);
    },
  );

  // Projeto 2 — prospecção de terreno, em modo "quanto posso pagar".
  const prospeccao = montar(
    uid,
    {
      apelido: 'Sobrado 160 m² — Vila Mariana',
      status: 'prospeccao',
      bairro: 'Vila Mariana',
      cidade: 'São Paulo',
      areaTerreno: 200,
      areaConstruida: 160,
      pavimentos: 2,
      quartos: 3,
      banheiros: 3,
      padrao: 'alto',
      terrenoProcurando: true,
      capitalProprio: 900_000,
    },
    (p) => {
      p.venda.precoMercadoM2 = 11_500;
      p.venda.margemDesejada = 22;
      p.venda.regime = 'pf';
    },
  );

  const refEmObra = await db.collection('projetos').add(emObra);
  const refProspeccao = await db.collection('projetos').add(prospeccao);

  await refEmObra.collection('diario').add({
    data: new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10),
    etapaId: 'estrutura',
    descricao: 'Concretagem da laje do pavimento térreo, 14 m³. Bomba chegou às 7h.',
    avanco: 80,
    pessoas: 6,
    clima: 'bom',
    pendencias: 'Combinar com o fornecedor a entrega do vergalhão 10 mm para quinta.',
    criadoEm: new Date().toISOString(),
  });

  await refEmObra.collection('insumos').add({
    nome: 'Porcelanato 60x60 acetinado',
    unidade: 'm²',
    quantidade: 145,
    etapaId: 'pisos',
    fornecedor: 'Depósito Central',
    precoUnitario: 62,
    cotacoes: [
      { fornecedor: 'Depósito Central', preco: 62 },
      { fornecedor: 'Casa do Piso', preco: 71 },
      { fornecedor: 'Mega Materiais', preco: 68.5 },
    ],
    comprado: false,
    criadoEm: new Date().toISOString(),
  });

  await db.doc('referencias/vigente').set(REFERENCIAS_PADRAO);

  console.log('Dados de exemplo carregados.');
  console.log(`  Entre com: ${EMAIL} / ${SENHA}`);
  console.log(`  Projeto em obra:    ${refEmObra.id}`);
  console.log(`  Projeto prospecção: ${refProspeccao.id}`);
}

main().catch((erro) => {
  console.error('Falha ao carregar os dados de exemplo:', erro);
  process.exit(1);
});
