import { REFERENCIAS_PADRAO } from './referencias.js';
import type { Etapa, LinhaCusto, Projeto, Referencias } from './tipos.js';

/**
 * Monta um projeto novo já completo, com as 15 etapas, o checklist de
 * legalização e os indiretos — todos com valor `null`, ou seja, estimados pela
 * referência de mercado.
 *
 * É esta função que entrega a promessa central do produto: o usuário informa
 * só a área e o padrão, e já tem orçamento e veredito de viabilidade.
 */
export function novoProjeto(
  refs: Referencias = REFERENCIAS_PADRAO,
  parcial: Partial<Projeto> = {},
): Projeto {
  const etapas: Etapa[] = refs.etapas.map((e) => ({
    id: e.id,
    nome: e.nome,
    pct: e.pct,
    orcado: null,
    comprometido: 0,
    realizado: 0,
    fisico: 0,
    inicioRel: e.inicioRel,
    fimRel: e.fimRel,
  }));

  const linhas = (origem: Referencias['preObra']): LinhaCusto[] =>
    origem.map((l) => ({
      id: l.id,
      nome: l.nome,
      modo: l.modo,
      ref: l.ref,
      valor: null,
      pago: 0,
      nota: l.nota,
      destaque: l.destaque ?? false,
      aplicavel: l.aplicavel ?? true,
    }));

  const base: Projeto = {
    id: parcial.id ?? '',
    apelido: 'Novo projeto',
    status: 'prospeccao',
    endereco: '',
    bairro: '',
    cidade: '',

    areaTerreno: null,
    areaConstruida: null,
    unidades: 1,
    pavimentos: 1,
    quartos: null,
    banheiros: null,
    padrao: 'normal',
    taxaOcupacao: null,
    coefAproveitamento: null,

    custoM2Ref: null,
    prazoObraMeses: null,
    prazoVendaMeses: null,
    capitalProprio: null,
    terrenoProcurando: false,

    terreno: {
      preco: null,
      pctItbi: null,
      pctRegistro: null,
      pctCorretagemCompra: null,
      certidoes: null,
      demolicaoLimpeza: null,
      terraplanagem: null,
      sondagem: null,
    },

    preObra: linhas(refs.preObra),
    etapas,
    indiretos: linhas(refs.indiretos),

    maoObra: {
      modelo: 'empreitada',
      pctImplicita: null,
      empreitadaValor: null,
      empreitadaM2: null,
      pctAcrescimoInss: null,
      equipe: [],
      pctEncargos: null,
      mestreMensal: null,
      mesesMestre: null,
      epiAlimentacaoTransporte: null,
    },

    pctContingencia: null,
    financiamento: { valor: null, taxaMensal: null, meses: null },

    venda: {
      precoMercadoM2: null,
      precoVenda: null,
      pctCorretagem: null,
      marketing: null,
      cartorio: null,
      regime: 'pf',
      margemDesejada: null,
    },
  };

  return { ...base, ...parcial };
}

/**
 * Completa um projeto vindo do banco com a estrutura padrão.
 *
 * Protege contra documento gravado por uma versão anterior do app chegar
 * incompleto no motor — o que apareceria na tela como campo em branco sem
 * explicação, ou pior, como `NaN`. Usada tanto pelo app quanto pelas Cloud
 * Functions, para que os dois leiam o mesmo projeto do mesmo jeito.
 */
export function normalizarProjeto(
  dados: Partial<Projeto> | null | undefined,
  id: string,
  refs: Referencias = REFERENCIAS_PADRAO,
): Projeto {
  const base = novoProjeto(refs, { id });
  if (!dados) return base;
  return {
    ...base,
    ...dados,
    id,
    terreno: { ...base.terreno, ...dados.terreno },
    venda: { ...base.venda, ...dados.venda },
    financiamento: { ...base.financiamento, ...dados.financiamento },
    maoObra: { ...base.maoObra, ...dados.maoObra, equipe: dados.maoObra?.equipe ?? [] },
    etapas: dados.etapas?.length ? dados.etapas : base.etapas,
    preObra: dados.preObra?.length ? dados.preObra : base.preObra,
    indiretos: dados.indiretos?.length ? dados.indiretos : base.indiretos,
  };
}

/**
 * Projeto de exemplo com números plausíveis — usado no seed do emulador e nos
 * testes. Casa de 120 m², padrão normal, terreno de R$ 180 mil.
 */
export function projetoExemplo(refs: Referencias = REFERENCIAS_PADRAO): Projeto {
  const p = novoProjeto(refs, {
    id: 'exemplo',
    apelido: 'Casa 120 m² — Jardim Aeroporto',
    status: 'viabilidadeAprovada',
    bairro: 'Jardim Aeroporto',
    cidade: 'São Paulo',
    areaTerreno: 250,
    areaConstruida: 120,
    quartos: 3,
    banheiros: 2,
    prazoObraMeses: 12,
    prazoVendaMeses: 6,
    capitalProprio: 600_000,
  });
  p.terreno.preco = 180_000;
  p.venda.precoMercadoM2 = 8_500;
  p.venda.regime = 'presumido';
  return p;
}
