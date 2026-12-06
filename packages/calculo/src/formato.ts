/**
 * Formatação e leitura de números no padrão brasileiro.
 *
 * Fica no pacote de cálculo, e não no app, porque as mesmas frases de veredito
 * são montadas aqui e reaproveitadas pelas Cloud Functions na geração do PDF.
 */

const BRL = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

const BRL_CENTAVOS = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const NUMERO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

/** Moeda sem centavos — o padrão do app, porque os valores são grandes. */
export function dinheiro(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(Number(x))) return '—';
  return BRL.format(Number(x));
}

export function dinheiroExato(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(Number(x))) return '—';
  return BRL_CENTAVOS.format(Number(x));
}

export function numero(x: number | null | undefined, decimais = 2): string {
  if (x === null || x === undefined || !Number.isFinite(Number(x))) return '—';
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: decimais }).format(
    Number(x),
  );
}

/** Percentual com uma casa decimal. Nunca devolve `NaN%`. */
export function pct(x: number | null | undefined, decimais = 1): string {
  if (x === null || x === undefined || !Number.isFinite(Number(x))) return '—';
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimais,
    maximumFractionDigits: decimais,
  }).format(Number(x))}%`;
}

export function metrosQuadrados(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(Number(x))) return '—';
  return `${NUMERO.format(Number(x))} m²`;
}

export function meses(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(Number(x))) return '—';
  const m = Math.round(Number(x));
  return m === 1 ? '1 mês' : `${m} meses`;
}

const SUFIXOS: Array<[RegExp, number]> = [
  [/(milhões|milhoes|milhão|milhao)$/, 1_000_000],
  [/kk$/, 1_000_000],
  [/mi$/, 1_000_000],
  [/mil$/, 1_000],
  [/k$/, 1_000],
];

/**
 * Lê um valor digitado por uma pessoa de verdade.
 *
 * Aceita `450000`, `450.000`, `450 mil`, `450k`, `1,2mi`, `R$ 1.234,56`,
 * `2kk`. Devolve `null` para entrada vazia ou ilegível — e `null` no app
 * significa "usar a referência de mercado", que é exatamente o comportamento
 * desejado quando o usuário apaga o campo.
 */
export function lerValorBR(entrada: unknown): number | null {
  if (entrada === null || entrada === undefined) return null;
  if (typeof entrada === 'number') return Number.isFinite(entrada) ? entrada : null;

  let s = String(entrada).trim().toLowerCase();
  if (!s) return null;

  const negativo = s.startsWith('-');
  s = s.replace(/^-/, '').replace(/r\$/g, '').replace(/\s+/g, '');
  if (!s) return null;

  let multiplicador = 1;
  for (const [padrao, fator] of SUFIXOS) {
    if (padrao.test(s)) {
      multiplicador = fator;
      s = s.replace(padrao, '');
      break;
    }
  }
  if (!s) return null;

  const temVirgula = s.includes(',');
  const temPonto = s.includes('.');
  if (temVirgula && temPonto) {
    // "1.234,56" → ponto é separador de milhar, vírgula é decimal.
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (temVirgula) {
    s = s.replace(',', '.');
  } else if (temPonto && /^\d{1,3}(\.\d{3})+$/.test(s)) {
    // "450.000" é quatrocentos e cinquenta mil, não quatrocentos e cinquenta.
    s = s.replace(/\./g, '');
  }

  s = s.replace(/[^\d.]/g, '');
  if (!s || s === '.') return null;

  const x = Number.parseFloat(s);
  if (!Number.isFinite(x)) return null;
  return (negativo ? -x : x) * multiplicador;
}

/** Lê um percentual digitado: aceita `6`, `6%`, `6,5`. */
export function lerPercentualBR(entrada: unknown): number | null {
  if (typeof entrada === 'string') return lerValorBR(entrada.replace(/%/g, ''));
  return lerValorBR(entrada);
}
