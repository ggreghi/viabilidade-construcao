import { bisseccao, centavos, ehEstimado, limitar, n, v } from './numeros.js';
import { REFERENCIAS_PADRAO } from './referencias.js';
import { calcularTributo, compararRegimes } from './tributos.js';
import { dinheiro, pct } from './formato.js';
import type {
  Alerta,
  Cenario,
  DetalheTributo,
  Etapa,
  EtapaCalculada,
  FluxoMes,
  LinhaCusto,
  Projeto,
  Referencias,
  Resultado,
  Semaforo,
  Sensibilidade,
} from './tipos.js';

export const SEM_SENSIBILIDADE: Sensibilidade = { dCusto: 0, dPreco: 0, dPrazoMeses: 0 };

/**
 * Contexto de custos — tudo o que não depende do preço de venda.
 *
 * Separar o contexto do preço é o que permite resolver os cálculos de trás
 * para frente: fixamos os custos e procuramos o preço (ou o valor do terreno)
 * que entrega a margem desejada.
 */
export interface Contexto {
  refs: Referencias;
  area: number;
  custoM2Referencia: number;
  obraReferencia: number;
  etapas: EtapaCalculada[];
  preObra: Array<LinhaCusto & { valorEfetivo: number; estimado: boolean }>;
  indiretos: Array<LinhaCusto & { valorEfetivo: number; estimado: boolean }>;

  custoTerreno: number;
  custoPreObra: number;
  custoObraDireta: number;
  maoObraImplicita: number;
  maoObraReal: number;
  ajusteMaoObra: number;
  custoIndireto: number;
  contingencia: number;
  custoFinanceiro: number;
  custoTotal: number;
  /** Base de custo para ganho de capital: sem o custo financeiro. */
  baseCustoPf: number;
  custoEstimado: number;

  custoVendaFixo: number;
  pctCorretagem: number;
  regime: Projeto['venda']['regime'];

  prazoObraMeses: number;
  prazoTotalMeses: number;
}

// ---------------------------------------------------------------------------
// Resolução das linhas de custo
// ---------------------------------------------------------------------------

function resolverLinha(
  linha: LinhaCusto,
  bases: { obra: number; terreno: number; meses: number },
): LinhaCusto & { valorEfetivo: number; estimado: boolean } {
  if (linha.aplicavel === false) {
    return { ...linha, valorEfetivo: 0, estimado: false };
  }
  let referencia = 0;
  switch (linha.modo) {
    case 'pctObra':
      referencia = bases.obra * (n(linha.ref) / 100);
      break;
    case 'pctTerreno':
      referencia = bases.terreno * (n(linha.ref) / 100);
      break;
    case 'mensal':
      referencia = n(linha.ref) * bases.meses;
      break;
    case 'fixo':
    default:
      referencia = n(linha.ref);
      break;
  }
  return {
    ...linha,
    valorEfetivo: v(linha.valor, referencia),
    estimado: ehEstimado(linha.valor),
  };
}

function resolverEtapas(
  etapas: Etapa[],
  obraReferencia: number,
  fatorCusto: number,
  desvioLimite: number,
): EtapaCalculada[] {
  return etapas.map((e) => {
    const orcadoEfetivo = v(e.orcado, obraReferencia * (n(e.pct) / 100));
    const orcadoSensibilizado = orcadoEfetivo * fatorCusto;
    const realizado = n(e.realizado);
    const avancoFinanceiro =
      orcadoSensibilizado > 0 ? (realizado / orcadoSensibilizado) * 100 : 0;
    const fisico = limitar(n(e.fisico), 0, 100);
    const desvio = realizado - orcadoSensibilizado;
    return {
      ...e,
      orcadoEfetivo,
      orcadoSensibilizado,
      avancoFinanceiro,
      estourou: desvio > 0.005,
      desvio,
      alertaRitmo: realizado > 0 && avancoFinanceiro - fisico > desvioLimite,
      estimado: ehEstimado(e.orcado),
    };
  });
}

// ---------------------------------------------------------------------------
// Contexto
// ---------------------------------------------------------------------------

