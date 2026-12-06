import { describe, expect, it } from 'vitest';

import {
  REFERENCIAS_PADRAO,
  avaliarPreco,
  calcular,
  dinheiro,
  distribuirCurvaS,
  irGanhoCapital,
  lerValorBR,
  mesclarReferencias,
  montarCenarios,
  montarContexto,
  novoProjeto,
  pct,
  precoAlvo,
  precoDeEquilibrio,
  precoVendaDe,
  projetoExemplo,
  regimesDoProjeto,
  tetoDoTerreno,
  tributosLucroPresumido,
} from './index.js';
import type { Projeto } from './tipos.js';

const R = REFERENCIAS_PADRAO;

/** Projeto de teste determinístico: nada de aleatório, nada de data de hoje. */
function projeto(ajustes: (p: Projeto) => void = () => {}): Projeto {
  const p = novoProjeto(R, {
    id: 't',
    areaConstruida: 120,
    areaTerreno: 250,
    padrao: 'normal',
    prazoObraMeses: 12,
    prazoVendaMeses: 6,
    capitalProprio: 800_000,
  });
  p.terreno.preco = 180_000;
  p.venda.precoMercadoM2 = 8_500;
  ajustes(p);
  return p;
}

/** Varre o resultado inteiro procurando NaN, Infinity ou undefined. */
function numerosSaudaveis(valor: unknown, caminho = 'resultado'): string[] {
  const problemas: string[] = [];
  if (typeof valor === 'number') {
    if (!Number.isFinite(valor)) problemas.push(`${caminho} = ${valor}`);
  } else if (Array.isArray(valor)) {
    valor.forEach((v, i) => problemas.push(...numerosSaudaveis(v, `${caminho}[${i}]`)));
  } else if (valor && typeof valor === 'object') {
    for (const [k, v] of Object.entries(valor)) {
      problemas.push(...numerosSaudaveis(v, `${caminho}.${k}`));
    }
  }
  return problemas;
}

// ---------------------------------------------------------------------------

describe('1. robustez — nunca produzir NaN, Infinity ou divisão por zero', () => {
  it('projeto totalmente vazio calcula sem estourar', () => {
    const r = calcular(novoProjeto(R), R);
    expect(numerosSaudaveis(r)).toEqual([]);
    expect(r.custoPorM2).toBe(0);
    expect(r.precoVendaPorM2).toBe(0);
  });

  it('área zero não gera divisão por zero no custo por m²', () => {
    const r = calcular(projeto((p) => (p.areaConstruida = 0)), R);
    expect(r.custoPorM2).toBe(0);
    expect(numerosSaudaveis(r)).toEqual([]);
  });

  it('valores negativos informados não quebram o cálculo', () => {
    const r = calcular(
      projeto((p) => {
                p.terreno.preco = -50_000;
        p.etapas[0]!.realizado = -1_000;
      }),
      R,
    );
    expect(numerosSaudaveis(r)).toEqual([]);
  });

  it('formatação devolve travessão em vez de NaN', () => {
    expect(dinheiro(Number.NaN)).toBe('—');
    expect(dinheiro(null)).toBe('—');
    expect(pct(Number.POSITIVE_INFINITY)).toBe('—');
  });
});

describe('2. orçamento-base por referência de mercado', () => {
  it('a soma dos percentuais das etapas é exatamente 100', () => {
    const soma = R.etapas.reduce((s, e) => s + e.pct, 0);
    expect(soma).toBeCloseTo(100, 6);
  });

  it('informar só área e padrão já produz orçamento completo', () => {
    const p = novoProjeto(R, { areaConstruida: 120, padrao: 'normal' });
    const r = calcular(p, R);
    expect(r.obraReferencia).toBe(120 * R.custoM2Padrao.normal);
    expect(r.custoObraDireta).toBeCloseTo(r.obraReferencia, 2);
    expect(r.etapas).toHaveLength(15);
  });

  it('o padrão escolhido muda o orçamento na proporção da referência', () => {
    const base = calcular(novoProjeto(R, { areaConstruida: 100, padrao: 'popular' }), R);
    const alto = calcular(novoProjeto(R, { areaConstruida: 100, padrao: 'alto' }), R);
    expect(alto.custoObraDireta / base.custoObraDireta).toBeCloseTo(
      R.custoM2Padrao.alto / R.custoM2Padrao.popular,
      6,
    );
  });

  it('o percentual estimado fica entre 0 e 100', () => {
    const r = calcular(projeto(), R);
    expect(r.pctEstimado).toBeGreaterThan(0);
    expect(r.pctEstimado).toBeLessThanOrEqual(100);
  });
});

