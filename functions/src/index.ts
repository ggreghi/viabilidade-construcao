/**
 * Cloud Functions do Painel de Viabilidade de Obra.
 *
 * Todas rodam em southamerica-east1 (São Paulo) e usam o mesmo
 * `@construcao/calculo` do app web — empacotado junto pelo esbuild — para que
 * o número da tela, o número do relatório e o número do alerta sejam o mesmo.
 */
import './firebase.js';

export { consolidarProjeto } from './consolidar.js';
export { gerarRelatorioViabilidade } from './relatorio.js';
export { resumoSemanal, checarCaixaDoMes, snapshotMensal } from './agendadas.js';
export { convidarMembro, removerMembro, registrarToken } from './membros.js';
