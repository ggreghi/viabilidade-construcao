/**
 * @construcao/calculo — motor de viabilidade de obra para venda.
 *
 * Pacote puro em TypeScript: nenhuma importação de Angular, nenhuma de
 * Firebase. É consumido tanto pelo app web quanto pelas Cloud Functions, para
 * que o número da tela e o número do PDF nunca divirjam.
 */
export * from './tipos.js';
export * from './documento.js';
export * from './numeros.js';
export * from './formato.js';
export * from './referencias.js';
export * from './tributos.js';
export * from './fabrica.js';
export * from './motor.js';