describe('3. resolver de trás para frente', () => {
  it('no regime RET a bissecção coincide com a fórmula fechada do preço de equilíbrio', () => {
    const p = projeto((x) => (x.venda.regime = 'ret'));
    const ctx = montarContexto(p, R);
    const c = ctx.pctCorretagem / 100;
    const t = R.tributos.ret.aliquota / 100;
    const fechada = (ctx.custoTotal + ctx.custoVendaFixo) / (1 - c - t);
    expect(precoDeEquilibrio(ctx)!).toBeCloseTo(fechada, 2);
  });

  it('no regime RET a bissecção coincide com a fórmula fechada do preço-alvo', () => {
    const p = projeto((x) => (x.venda.regime = 'ret'));
    const ctx = montarContexto(p, R);
    const c = ctx.pctCorretagem / 100;
    const t = R.tributos.ret.aliquota / 100;
    const m = 0.25;
    const fechada = (ctx.custoTotal + ctx.custoVendaFixo) / (1 - c - t - m);
    expect(precoAlvo(ctx, 25)!).toBeCloseTo(fechada, 2);
  });

  it('vender exatamente no preço de equilíbrio dá lucro zero, em todos os regimes', () => {
    for (const regime of ['pf', 'presumido', 'ret'] as const) {
      const ctx = montarContexto(projeto((x) => (x.venda.regime = regime)), R);
      const be = precoDeEquilibrio(ctx)!;
      expect(avaliarPreco(ctx, be).lucroLiquido).toBeCloseTo(0, 1);
    }
  });

  it('vender no preço-alvo entrega exatamente a margem desejada', () => {
    for (const regime of ['pf', 'presumido', 'ret'] as const) {
      const ctx = montarContexto(projeto((x) => (x.venda.regime = regime)), R);
      const alvo = precoAlvo(ctx, 25)!;
      expect(avaliarPreco(ctx, alvo).margemLiquida).toBeCloseTo(25, 4);
    }
  });

  it('margem impossível devolve null em vez de número inventado', () => {
    const ctx = montarContexto(projeto((x) => (x.venda.regime = 'ret')), R);
    // 96% de margem + 6% de corretagem + 4% de RET passa de 100%.
    expect(precoAlvo(ctx, 96)).toBeNull();
    expect(precoAlvo(ctx, 150)).toBeNull();
  });
});

describe('4. teto de pagamento pelo terreno (método residual)', () => {
  it('comprar o terreno no teto entrega exatamente a margem desejada', () => {
    for (const regime of ['pf', 'presumido', 'ret'] as const) {
      const p = projeto((x) => {
        x.venda.regime = regime;
        x.venda.margemDesejada = 25;
      });
      const teto = tetoDoTerreno(p, R)!;
      expect(teto).toBeGreaterThan(0);

      const comTeto: Projeto = { ...p, terreno: { ...p.terreno, preco: teto } };
      expect(calcular(comTeto, R).margemLiquida).toBeCloseTo(25, 3);
    }
  });

  it('quando nem terreno de graça viabiliza, o teto é zero', () => {
    const p = projeto((x) => {
      x.venda.precoMercadoM2 = 1_200; // bairro em que não se vende pelo custo da obra
      x.venda.margemDesejada = 25;
    });
    expect(tetoDoTerreno(p, R)).toBe(0);
  });

  it('exigir mais margem derruba o teto que se pode pagar pelo terreno', () => {
    const p = projeto();
    const teto15 = tetoDoTerreno(p, R, undefined, 15)!;
    const teto30 = tetoDoTerreno(p, R, undefined, 30)!;
    expect(teto30).toBeLessThan(teto15);
  });
});

