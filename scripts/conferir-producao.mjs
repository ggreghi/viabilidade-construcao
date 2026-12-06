/**
 * Verificação das Security Rules PUBLICADAS, contra o projeto de verdade.
 *
 * Confirma o que mais importa checar depois de todo deploy: que o banco não
 * ficou aberto. Um Firestore em modo de teste, ou uma regra publicada pela
 * metade, deixa qualquer pessoa da internet ler e escrever tudo — e nada no
 * app avisa, porque para quem está logado continua funcionando igual.
 *
 * Não cria conta nem escreve nada: só o provedor Google está ativo, e OAuth
 * não roda sem navegador. Por isso o teste cobre o caminho anônimo, que é
 * exatamente o que um estranho teria em mãos.
 *
 *   npm run conferir:producao
 */
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, collection, getDocs } from 'firebase/firestore';

const config = {
  apiKey: 'AIzaSyAtwzGH7QAYbKiw5PJEQl7to7kfgryP_0g',
  authDomain: 'viabilidade-obra-bf366.firebaseapp.com',
  projectId: 'viabilidade-obra-bf366',
  storageBucket: 'viabilidade-obra-bf366.firebasestorage.app',
  messagingSenderId: '24798561749',
  appId: '1:24798561749:web:1cc65f970aafbde5f1e95c',
};

const db = getFirestore(initializeApp(config));

let passou = 0;
let falhou = 0;

async function deveSerBloqueado(nome, operacao) {
  try {
    await operacao();
    falhou++;
    console.error(`  ABERTO  ${nome}`);
    console.error('          a operação passou sem autenticação — as regras não estão valendo');
  } catch (erro) {
    const codigo = erro?.code ?? '';
    if (codigo === 'permission-denied' || /insufficient permissions/i.test(erro?.message ?? '')) {
      passou++;
      console.log(`  ok      ${nome}`);
    } else {
      falhou++;
      console.error(`  ERRO    ${nome}`);
      console.error(`          esperava permission-denied, veio: ${codigo || erro?.message}`);
    }
  }
}

console.log('\nSecurity Rules em produção — viabilidade-obra-bf366');
console.log('Testando como visitante anônimo, que é o que um estranho tem.\n');

await deveSerBloqueado('anônimo não lê um projeto', () =>
  getDoc(doc(db, 'projetos/qualquer-projeto')),
);

await deveSerBloqueado('anônimo não lista a coleção de projetos', () =>
  getDocs(collection(db, 'projetos')),
);

await deveSerBloqueado('anônimo não cria projeto', () =>
  setDoc(doc(db, 'projetos/invasao'), { apelido: 'invasão' }),
);

await deveSerBloqueado('anônimo não lê subcoleção de projeto', () =>
  getDoc(doc(db, 'projetos/qualquer-projeto/diario/d1')),
);

await deveSerBloqueado('anônimo não lê perfil de usuário', () =>
  getDoc(doc(db, 'usuarios/qualquer-uid')),
);

await deveSerBloqueado('anônimo não lê as referências de mercado', () =>
  getDoc(doc(db, 'referencias/vigente')),
);

await deveSerBloqueado('anônimo não escreve nas referências', () =>
  setDoc(doc(db, 'referencias/vigente'), { pctItbi: 99 }),
);

await deveSerBloqueado('anônimo não lê snapshots', () =>
  getDoc(doc(db, 'snapshots/qualquer-projeto/meses/202612')),
);

await deveSerBloqueado('anônimo não alcança coleção inexistente', () =>
  getDoc(doc(db, 'coisa-que-nao-existe/doc')),
);

console.log(`\n${passou} bloqueios corretos, ${falhou} problemas\n`);

if (falhou === 0) {
  console.log('O banco está fechado para quem não está autenticado.');
  console.log('O isolamento entre usuários é coberto pelos testes de regras no emulador');
  console.log('(npm run test:regras), que precisam de uma máquina com o Firestore local.\n');
}

process.exit(falhou > 0 ? 1 : 0);