export function precoVendaDe(
  p: Projeto,
  refs: Referencias,
  sens: Sensibilidade = SEM_SENSIBILIDADE,
): number {
  const area = v(p.areaConstruida, 0);
  const porM2 = v(p.venda.precoMercadoM2, refs.precoVendaM2Padrao[p.padrao] ?? 0);
  const base = v(p.venda.precoVenda, area * porM2);
  return Math.max(0, base * (1 + n(sens.dPreco) / 100));
}

export function montarContexto(
  p: Projeto,
  refs: Referencias = REFERENCIAS_PADRAO,
  sens: Sensibilidade = SEM_SENSIBILIDADE,
): Contexto {
  const area = v(p.areaConstruida, 0);
  const custoM2Referencia = v(p.custoM2Ref, refs.custoM2Padrao[p.padrao] ?? 0);
  const obraReferencia = area * custoM2Referencia;
  const fatorCusto = 1 + n(sens.dCusto) / 100;

  const prazoObraMeses = Math.max(1, Math.round(v(p.prazoObraMeses, refs.prazoObraMeses)));
  const prazoVendaMeses = Math.max(
    0,
    Math.round(v(p.prazoVendaMeses, refs.prazoVendaMeses) + n(sens.dPrazoMeses)),
  );
  const prazoTotalMeses = prazoObraMeses + prazoVendaMeses;

  let custoEstimado = 0;

  // --- Obra por etapa -------------------------------------------------------
  const etapas = resolverEtapas(
    p.etapas,
    obraReferencia,
    fatorCusto,
    refs.metas.desvioFisicoFinanceiro,
  );
  const custoObraDireta = etapas.reduce((s, e) => s + e.orcadoSensibilizado, 0);
  custoEstimado += etapas.reduce(
    (s, e) => s + (e.estimado ? e.orcadoSensibilizado : 0),
    0,
  );

  // --- Mão de obra: ajuste, não soma ---------------------------------------
  // O orçamento por etapa já embute material + mão de obra. O que o usuário
  // informa aqui é comparado com a mão de obra implícita nesse orçamento, e só
  // a diferença entra no custo. Somar seria contar duas vezes.
  const mo = p.maoObra;
  const maoObraImplicita =
    custoObraDireta * (v(mo.pctImplicita, refs.pctMaoObraImplicita) / 100);

  let maoObraReal = 0;
  let informouMaoObra = false;

  if (mo.modelo === 'empreitada' || mo.modelo === 'mista') {
    const porValor = mo.empreitadaValor;
    const porM2 = mo.empreitadaM2;
    let empreitada = 0;
    if (!ehEstimado(porValor)) empreitada = v(porValor, 0);
    else if (!ehEstimado(porM2)) empreitada = v(porM2, 0) * area;
    if (empreitada > 0) {
      maoObraReal += empreitada * (1 + v(mo.pctAcrescimoInss, 0) / 100);
      informouMaoObra = true;
    }
  }

  if (mo.modelo === 'direta' || mo.modelo === 'mista') {
    const encargos = 1 + v(mo.pctEncargos, refs.pctEncargosFolha) / 100;
    let folha = 0;
    for (const pessoa of mo.equipe ?? []) {
      const qtd = Math.max(0, n(pessoa.qtd, 1));
      const meses = Math.max(0, v(pessoa.meses, prazoObraMeses));
      const valor = Math.max(0, n(pessoa.valor));
      folha +=
        pessoa.tipo === 'diaria'
          ? valor * Math.max(0, v(pessoa.diasMes, 22)) * meses * qtd
          : valor * meses * qtd;
    }
    const mestre = v(mo.mestreMensal, 0) * Math.max(0, v(mo.mesesMestre, prazoObraMeses));
    const extras = v(mo.epiAlimentacaoTransporte, 0);
    const direta = folha * encargos + mestre * encargos + extras;
    if (direta > 0) {
      maoObraReal += direta;
      informouMaoObra = true;
    }
  }

  const ajusteMaoObra = informouMaoObra ? maoObraReal - maoObraImplicita : 0;
  const obraEfetiva = custoObraDireta + ajusteMaoObra;

  // --- Terreno --------------------------------------------------------------
  const t = p.terreno;
  const precoTerreno = v(t.preco, 0);
  const custoTerreno =
    precoTerreno *
      (1 +
        v(t.pctItbi, refs.pctItbi) / 100 +
        v(t.pctRegistro, refs.pctRegistro) / 100 +
        v(t.pctCorretagemCompra, refs.pctCorretagemCompra) / 100) +
    v(t.certidoes, 0) +
    v(t.demolicaoLimpeza, 0) +
    v(t.terraplanagem, 0) +
    v(t.sondagem, 0);
  if (ehEstimado(t.preco)) custoEstimado += custoTerreno;

  // --- Pré-obra e indiretos -------------------------------------------------
  const bases = { obra: obraEfetiva, terreno: precoTerreno, meses: prazoObraMeses };
  const preObra = (p.preObra ?? []).map((l) => resolverLinha(l, bases));
  const indiretos = (p.indiretos ?? []).map((l) => resolverLinha(l, bases));

  const custoPreObra = preObra.reduce((s, l) => s + l.valorEfetivo, 0);
  const custoIndireto = indiretos.reduce((s, l) => s + l.valorEfetivo, 0);
  custoEstimado += preObra.reduce((s, l) => s + (l.estimado ? l.valorEfetivo : 0), 0);
  custoEstimado += indiretos.reduce((s, l) => s + (l.estimado ? l.valorEfetivo : 0), 0);

  // --- Contingência ---------------------------------------------------------
  const pctContingencia = v(p.pctContingencia, refs.pctContingencia);
  const contingencia = (obraEfetiva + custoIndireto) * (pctContingencia / 100);
  if (ehEstimado(p.pctContingencia)) custoEstimado += contingencia;

  // --- Custo financeiro -----------------------------------------------------
  // Juros acumulados sobre o saldo devedor, sem amortização no período.
  const fin = p.financiamento;
  const valorFin = Math.max(0, v(fin.valor, 0));
  const taxa = Math.max(0, v(fin.taxaMensal, 0)) / 100;
  const mesesFin = Math.max(0, v(fin.meses, prazoTotalMeses));
  const custoFinanceiro =
    valorFin > 0 && taxa > 0 ? valorFin * (Math.pow(1 + taxa, mesesFin) - 1) : 0;

  const custoTotal =
    custoTerreno +
    custoPreObra +
    custoObraDireta +
    ajusteMaoObra +
    custoIndireto +
    contingencia +
    custoFinanceiro;

  return {
    refs,
    area,
    custoM2Referencia,
    obraReferencia,
    etapas,
    preObra,
    indiretos,
    custoTerreno,
    custoPreObra,
    custoObraDireta,
    maoObraImplicita,
    maoObraReal,
    ajusteMaoObra,
    custoIndireto,
    contingencia,
    custoFinanceiro,
    custoTotal,
    baseCustoPf: custoTotal - custoFinanceiro,
    custoEstimado,
    custoVendaFixo: v(p.venda.marketing, refs.marketing) + v(p.venda.cartorio, refs.cartorioVenda),
    pctCorretagem: v(p.venda.pctCorretagem, refs.pctCorretagemVenda),
    regime: p.venda.regime ?? 'pf',
    prazoObraMeses,
    prazoTotalMeses,
  };
}