describe('5. tributos', () => {
  it('ganho de capital respeita as faixas progressivas', () => {
    const esperado = 5_000_000 * 0.15 + 1_000_000 * 0.175;
    expect(irGanhoCapital(6_000_000, R)).toBeCloseTo(esperado, 2);
  });

  it('ganho nulo ou negativo não gera imposto', () => {
    expect(irGanhoCapital(0, R)).toBe(0);
    expect(irGanhoCapital(-100_000, R)).toBe(0);
  });

  it('a primeira faixa é linear a 15%', () => {
    expect(irGanhoCapital(400_000, R)).toBeCloseTo(60_000, 2);
  });

  it('o Lucro Presumido fica na faixa esperada de 5,9% a 6,8% da receita', () => {
    const d = tributosLucroPresumido(800_000, R);
    expect(d.pctSobreReceita).toBeGreaterThan(5.9);
    expect(d.pctSobreReceita).toBeLessThan(6.8);
  });

  it('o Lucro Presumido não depende do custo; a pessoa física depende', () => {
    const barato = projeto((x) => (x.terreno.preco = 100_000));
    const caro = projeto((x) => (x.terreno.preco = 300_000));

    const presumido = (p: Projeto) =>
      calcular({ ...p, venda: { ...p.venda, regime: 'presumido' } }, R).tributo.total;
    const pessoaFisica = (p: Projeto) =>
      calcular({ ...p, venda: { ...p.venda, regime: 'pf' } }, R).tributo.total;

    expect(presumido(barato)).toBeCloseTo(presumido(caro), 2);
    expect(pessoaFisica(caro)).toBeLessThan(pessoaFisica(barato));
  });

  it('a comparação de regimes devolve os três com percentual sobre a receita', () => {
    const regimes = regimesDoProjeto(projeto(), R);
    expect(regimes.map((r) => r.regime)).toEqual(['pf', 'presumido', 'ret']);
    for (const r of regimes) {
      expect(r.total).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(r.pctSobreReceita)).toBe(true);
    }
  });
});

describe('6. contingência, mão de obra e sensibilidade', () => {
  it('zerar a contingência reduz o custo total exatamente pelo valor dela', () => {
    const com = calcular(projeto(), R);
    const sem = calcular(projeto((p) => (p.pctContingencia = 0)), R);
    expect(com.custoTotal - sem.custoTotal).toBeCloseTo(com.contingencia, 2);
    expect(sem.contingencia).toBe(0);
  });

  it('mão de obra igual à implícita não altera o custo total (não há dupla contagem)', () => {
    const semInformar = calcular(projeto(), R);
    const implicita = semInformar.maoObraImplicita;

    const informada = calcular(
      projeto((p) => {
        p.maoObra.modelo = 'empreitada';
        p.maoObra.empreitadaValor = implicita;
      }),
      R,
    );
    expect(informada.ajusteMaoObra).toBeCloseTo(0, 2);
    expect(informada.custoTotal).toBeCloseTo(semInformar.custoTotal, 2);
  });

  it('mão de obra acima da implícita entra como ajuste no custo', () => {
    const base = calcular(projeto(), R);
    const caro = calcular(
      projeto((p) => {
        p.maoObra.modelo = 'empreitada';
        p.maoObra.empreitadaValor = base.maoObraImplicita + 50_000;
      }),
      R,
    );
    expect(caro.ajusteMaoObra).toBeCloseTo(50_000, 2);
    // Sobe o ajuste e a contingência que incide sobre ele.
    expect(caro.custoTotal).toBeGreaterThan(base.custoTotal + 50_000);
  });

  it('a equipe em administração direta aplica os encargos sobre a folha', () => {
    const r = calcular(
      projeto((p) => {
        p.maoObra.modelo = 'direta';
        p.maoObra.pctEncargos = 100;
        p.maoObra.equipe = [
          { id: '1', funcao: 'Pedreiro', tipo: 'mensal', valor: 3_000, qtd: 2, diasMes: null, meses: 10 },
        ];
      }),
      R,
    );
    // 2 pedreiros × R$ 3.000 × 10 meses × (1 + 100%)
    expect(r.maoObraReal).toBeCloseTo(120_000, 2);
  });

  it('+10% de sensibilidade de custo aumenta a obra em exatamente 10%', () => {
    const p = projeto();
    const base = calcular(p, R);
    const caro = calcular(p, R, { dCusto: 10, dPreco: 0, dPrazoMeses: 0 });
    expect(caro.custoObraDireta).toBeCloseTo(base.custoObraDireta * 1.1, 2);
  });

  it('-10% de sensibilidade de preço reduz o preço de venda em exatamente 10%', () => {
    const p = projeto();
    const base = calcular(p, R);
    const barato = calcular(p, R, { dCusto: 0, dPreco: -10, dPrazoMeses: 0 });
    expect(barato.precoVenda).toBeCloseTo(base.precoVenda * 0.9, 2);
  });

  it('atrasar a venda alonga o prazo total e derruba o retorno anualizado', () => {
    const p = projeto();
    const base = calcular(p, R);
    const atrasado = calcular(p, R, { dCusto: 0, dPreco: 0, dPrazoMeses: 12 });
    // A premissa importa: anualizar prejuízo tem o efeito inverso, porque uma
    // perda diluída em mais meses parece menor ao ano.
    expect(base.lucroLiquido).toBeGreaterThan(0);
    expect(atrasado.prazoTotalMeses).toBe(base.prazoTotalMeses + 12);
    expect(atrasado.roiAnualizado).toBeLessThan(base.roiAnualizado);
  });
});

