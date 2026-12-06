/**
 * Testes das regras de segurança do Firestore.
 *
 * Prova, contra o emulador de verdade, que o projeto de um usuário é invisível
 * para os outros, que leitor não escreve, que editor não mexe em quem tem
 * acesso, e que ninguém falseia o `consolidado`.
 *
 *   npm run test:regras
 *
 * Roda via `firebase emulators:exec`, que sobe o emulador, executa e derruba.
 */
import assert from 'node:assert/strict';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

const PROJETO = 'demo-construcao';
const ANA = 'uid-ana';
const BRUNO = 'uid-bruno';
const CARLA = 'uid-carla';
const ESTRANHO = 'uid-estranho';

let passou = 0;
let falhou = 0;

async function caso(nome, fn) {
  try {
    await fn();
    passou++;
    console.log(`  ok   ${nome}`);
  } catch (erro) {
    falhou++;
    console.error(`  FALHA ${nome}`);
    console.error(`        ${erro.message}`);
  }
}

const projetoBase = (dono, outros = {}) => ({
  apelido: 'Casa de teste',
  status: 'prospeccao',
  criadoPor: dono,
  membros: { [dono]: 'dono', ...outros },
  membrosIds: [dono, ...Object.keys(outros)],
  atualizadoEm: new Date().toISOString(),
});

const ambiente = await initializeTestEnvironment({
  projectId: PROJETO,
  firestore: { host: '127.0.0.1', port: 8080 },
});

console.log('\nRegras do Firestore\n');

// Semeia sem passar pelas regras.
await ambiente.withSecurityRulesDisabled(async (contexto) => {
  const db = contexto.firestore();
  await setDoc(doc(db, 'projetos/p-ana'), projetoBase(ANA, { [BRUNO]: 'editor', [CARLA]: 'leitor' }));
  await setDoc(doc(db, 'projetos/p-ana/diario/d1'), { descricao: 'dia 1' });
  await setDoc(doc(db, 'projetos/p-estranho'), projetoBase(ESTRANHO));
  await setDoc(doc(db, 'referencias/vigente'), { pctItbi: 2 });
  await setDoc(doc(db, 'snapshots/p-ana/meses/202612'), { margemLiquida: 20 });
});

const comoAna = ambiente.authenticatedContext(ANA).firestore();
const comoBruno = ambiente.authenticatedContext(BRUNO).firestore();
const comoCarla = ambiente.authenticatedContext(CARLA).firestore();
const comoEstranho = ambiente.authenticatedContext(ESTRANHO).firestore();
const deslogado = ambiente.unauthenticatedContext().firestore();

await caso('dono lê o próprio projeto', () =>
  assertSucceeds(getDoc(doc(comoAna, 'projetos/p-ana'))),
);

await caso('dono altera o próprio projeto', () =>
  assertSucceeds(updateDoc(doc(comoAna, 'projetos/p-ana'), { apelido: 'Novo nome' })),
);

await caso('editor altera o projeto', () =>
  assertSucceeds(updateDoc(doc(comoBruno, 'projetos/p-ana'), { apelido: 'Nome do editor' })),
);

await caso('leitor lê, mas não escreve', async () => {
  await assertSucceeds(getDoc(doc(comoCarla, 'projetos/p-ana')));
  await assertFails(updateDoc(doc(comoCarla, 'projetos/p-ana'), { apelido: 'nope' }));
});

await caso('estranho NÃO lê o projeto de outra pessoa', () =>
  assertFails(getDoc(doc(comoEstranho, 'projetos/p-ana'))),
);

await caso('estranho NÃO escreve no projeto de outra pessoa', () =>
  assertFails(updateDoc(doc(comoEstranho, 'projetos/p-ana'), { apelido: 'invadido' })),
);

await caso('deslogado não lê nada', () =>
  assertFails(getDoc(doc(deslogado, 'projetos/p-ana'))),
);

await caso('editor NÃO altera a lista de membros', () =>
  assertFails(
    updateDoc(doc(comoBruno, 'projetos/p-ana'), {
      membros: { [ANA]: 'dono', [BRUNO]: 'dono' },
      membrosIds: [ANA, BRUNO],
    }),
  ),
);

await caso('ninguém falseia o consolidado pelo cliente', () =>
  assertFails(
    updateDoc(doc(comoAna, 'projetos/p-ana'), { consolidado: { margemLiquida: 99 } }),
  ),
);

await caso('editor acessa as subcoleções', async () => {
  await assertSucceeds(getDoc(doc(comoBruno, 'projetos/p-ana/diario/d1')));
  await assertSucceeds(setDoc(doc(comoBruno, 'projetos/p-ana/diario/d2'), { descricao: 'dia 2' }));
});

await caso('leitor NÃO escreve nas subcoleções', () =>
  assertFails(setDoc(doc(comoCarla, 'projetos/p-ana/diario/d3'), { descricao: 'nope' })),
);

await caso('estranho NÃO acessa as subcoleções', () =>
  assertFails(getDoc(doc(comoEstranho, 'projetos/p-ana/diario/d1'))),
);

await caso('criar projeto exige ser o dono e o criador', async () => {
  await assertSucceeds(setDoc(doc(comoAna, 'projetos/p-nova'), projetoBase(ANA)));
  await assertFails(setDoc(doc(comoBruno, 'projetos/p-forjada'), projetoBase(ANA)));
});

await caso('membrosIds precisa bater com membros', () =>
  assertFails(
    setDoc(doc(comoAna, 'projetos/p-incoerente'), {
      ...projetoBase(ANA),
      membrosIds: [ANA, BRUNO],
    }),
  ),
);

await caso('só o dono exclui o projeto', async () => {
  await assertFails(deleteDoc(doc(comoBruno, 'projetos/p-ana')));
  await assertSucceeds(deleteDoc(doc(comoAna, 'projetos/p-nova')));
});

await caso('snapshots são somente leitura para membros', async () => {
  await assertSucceeds(getDoc(doc(comoAna, 'snapshots/p-ana/meses/202612')));
  await assertFails(setDoc(doc(comoAna, 'snapshots/p-ana/meses/202612'), { margemLiquida: 99 }));
  await assertFails(getDoc(doc(comoEstranho, 'snapshots/p-ana/meses/202612')));
});

await caso('referências: todo autenticado lê, ninguém escreve', async () => {
  await assertSucceeds(getDoc(doc(comoEstranho, 'referencias/vigente')));
  await assertFails(setDoc(doc(comoAna, 'referencias/vigente'), { pctItbi: 9 }));
});

await caso('perfil do usuário é privado', async () => {
  await assertSucceeds(setDoc(doc(comoAna, `usuarios/${ANA}`), { nome: 'Ana' }));
  await assertFails(getDoc(doc(comoBruno, `usuarios/${ANA}`)));
});

await ambiente.cleanup();

console.log(`\n${passou} passaram, ${falhou} falharam\n`);
process.exit(falhou > 0 ? 1 : 0);