// ---------------------------------------------------------------------------
// Avaliação a um dado preço de venda
// ---------------------------------------------------------------------------

export interface Avaliacao {
  preco: number;
  corretagem: number;
  tributo: DetalheTributo;
  lucroBruto: number;
  lucroLiquido: number;
  margemLiquida: number;
}

export function avaliarPreco(ctx: Contexto, preco: number): Avaliacao {
  const seguro = Math.max(0, n(preco));
  const corretagem = seguro * (ctx.pctCorretagem / 100);
  const tributo = calcularTributo(
    ctx.regime,
    seguro,
    ctx.baseCustoPf,
    corretagem,
    ctx.refs,
  );
  const lucroBruto = seguro - ctx.custoTotal;
  const lucroLiquido =
    seguro - corretagem - ctx.custoVendaFixo - ctx.custoTotal - tributo.total;
  return {
    preco: seguro,
    corretagem,
    tributo,
    lucroBruto,
    lucroLiquido,
    margemLiquida: seguro > 0 ? (lucroLiquido / seguro) * 100 : 0,
  };
}

// ---------------------------------------------------------------------------
// Resolver de trás para frente
// ---------------------------------------------------------------------------

function tetoDeBusca(ctx: Contexto): number {
  return (ctx.custoTotal + ctx.custoVendaFixo + 1_000_000) * 50;
}

