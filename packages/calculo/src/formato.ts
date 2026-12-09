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

// ---------------------------------------------------------------------------
// Digitação nos campos do app
// ---------------------------------------------------------------------------

/** Os tipos de número que um campo do app recebe. */
export type TipoNumero = 'moeda' | 'numero' | 'percentual' | 'area' | 'meses';

/** Texto de um campo e a posição em que o cursor deve ficar nele. */
export interface TextoComCursor {
  texto: string;
  cursor: number;
}

/**
 * Como o texto digitado foi entendido.
 *
 * - `vazio`: nada digitado — no app, vale a referência de mercado.
 * - `numero`: número comum, no formato da máscara.
 * - `atalho`: escrito com sufixo ou símbolo (`450 mil`, `1,2mi`, `R$ 450`).
 * - `invalido`: não dá para ler. O campo mostra erro e a conta segue com o
 *   último valor válido, em vez de cair para a referência sem avisar.
 */
export type SituacaoDigitada = 'vazio' | 'numero' | 'atalho' | 'invalido';

export interface Digitado {
  situacao: SituacaoDigitada;
  valor: number | null;
}

interface RegraDeDigitacao {
  decimais: number;
  /**
   * Se o ponto digitado é vírgula decimal. Em dinheiro e área, quem digita
   * ponto quer milhar (`450.000`); em percentual e coeficiente, quer decimal
   * (`6.5`, `1.5`) — ninguém escreve milhar nesses campos.
   */
  pontoDecimal: boolean;
  /** Unidade que a pessoa pode digitar junto e que o campo já mostra ao lado. */
  unidade?: RegExp;
}

const DIGITACAO: Record<TipoNumero, RegraDeDigitacao> = {
  moeda: { decimais: 2, pontoDecimal: false },
  area: { decimais: 2, pontoDecimal: false, unidade: /\s*m(?:²|2)?\s*$/i },
  numero: { decimais: 2, pontoDecimal: true },
  percentual: { decimais: 2, pontoDecimal: true, unidade: /\s*%\s*$/ },
  meses: { decimais: 0, pontoDecimal: true, unidade: /\s*(?:meses|m[eê]s)\s*$/i },
};

const TEM_LETRA = /\p{L}/u;
const ATALHO = /^-?\s*(?:r\$)?\s*\d[\d.,]*\s*(?:mil|kk|k|mi|milh(?:ão|ao|ões|oes))?$/i;

function ehDigito(c: string | undefined): boolean {
  return c !== undefined && c >= '0' && c <= '9';
}

/**
 * Máscara pt-BR aplicada a cada tecla: `1234567,8` vira `1.234.567,8`.
 *
 * O cursor volta para depois do mesmo dígito em que estava, para que digitar
 * ou apagar no meio do número não o jogue para o fim. Texto com letra é atalho
 * (`450 mil`, `1,2mi`): fica como está e só vira número ao sair do campo.
 */