describe('7. curva S e fluxo de caixa', () => {
  it('a curva S distribui exatamente o orçamento de obra', () => {
    const r = calcular(projeto(), R);
    const curva = distribuirCurvaS(r.etapas, r.prazoObraMeses);
    expect(curva).toHaveLength(12);
    expect(curva.reduce((s, x) => s + x, 0)).toBeCloseTo(r.custoObraDireta, 2);
  });

  it('o avanço acumulado é crescente e termina em 100%', () => {
    const r = calcular(projeto(), R);
    const avancos = r.fluxo.map((f) => f.avancoAcumulado);
    for (let i = 1; i < avancos.length; i++) {
      expect(avancos[i]!).toBeGreaterThanOrEqual(avancos[i - 1]! - 1e-6);
    }
    expect(avancos.at(-1)!).toBeCloseTo(100, 4);
  });

  it('o acumulado final do fluxo é igual ao lucro líquido', () => {
    const r = calcular(projeto(), R);
    expect(r.fluxo.at(-1)!.acumulado).toBeCloseTo(r.lucroLiquido, 0);
  });

  it('o pico de caixa é positivo e não passa do custo total', () => {
    const r = calcular(projeto(), R);
    expect(r.picoDeCaixa).toBeGreaterThan(0);
    expect(r.picoDeCaixa).toBeLessThanOrEqual(r.custoTotal + 1);
    expect(r.mesDoPico).toBeGreaterThan(0);
  });

  it('o payback acontece no mês da venda quando o projeto dá lucro', () => {
    const r = calcular(projeto(), R);
    expect(r.lucroLiquido).toBeGreaterThan(0);
    expect(r.paybackMeses).toBe(r.prazoTotalMeses);
  });

  it('projeto com prejuízo não tem payback', () => {
    const r = calcular(projeto((p) => (p.venda.precoMercadoM2 = 1_500)), R);
    expect(r.lucroLiquido).toBeLessThan(0);
    expect(r.paybackMeses).toBeNull();
  });
});

describe('8. ponto de ruptura e cenários', () => {
  it('aplicar exatamente a ruptura de custo zera o lucro', () => {
    const p = projeto();
    const r = calcular(p, R);
    expect(r.rupturaCustoPct).not.toBeNull();
    const noLimite = calcular(p, R, { dCusto: r.rupturaCustoPct!, dPreco: 0, dPrazoMeses: 0 });
    expect(noLimite.lucroLiquido).toBeCloseTo(0, 0);
  });

  it('aplicar exatamente a ruptura de preço zera o lucro', () => {
    const p = projeto();
    const r = calcular(p, R);
    expect(r.rupturaPrecoPct).not.toBeNull();
    const noLimite = calcular(p, R, { dCusto: 0, dPreco: -r.rupturaPrecoPct!, dPrazoMeses: 0 });
    expect(noLimite.lucroLiquido).toBeCloseTo(0, 0);
  });

  it('projeto que já dá prejuízo não tem ponto de ruptura', () => {
    const r = calcular(projeto((p) => (p.venda.precoMercadoM2 = 1_500)), R);
    expect(r.rupturaCustoPct).toBeNull();
    expect(r.rupturaPrecoPct).toBeNull();
  });

  it('os cenários ficam em ordem: pessimista < realista < otimista', () => {
    const [pess, real, otim] = montarCenarios(projeto(), R);
    expect(pess!.margemLiquida).toBeLessThan(real!.margemLiquida);
    expect(real!.margemLiquida).toBeLessThan(otim!.margemLiquida);
  });
});