/** Preço em que o lucro é exatamente zero. */
export function precoDeEquilibrio(ctx: Contexto): number | null {
  const r = bisseccao((x) => avaliarPreco(ctx, x).lucroLiquido, 0, tetoDeBusca(ctx));
  return r === null ? null : centavos(r);
}

/** Preço necessário para atingir a margem líquida desejada (em %). */
export function precoAlvo(ctx: Contexto, margemPct: number): number | null {
  const m = n(margemPct) / 100;
  if (m >= 1) return null;
  const r = bisseccao(
    (x) => avaliarPreco(ctx, x).lucroLiquido - m * x,
    0,
    tetoDeBusca(ctx),
  );
  return r === null ? null : centavos(r);
}

/**
 * Valor máximo que se pode pagar pelo terreno — avaliação pelo método
 * residual. Dado o preço de venda praticado na região e a margem desejada,
 * descobre quanto sobra para o terreno. É o cálculo que evita o erro clássico
 * de comprar o terreno primeiro e descobrir depois que a conta não fecha.
 */
export function tetoDoTerreno(
  p: Projeto,
  refs: Referencias = REFERENCIAS_PADRAO,
  sens: Sensibilidade = SEM_SENSIBILIDADE,
  margemPct?: number,
): number | null {
  const alvo = margemPct ?? v(p.venda.margemDesejada, refs.margemDesejada);
  const preco = precoVendaDe(p, refs, sens);
  if (preco <= 0) return null;

  const margemCom = (precoTerreno: number) => {
    const clone: Projeto = { ...p, terreno: { ...p.terreno, preco: precoTerreno } };
    return avaliarPreco(montarContexto(clone, refs, sens), preco).margemLiquida - alvo;
  };

  // Com terreno de graça a margem já não bate: não existe preço viável.
  if (margemCom(0) < 0) return 0;

  const limite = preco * 1.5;
  const r = bisseccao(margemCom, 0, limite, 60);
  return centavos(r === null ? limite : r);
}

/** Quanto o custo ainda pode subir, e quanto o preço ainda pode cair, antes do lucro zerar. */
export function pontoDeRuptura(
  p: Projeto,
  refs: Referencias = REFERENCIAS_PADRAO,
  sens: Sensibilidade = SEM_SENSIBILIDADE,
): { custoPct: number | null; precoPct: number | null } {
  const lucroCom = (ajuste: Partial<Sensibilidade>) => {
    const s = { ...sens, ...ajuste };
    return avaliarPreco(montarContexto(p, refs, s), precoVendaDe(p, refs, s)).lucroLiquido;
  };

  if (lucroCom({}) <= 0) return { custoPct: null, precoPct: null };

  const custoPct = bisseccao(
    (extra) => lucroCom({ dCusto: sens.dCusto + extra }),
    0,
    500,
    60,
  );
  const precoPct = bisseccao(
    (queda) => lucroCom({ dPreco: sens.dPreco - queda }),
    0,
    99,
    60,
  );

  // Devolvido em precisão cheia de propósito: arredondar aqui jogaria centenas
  // de reais de erro no lucro. Quem arredonda para exibição é o `pct()`.
  return { custoPct, precoPct };
}

// ---------------------------------------------------------------------------
// Fluxo de caixa e curva S
// ---------------------------------------------------------------------------

