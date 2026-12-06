import type { DetalheTributo, Referencias, RegimeTributario } from './tipos.js';

/**
 * Imposto sobre o lucro da venda, por regime.
 *
 * ATENÇÃO: todas as alíquotas são parâmetros que vêm de `Referencias`
 * (Remote Config em produção). Nada aqui é alíquota fixa no código, e nada
 * aqui substitui a palavra de um contador. A escolha de regime é uma das
 * maiores alavancas de resultado do negócio, por isso o app mostra os três
 * lado a lado em vez de decidir pelo usuário.
 */

/**
 * Imposto de renda sobre ganho de capital da pessoa física, em faixas
 * progressivas. Cada faixa incide apenas sobre a parcela do ganho dentro dela.
 */
export function irGanhoCapital(ganho: number, refs: Referencias): number {
  if (!Number.isFinite(ganho) || ganho <= 0) return 0;
  let imposto = 0;
  let piso = 0;
  for (const [limite, aliquota] of refs.tributos.pf.faixas) {
    if (ganho <= piso) break;
    const parcela = Math.min(ganho, limite) - piso;
    if (parcela > 0) imposto += parcela * (aliquota / 100);
    piso = limite;
  }
  return imposto;
}

/** Alíquota marginal aplicada ao ganho — só para exibição. */
export function faixaGanhoCapital(ganho: number, refs: Referencias): number {
  for (const [limite, aliquota] of refs.tributos.pf.faixas) {
    if (ganho <= limite) return aliquota;
  }
  return refs.tributos.pf.faixas.at(-1)?.[1] ?? 0;
}

/**
 * Lucro Presumido para atividade imobiliária: os tributos incidem sobre a
 * receita bruta, com presunção de lucro, e não sobre o lucro real.
 */
export function tributosLucroPresumido(
  receita: number,
  refs: Referencias,
): DetalheTributo {
  const t = refs.tributos.presumido;
  const base = Math.max(0, receita);

  const lucroPresumidoIrpj = base * (t.irpjPresuncao / 100);
  const irpj = lucroPresumidoIrpj * (t.irpjAliquota / 100);
  const adicional =
    Math.max(0, lucroPresumidoIrpj - t.limiteAdicional) * (t.adicionalAliquota / 100);
  const csll = base * (t.csllPresuncao / 100) * (t.csllAliquota / 100);
  const pis = base * (t.pis / 100);
  const cofins = base * (t.cofins / 100);

  const total = irpj + adicional + csll + pis + cofins;
  return {
    regime: 'presumido',
    total,
    pctSobreReceita: base > 0 ? (total / base) * 100 : 0,
    base,
    itens: [
      { nome: `IRPJ (presunção de ${t.irpjPresuncao}%)`, valor: irpj },
      { nome: `Adicional de IR (${t.adicionalAliquota}%)`, valor: adicional },
      { nome: `CSLL (presunção de ${t.csllPresuncao}%)`, valor: csll },
      { nome: `PIS (${t.pis}%)`, valor: pis },
      { nome: `COFINS (${t.cofins}%)`, valor: cofins },
    ],
  };
}

/** RET / patrimônio de afetação: alíquota única sobre a receita. */
export function tributosRet(receita: number, refs: Referencias): DetalheTributo {
  const base = Math.max(0, receita);
  const aliquota = refs.tributos.ret.aliquota;
  const total = base * (aliquota / 100);
  return {
    regime: 'ret',
    total,
    pctSobreReceita: aliquota,
    base,
    itens: [{ nome: `RET (${aliquota}% da receita)`, valor: total }],
  };
}

/**
 * Ganho de capital da pessoa física.
 *
 * A base é o preço de venda menos o custo de aquisição e as benfeitorias
 * comprovadas, e menos a corretagem paga na venda (que é dedutível). Juros de
 * financiamento **não** compõem custo de aquisição, por isso `baseCusto`
 * chega aqui já sem o custo financeiro.
 */
export function tributosPessoaFisica(
  receita: number,
  baseCusto: number,
  corretagem: number,
  refs: Referencias,
): DetalheTributo {
  const ganho = Math.max(0, receita - baseCusto - corretagem);
  const total = irGanhoCapital(ganho, refs);
  return {
    regime: 'pf',
    total,
    pctSobreReceita: receita > 0 ? (total / receita) * 100 : 0,
    base: ganho,
    itens: [
      {
        nome: `Ganho de capital (faixa de ${faixaGanhoCapital(ganho, refs)}%)`,
        valor: total,
      },
    ],
  };
}

/** Despacha para o regime escolhido. */
export function calcularTributo(
  regime: RegimeTributario,
  receita: number,
  baseCustoPf: number,
  corretagem: number,
  refs: Referencias,
): DetalheTributo {
  switch (regime) {
    case 'presumido':
      return tributosLucroPresumido(receita, refs);
    case 'ret':
      return tributosRet(receita, refs);
    case 'pf':
    default:
      return tributosPessoaFisica(receita, baseCustoPf, corretagem, refs);
  }
}

/** Os três regimes calculados sobre o mesmo projeto, para comparação na tela. */
export function compararRegimes(
  receita: number,
  baseCustoPf: number,
  corretagem: number,
  refs: Referencias,
): DetalheTributo[] {
  return (['pf', 'presumido', 'ret'] as RegimeTributario[]).map((r) =>
    calcularTributo(r, receita, baseCustoPf, corretagem, refs),
  );
}