describe('9. semáforo, veredito e alertas', () => {
  it('semáforo vermelho quando o preço de equilíbrio passa do preço de mercado', () => {
    const r = calcular(projeto((p) => (p.venda.precoMercadoM2 = 2_000)), R);
    expect(r.semaforo).toBe('vermelho');
    expect(r.motivos.length).toBeGreaterThan(0);
    expect(r.veredito).toContain('não vale construir');
  });

  it('semáforo verde quando margem e retorno batem as duas metas', () => {
    const r = calcular(projeto((p) => (p.venda.precoMercadoM2 = 9_500)), R);
    expect(r.margemLiquida).toBeGreaterThanOrEqual(R.metas.margemVerde);
    expect(r.roiAnualizado).toBeGreaterThanOrEqual(R.metas.roiVerde);
    expect(r.semaforo).toBe('verde');
  });

  it('o veredito é uma frase legível com os números do projeto', () => {
    const r = calcular(projeto(), R);
    expect(r.veredito).toMatch(/Investindo R\$/);
    expect(r.veredito).toMatch(/meses/);
  });

  it('estouro de etapa gera alerta com o valor do desvio', () => {
    const r = calcular(
      projeto((p) => {
        p.etapas[1]!.orcado = 50_000;
        p.etapas[1]!.realizado = 62_000;
      }),
      R,
    );
    const alerta = r.alertas.find((a) => a.titulo.includes('Estouro'));
    expect(alerta).toBeDefined();
    expect(alerta!.nivel).toBe('erro');
    expect(r.etapas[1]!.desvio).toBeCloseTo(12_000, 2);
  });

  it('dinheiro saindo na frente da obra gera alerta de ritmo', () => {
    const r = calcular(
      projeto((p) => {
        p.etapas[2]!.orcado = 100_000;
        p.etapas[2]!.realizado = 80_000;
        p.etapas[2]!.fisico = 30;
      }),
      R,
    );
    expect(r.etapas[2]!.alertaRitmo).toBe(true);
    expect(r.alertas.some((a) => a.titulo.includes('na frente da obra'))).toBe(true);
  });

  it('capital próprio insuficiente para o pico de caixa gera alerta', () => {
    const r = calcular(projeto((p) => (p.capitalProprio = 50_000)), R);
    expect(r.alertas.some((a) => a.titulo.includes('capital próprio'))).toBe(true);
  });
});

describe('10. leitura de valores digitados por gente de verdade', () => {
  it.each([
    ['450000', 450_000],
    ['450.000', 450_000],
    ['450 mil', 450_000],
    ['450k', 450_000],
    ['1,2mi', 1_200_000],
    ['2kk', 2_000_000],
    ['R$ 1.234,56', 1_234.56],
    ['1.234.567,89', 1_234_567.89],
    ['12,5', 12.5],
    ['0', 0],
    ['-5000', -5_000],
    ['1 milhão', 1_000_000],
  ])('lê "%s" como %d', (entrada, esperado) => {
    expect(lerValorBR(entrada)).toBeCloseTo(esperado, 2);
  });

  it.each(['', '   ', 'abc', null, undefined, 'R$'])(
    'devolve null para entrada vazia ou ilegível (%s)',
    (entrada) => {
      expect(lerValorBR(entrada)).toBeNull();
    },
  );
});

describe('11. referências e projeto de exemplo', () => {
  it('mesclar referências parciais preserva o que não foi sobrescrito', () => {
    const mescladas = mesclarReferencias({ pctCorretagemVenda: 5 });
    expect(mescladas.pctCorretagemVenda).toBe(5);
    expect(mescladas.pctContingencia).toBe(R.pctContingencia);
    expect(mescladas.etapas).toHaveLength(15);
    expect(mescladas.tributos.ret.aliquota).toBe(R.tributos.ret.aliquota);
  });

  it('mesclar com null devolve o padrão intacto', () => {
    expect(mesclarReferencias(null)).toBe(R);
  });

  it('o projeto de exemplo é viável e serve de seed do emulador', () => {
    const r = calcular(projetoExemplo(R), R);
    expect(numerosSaudaveis(r)).toEqual([]);
    expect(r.lucroLiquido).toBeGreaterThan(0);
    expect(['verde', 'amarelo']).toContain(r.semaforo);
  });

  it('o preço de venda sai do preço por m² do bairro quando não é informado direto', () => {
    const p = projeto();
    expect(precoVendaDe(p, R)).toBeCloseTo(120 * 8_500, 2);
    p.venda.precoVenda = 700_000;
    expect(precoVendaDe(p, R)).toBeCloseTo(700_000, 2);
  });
});