/**
 * Distribui o orçamento das etapas ao longo dos meses de obra pela posição
 * relativa de cada etapa no cronograma. A sobreposição parcial de cada etapa
 * com cada mês é calculada proporcionalmente — é isso que produz a curva S.
 */
export function distribuirCurvaS(
  etapas: EtapaCalculada[],
  prazoObraMeses: number,
): number[] {
  const meses = new Array(Math.max(1, prazoObraMeses)).fill(0) as number[];
  for (const e of etapas) {
    const inicio = limitar(n(e.inicioRel), 0, 1) * prazoObraMeses;
    const fim = limitar(n(e.fimRel, 1), 0, 1) * prazoObraMeses;
    const duracao = Math.max(fim - inicio, 1e-6);
    for (let m = 0; m < meses.length; m++) {
      const a = Math.max(m, inicio);
      const b = Math.min(m + 1, fim);
      if (b > a) meses[m] += e.orcadoSensibilizado * ((b - a) / duracao);
    }
  }
  return meses;
}

export function montarFluxo(ctx: Contexto, avaliacao: Avaliacao): FluxoMes[] {
  const { prazoObraMeses, prazoTotalMeses } = ctx;
  const curva = distribuirCurvaS(ctx.etapas, prazoObraMeses);
  const totalObra = curva.reduce((s, x) => s + x, 0);
  // O ajuste de mão de obra acompanha o ritmo da obra.
  const fator = totalObra > 0 ? (totalObra + ctx.ajusteMaoObra) / totalObra : 1;

  const porMesIndiretos = (ctx.custoIndireto + ctx.contingencia) / prazoObraMeses;
  const porMesFinanceiro = prazoTotalMeses > 0 ? ctx.custoFinanceiro / prazoTotalMeses : 0;
  const entradaLiquida =
    avaliacao.preco - avaliacao.corretagem - ctx.custoVendaFixo - avaliacao.tributo.total;

  const fluxo: FluxoMes[] = [];
  let acumulado = 0;
  let obraAcumulada = 0;

  for (let mes = 0; mes <= prazoTotalMeses; mes++) {
    let saida = 0;
    let entrada = 0;

    if (mes === 0) saida += ctx.custoTerreno + ctx.custoPreObra;
    if (mes >= 1 && mes <= prazoObraMeses) {
      const obraDoMes = curva[mes - 1] * fator;
      obraAcumulada += obraDoMes;
      saida += obraDoMes + porMesIndiretos;
    }
    if (mes >= 1) saida += porMesFinanceiro;
    if (mes === prazoTotalMeses) entrada += entradaLiquida;

    const saldo = entrada - saida;
    acumulado += saldo;
    fluxo.push({
      mes,
      saida: centavos(saida),
      entrada: centavos(entrada),
      saldo: centavos(saldo),
      acumulado: centavos(acumulado),
      avancoAcumulado:
        totalObra > 0 ? limitar((obraAcumulada / (totalObra * fator)) * 100, 0, 100) : 0,
    });
  }
  return fluxo;
}

// ---------------------------------------------------------------------------
// Semáforo e veredito
// ---------------------------------------------------------------------------

function classificar(
  margem: number,
  roiAnualizado: number,
  precoEquilibrio: number | null,
  precoVenda: number,
  metas: Referencias['metas'],
): { semaforo: Semaforo; motivos: string[] } {
  const motivos: string[] = [];

  if (precoEquilibrio !== null && precoVenda > 0 && precoEquilibrio > precoVenda) {
    motivos.push(
      `O preço de equilíbrio (${dinheiro(precoEquilibrio)}) é maior do que o preço de venda previsto (${dinheiro(precoVenda)}): do jeito que está, o projeto dá prejuízo.`,
    );
    return { semaforo: 'vermelho', motivos };
  }

  if (margem < metas.margemAmarela) {
    motivos.push(
      `A margem líquida de ${pct(margem)} está abaixo do mínimo de ${pct(metas.margemAmarela)} que você definiu como aceitável.`,
    );
    return { semaforo: 'vermelho', motivos };
  }

  if (margem >= metas.margemVerde && roiAnualizado >= metas.roiVerde) {
    motivos.push(
      `Margem de ${pct(margem)} e retorno anualizado de ${pct(roiAnualizado)}: acima das duas metas.`,
    );
    return { semaforo: 'verde', motivos };
  }

  if (margem < metas.margemVerde) {
    motivos.push(
      `A margem de ${pct(margem)} está entre o mínimo e a meta de ${pct(metas.margemVerde)}: dá lucro, mas com pouca folga.`,
    );
  }
  if (roiAnualizado < metas.roiVerde) {
    motivos.push(
      `O retorno anualizado de ${pct(roiAnualizado)} está abaixo da meta de ${pct(metas.roiVerde)} — o dinheiro fica preso muito tempo para o que rende.`,
    );
  }
  return { semaforo: 'amarelo', motivos };
}

