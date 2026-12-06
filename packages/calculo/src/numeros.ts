import type { Informado } from './tipos.js';

/**
 * Resolve um campo `Informado`: devolve o valor informado pelo usuário, ou a
 * referência de mercado quando o campo está vazio. É a função mais usada do
 * motor — é ela que faz "não sei" virar um número utilizável.
 */
export function v(valor: Informado | undefined, referencia: number): number {
  if (valor === null || valor === undefined) return referencia;
  const n = Number(valor);
  return Number.isFinite(n) ? n : referencia;
}

/** Verdadeiro quando o número que vai para a conta é estimativa, não informado. */
export function ehEstimado(valor: Informado | undefined): boolean {
  return valor === null || valor === undefined || !Number.isFinite(Number(valor));
}

/** Converte para número finito, com zero como padrão. Nunca devolve NaN. */
export function n(valor: unknown, padrao = 0): number {
  const x = Number(valor);
  return Number.isFinite(x) ? x : padrao;
}

/** Divisão que nunca estoura: devolve `null` em vez de `Infinity` ou `NaN`. */
export function dividir(a: number, b: number): number | null {
  if (!Number.isFinite(a) || !Number.isFinite(b) || b === 0) return null;
  const r = a / b;
  return Number.isFinite(r) ? r : null;
}

/** Arredonda para centavos, evitando lixo de ponto flutuante nos totais. */
export function centavos(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return Math.round(x * 100) / 100;
}

export function limitar(x: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, x));
}

/**
 * Busca numérica da raiz de uma função monotônica por bissecção.
 *
 * Usada para resolver os cálculos "de trás para frente": preço de equilíbrio,
 * preço-alvo e teto do terreno. Preferi bissecção à fórmula fechada porque o
 * Lucro Presumido tem o adicional de IR com limite, e a pessoa física tem
 * faixas progressivas — os dois quebram a linearidade. Os testes provam que no
 * caso linear (RET) o resultado coincide com a fórmula fechada do prompt.
 *
 * Devolve `null` quando não existe raiz no intervalo, em vez de um número
 * inventado.
 */
export function bisseccao(
  f: (x: number) => number,
  lo: number,
  hi: number,
  iteracoes = 90,
): number | null {
  let a = lo;
  let b = hi;
  let fa = f(a);
  let fb = f(b);
  if (!Number.isFinite(fa) || !Number.isFinite(fb)) return null;
  if (fa === 0) return a;
  if (fb === 0) return b;
  if (fa * fb > 0) return null;

  for (let i = 0; i < iteracoes; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (!Number.isFinite(fm)) return null;
    if (fm === 0) return m;
    if (fa * fm < 0) {
      b = m;
      fb = fm;
    } else {
      a = m;
      fa = fm;
    }
  }
  return (a + b) / 2;
}
