import { build, context } from 'esbuild';

/**
 * As Functions são empacotadas com esbuild em vez de compiladas com `tsc`.
 *
 * Motivo: `@construcao/calculo` é um pacote do workspace, resolvido por
 * symlink. O `firebase deploy` envia apenas a pasta `functions` e roda
 * `npm install` na nuvem, onde esse symlink não existe. Empacotar resolve o
 * problema na origem: o motor de cálculo vai dentro do bundle, e as mesmas
 * fórmulas que rodam na tela rodam no servidor.
 *
 * `firebase-admin`, `firebase-functions` e `pdfkit` ficam externos porque o
 * ambiente do Cloud Functions já os instala a partir do package.json.
 *
 * O build NÃO é um hook `predeploy` do firebase.json de propósito: ali o
 * `$RESOURCE_DIR` não sobrevive ao shell do Windows. Quem garante a ordem é o
 * `npm run deploy:functions`, que compila o pacote de cálculo e empacota antes
 * de chamar o deploy.
 */
const opcoes = {
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  outfile: 'lib/index.js',
  sourcemap: true,
  logLevel: 'info',
  external: ['firebase-admin', 'firebase-functions', 'pdfkit'],
};

if (process.argv.includes('--watch')) {
  const ctx = await context(opcoes);
  await ctx.watch();
  console.log('esbuild observando mudanças...');
} else {
  await build(opcoes);
}