function montarVeredito(r: {
  capitalInvestido: number;
  precoVenda: number;
  prazoTotalMeses: number;
  lucroLiquido: number;
  margemLiquida: number;
  rupturaCustoPct: number | null;
}): string {
  if (r.precoVenda <= 0) {
    return 'Informe o preço de venda praticado no bairro para o sistema calcular se vale a pena.';
  }
  const inicio =
    `Investindo ${dinheiro(r.capitalInvestido)} e vendendo a ${dinheiro(r.precoVenda)} ` +
    `em ${r.prazoTotalMeses} meses, ` +
    (r.lucroLiquido >= 0
      ? `sobram ${dinheiro(r.lucroLiquido)} líquidos — margem de ${pct(r.margemLiquida)}.`
      : `você perde ${dinheiro(Math.abs(r.lucroLiquido))} — margem de ${pct(r.margemLiquida)}.`);

  if (r.lucroLiquido < 0) {
    return `${inicio} Do jeito que está, não vale construir: ou o terreno saiu caro, ou o preço de venda da região não sustenta este padrão de obra.`;
  }
  if (r.rupturaCustoPct === null) return inicio;
  if (r.rupturaCustoPct < 10) {
    return `${inicio} A folga é apertada: basta a obra estourar ${pct(r.rupturaCustoPct)} para o lucro virar zero.`;
  }
  return `${inicio} A obra pode estourar até ${pct(r.rupturaCustoPct)} antes de o lucro zerar.`;
}

// ---------------------------------------------------------------------------
// Alertas
// ---------------------------------------------------------------------------

function montarAlertas(
  ctx: Contexto,
  dados: {
    custoPorM2: number;
    desvioSobreCub: number;
    picoDeCaixa: number;
    capitalProprio: number;
    precoEquilibrio: number | null;
    precoVenda: number;
    pctEstimado: number;
  },
): Alerta[] {
  const alertas: Alerta[] = [];

  for (const e of ctx.etapas) {
    if (e.estourou) {
      alertas.push({
        nivel: 'erro',
        titulo: `Estouro em "${e.nome}"`,
        detalhe: `Já foram pagos ${dinheiro(e.realizado)} contra ${dinheiro(e.orcadoSensibilizado)} orçados. Desvio de ${dinheiro(e.desvio)}.`,
      });
    } else if (e.alertaRitmo) {
      alertas.push({
        nivel: 'atencao',
        titulo: `O dinheiro está saindo na frente da obra em "${e.nome}"`,
        detalhe: `${pct(e.avancoFinanceiro)} do orçamento já foi pago, mas a etapa está ${pct(e.fisico)} pronta. Normalmente é o primeiro sinal de orçamento furado.`,
      });
    }
  }

  if (dados.capitalProprio > 0 && dados.picoDeCaixa > dados.capitalProprio) {
    alertas.push({
      nivel: 'erro',
      titulo: 'O capital próprio não cobre o pico da obra',
      detalhe: `A obra vai exigir até ${dinheiro(dados.picoDeCaixa)} de caixa, e você informou ter ${dinheiro(dados.capitalProprio)}. Faltam ${dinheiro(dados.picoDeCaixa - dados.capitalProprio)} em algum mês.`,
    });
  }

  if (Math.abs(dados.desvioSobreCub) > 40 && dados.custoPorM2 > 0) {
    alertas.push({
      nivel: 'atencao',
      titulo: 'Custo por m² distante da referência',
      detalhe: `Seu custo está em ${dinheiro(dados.custoPorM2)} por m², ${pct(Math.abs(dados.desvioSobreCub))} ${dados.desvioSobreCub > 0 ? 'acima' : 'abaixo'} do CUB de referência para este padrão. Vale revisar o orçamento antes de decidir.`,
    });
  }

  if (dados.pctEstimado > 60) {
    alertas.push({
      nivel: 'info',
      titulo: 'A conta ainda é quase toda estimativa',
      detalhe: `${pct(dados.pctEstimado)} do custo total vem de referência de mercado, não de valor que você informou. Serve para decidir se vale seguir, mas peça orçamento de verdade antes de comprar o terreno.`,
    });
  }

  if (ctx.ajusteMaoObra !== 0 && ctx.maoObraReal > 0) {
    const caro = ctx.ajusteMaoObra > 0;
    alertas.push({
      nivel: caro ? 'atencao' : 'info',
      titulo: caro ? 'Sua mão de obra está acima do normal' : 'Sua mão de obra está abaixo do normal',
      detalhe: `A mão de obra que você informou (${dinheiro(ctx.maoObraReal)}) está ${dinheiro(Math.abs(ctx.ajusteMaoObra))} ${caro ? 'acima' : 'abaixo'} do que o orçamento por etapa já embute (${dinheiro(ctx.maoObraImplicita)}). A diferença entrou no custo total como ajuste.`,
    });
  }

  return alertas;
}

