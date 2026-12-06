/**
 * Sobe o Emulator Suite preservando os dados entre execuções.
 *
 * Existe como script em vez de uma linha no package.json por um motivo
 * prático: `--import` aborta se a pasta não existir, e ela não existe no
 * primeiro uso. Aqui o import só entra quando há o que importar, então
 * `npm run emuladores` funciona tanto na primeira vez quanto nas seguintes.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const PASTA = resolve(process.cwd(), 'dados-exemplo');

const argumentos = ['emulators:start', '--export-on-exit', PASTA];
if (existsSync(PASTA)) {
  argumentos.push('--import', PASTA);
  console.log('Restaurando os dados de', PASTA);
} else {
  console.log('Primeira execução: sem dados para importar.');
  console.log('Rode `npm run seed` em outro terminal para carregar os exemplos.');
}

// Repassa o que vier depois de `--`, por exemplo: npm run emuladores -- --only auth
argumentos.push(...process.argv.slice(2));

const processo = spawn('firebase', argumentos, {
  stdio: 'inherit',
  shell: true,
});

processo.on('exit', (codigo) => process.exit(codigo ?? 0));