export function mascararDigitacao(
  texto: string,
  cursor: number,
  tipo: TipoNumero,
): TextoComCursor {
  if (TEM_LETRA.test(texto)) return { texto, cursor };
  const regra = DIGITACAO[tipo];

  const negativo = /^\s*-/.test(texto);
  let inteiro = '';
  let fracao = '';
  let temVirgula = false;
  let digitosAntes = 0;
  let virgulaAntes = false;

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const antes = i < cursor;
    if (ehDigito(c)) {
      if (temVirgula) {
        // Centavos param em duas casas; meses não têm casa nenhuma.
        if (fracao.length >= regra.decimais) continue;
        fracao += c;
      } else {
        inteiro += c;
      }
      if (antes) digitosAntes++;
    } else if (!temVirgula && (c === ',' || (c === '.' && regra.pontoDecimal))) {
      temVirgula = true;
      virgulaAntes = antes;
    }
  }

  // Zero à esquerda não significa nada: "007" é 7. Mas "0,5" continua 0,5.
  const semZeros = inteiro.replace(/^0+(?=\d)/, '');
  digitosAntes = Math.max(0, digitosAntes - (inteiro.length - semZeros.length));
  inteiro = semZeros;
  if (temVirgula && !inteiro) {
    inteiro = '0';
    if (virgulaAntes) digitosAntes++;
  }

  if (!inteiro) {
    const sinal = negativo ? '-' : '';
    return { texto: sinal, cursor: sinal.length };
  }

  // Onde o ponto é vírgula, não há ponto de milhar: "1.250" seria relido como
  // 1,25 na tecla seguinte. Percentual e meses nunca chegam a mil; quantidade
  // às vezes chega, e fica "1250" no campo.
  const agrupado = regra.pontoDecimal ? inteiro : inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const saida = (negativo ? '-' : '') + agrupado + (temVirgula ? `,${fracao}` : '');

  let pos = negativo ? 1 : 0;
  for (let vistos = 0; vistos < digitosAntes && pos < saida.length; pos++) {
    if (ehDigito(saida[pos])) vistos++;
  }
  if (virgulaAntes && saida[pos] === ',') pos++;
  return { texto: saida, cursor: pos };
}

/**
 * Lê o texto de um campo do app.
 *
 * Mais estrita que `lerValorBR`, que aproveita qualquer dígito que encontra:
 * aqui `duzentos mil` e `12 mil reais` são erro, e não "nada" ou 12, para que
 * a pessoa veja que não foi entendida em vez de seguir com um número errado.
 */
export function lerDigitado(texto: string, tipo: TipoNumero): Digitado {
  const regra = DIGITACAO[tipo];
  let t = texto.trim();
  if (regra.unidade) t = t.replace(regra.unidade, '').trim();
  if (!t || t === '-') return { situacao: 'vazio', valor: null };

  if (TEM_LETRA.test(t)) {
    const valor = ATALHO.test(t) ? lerValorBR(t) : null;
    return valor === null ? { situacao: 'invalido', valor: null } : { situacao: 'atalho', valor };
  }

  // Sem letra, o texto passa pela máscara: ponto é milhar, vírgula é decimal.
  const canonico = mascararDigitacao(t, t.length, tipo)
    .texto.replace(/\./g, '')
    .replace(',', '.');
  if (!/\d/.test(canonico)) return { situacao: 'vazio', valor: null };
  const valor = Number.parseFloat(canonico);
  return Number.isFinite(valor)
    ? { situacao: 'numero', valor }
    : { situacao: 'invalido', valor: null };
}

const DIGITAVEL_INTEIRO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
const DIGITAVEL_CENTAVOS = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const DIGITAVEL_DECIMAL = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const DIGITAVEL_INTEIRO_SEM_MILHAR = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 0,
  useGrouping: false,
});
const DIGITAVEL_DECIMAL_SEM_MILHAR = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 2,
  useGrouping: false,
});

/**
 * O número como aparece dentro do campo: separador de milhar e vírgula
 * decimal, sem símbolo — o campo já mostra `R$`, `%` ou `m²` ao lado. É o
 * mesmo formato que a máscara produz, então focar o campo não muda o texto.
 */
export function formatarDigitavel(x: number | null | undefined, tipo: TipoNumero): string {
  if (x === null || x === undefined || !Number.isFinite(Number(x))) return '';
  const n = Number(x);
  switch (tipo) {
    case 'moeda':
      // Dinheiro redondo fica sem centavos; quebrado mostra os dois dígitos.
      return Number.isInteger(Math.round(n * 100) / 100)
        ? DIGITAVEL_INTEIRO.format(n)
        : DIGITAVEL_CENTAVOS.format(n);
    case 'meses':
      return DIGITAVEL_INTEIRO_SEM_MILHAR.format(n);
    case 'area':
      return DIGITAVEL_DECIMAL.format(n);
    default:
      // Número e percentual: o ponto é vírgula, então sem ponto de milhar.
      return DIGITAVEL_DECIMAL_SEM_MILHAR.format(n);
  }
}