// ---------------------------------------------------------------------------
// Cálculo completo
// ---------------------------------------------------------------------------

export function calcular(
  p: Projeto,
  refs: Referencias = REFERENCIAS_PADRAO,
  sens: Sensibilidade = SEM_SENSIBILIDADE,
): Resultado {
  const ctx = montarContexto(p, refs, sens);
  const preco = precoVendaDe(p, refs, sens);
  const av = avaliarPreco(ctx, preco);

  const custoPorM2 =
    ctx.area > 0
      ? (ctx.custoObraDireta + ctx.ajusteMaoObra + ctx.custoIndireto + ctx.contingencia) /
        ctx.area
      : 0;
  const cub = refs.cubM2Padrao[p.padrao] ?? 0;
  const desvioSobreCub = cub > 0 ? ((custoPorM2 - cub) / cub) * 100 : 0;

  const capitalInvestido = Math.max(
    1,
    ctx.custoTotal - Math.max(0, v(p.financiamento.valor, 0)),
  );
  const roi = (av.lucroLiquido / capitalInvestido) * 100;
  const roiAnualizado =
    ctx.prazoTotalMeses > 0 && 1 + roi / 100 > 0
      ? (Math.pow(1 + roi / 100, 12 / ctx.prazoTotalMeses) - 1) * 100
      : roi;

  const fluxo = montarFluxo(ctx, av);
  const minimo = fluxo.reduce((m, f) => Math.min(m, f.acumulado), 0);
  const mesDoPico = fluxo.find((f) => f.acumulado === minimo)?.mes ?? 0;
  const paybackMeses = fluxo.find((f) => f.mes > 0 && f.acumulado >= 0)?.mes ?? null;

  const margemDesejada = v(p.venda.margemDesejada, refs.margemDesejada);
  const equilibrio = precoDeEquilibrio(ctx);
  const ruptura = pontoDeRuptura(p, refs, sens);

  const pctEstimado =
    ctx.custoTotal > 0 ? limitar((ctx.custoEstimado / ctx.custoTotal) * 100, 0, 100) : 0;

  const { semaforo, motivos } = classificar(
    av.margemLiquida,
    roiAnualizado,
    equilibrio,
    preco,
    refs.metas,
  );

  const veredito = montarVeredito({
    capitalInvestido,
    precoVenda: preco,
    prazoTotalMeses: ctx.prazoTotalMeses,
    lucroLiquido: av.lucroLiquido,
    margemLiquida: av.margemLiquida,
    rupturaCustoPct: ruptura.custoPct,
  });

  return {
    area: ctx.area,
    custoM2Referencia: ctx.custoM2Referencia,
    obraReferencia: centavos(ctx.obraReferencia),
    etapas: ctx.etapas,

    custoTerreno: centavos(ctx.custoTerreno),
    custoPreObra: centavos(ctx.custoPreObra),
    custoObraDireta: centavos(ctx.custoObraDireta),
    maoObraImplicita: centavos(ctx.maoObraImplicita),
    maoObraReal: centavos(ctx.maoObraReal),
    ajusteMaoObra: centavos(ctx.ajusteMaoObra),
    custoIndireto: centavos(ctx.custoIndireto),
    contingencia: centavos(ctx.contingencia),
    custoFinanceiro: centavos(ctx.custoFinanceiro),
    custoTotal: centavos(ctx.custoTotal),
    custoPorM2: centavos(custoPorM2),
    desvioSobreCub,

    precoVenda: centavos(preco),
    precoVendaPorM2: ctx.area > 0 ? centavos(preco / ctx.area) : 0,
    custoVendaFixo: centavos(ctx.custoVendaFixo),
    corretagem: centavos(av.corretagem),
    tributo: av.tributo,

    lucroBruto: centavos(av.lucroBruto),
    lucroLiquido: centavos(av.lucroLiquido),
    margemLiquida: av.margemLiquida,

    capitalInvestido: centavos(capitalInvestido),
    roi,
    roiAnualizado,
    prazoObraMeses: ctx.prazoObraMeses,
    prazoTotalMeses: ctx.prazoTotalMeses,
    paybackMeses,

    precoEquilibrio: equilibrio,
    precoAlvo: precoAlvo(ctx, margemDesejada),
    margemDesejada,
    tetoDoTerreno: tetoDoTerreno(p, refs, sens, margemDesejada),

    fluxo,
    picoDeCaixa: centavos(Math.abs(minimo)),
    mesDoPico,

    rupturaCustoPct: ruptura.custoPct,
    rupturaPrecoPct: ruptura.precoPct,

    semaforo,
    veredito,
    motivos,
    pctEstimado,
    alertas: montarAlertas(ctx, {
      custoPorM2,
      desvioSobreCub,
      picoDeCaixa: Math.abs(minimo),
      capitalProprio: v(p.capitalProprio, 0),
      precoEquilibrio: equilibrio,
      precoVenda: preco,
      pctEstimado,
    }),
  };
}

/** Pessimista / Realista / Otimista, na mesma régua de indicadores. */
export function montarCenarios(
  p: Projeto,
  refs: Referencias = REFERENCIAS_PADRAO,
): Cenario[] {
  const definicoes: Array<{ nome: string; s: Sensibilidade }> = [
    { nome: 'Pessimista', s: refs.cenarios.pessimista },
    { nome: 'Realista', s: SEM_SENSIBILIDADE },
    { nome: 'Otimista', s: refs.cenarios.otimista },
  ];
  return definicoes.map(({ nome, s }) => {
    const r = calcular(p, refs, s);
    return {
      nome,
      sensibilidade: s,
      custoTotal: r.custoTotal,
      precoVenda: r.precoVenda,
      lucroLiquido: r.lucroLiquido,
      margemLiquida: r.margemLiquida,
      roiAnualizado: r.roiAnualizado,
      semaforo: r.semaforo,
    };
  });
}

/** Comparação dos três regimes tributários sobre o mesmo projeto. */
export function regimesDoProjeto(
  p: Projeto,
  refs: Referencias = REFERENCIAS_PADRAO,
  sens: Sensibilidade = SEM_SENSIBILIDADE,
): DetalheTributo[] {
  const ctx = montarContexto(p, refs, sens);
  const preco = precoVendaDe(p, refs, sens);
  return compararRegimes(
    preco,
    ctx.baseCustoPf,
    preco * (ctx.pctCorretagem / 100),
    refs,
  );
}
