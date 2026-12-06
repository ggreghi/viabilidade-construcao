import type {
  EtapaReferencia,
  LinhaReferencia,
  Referencias,
} from './tipos.js';

/**
 * Distribuição percentual típica do custo de uma obra residencial, e a posição
 * de cada etapa dentro do prazo de obra (`inicioRel`/`fimRel`, de 0 a 1), que é
 * o que gera a curva S do fluxo de caixa.
 *
 * A soma dos percentuais é exatamente 100.
 */
export const ETAPAS_PADRAO: EtapaReferencia[] = [
  { id: 'preliminares', nome: 'Serviços preliminares e canteiro', pct: 2.5, inicioRel: 0.0, fimRel: 0.08 },
  { id: 'fundacao', nome: 'Movimento de terra e fundação', pct: 8, inicioRel: 0.05, fimRel: 0.18 },
  { id: 'estrutura', nome: 'Estrutura e lajes', pct: 17, inicioRel: 0.15, fimRel: 0.4 },
  { id: 'alvenaria', nome: 'Alvenaria e vedações', pct: 8.5, inicioRel: 0.3, fimRel: 0.5 },
  { id: 'cobertura', nome: 'Cobertura, telhas, calhas e rufos', pct: 6, inicioRel: 0.42, fimRel: 0.55 },
  { id: 'hidraulica', nome: 'Instalações hidrossanitárias', pct: 6.5, inicioRel: 0.45, fimRel: 0.65 },
  { id: 'eletrica', nome: 'Instalações elétricas e dados', pct: 7, inicioRel: 0.48, fimRel: 0.7 },
  { id: 'impermeabilizacao', nome: 'Impermeabilização', pct: 1.5, inicioRel: 0.5, fimRel: 0.6 },
  { id: 'esquadrias', nome: 'Esquadrias, portas, janelas e vidros', pct: 8, inicioRel: 0.62, fimRel: 0.8 },
  { id: 'revestimentos', nome: 'Revestimentos, contrapiso, reboco e gesso', pct: 12, inicioRel: 0.6, fimRel: 0.82 },
  { id: 'pisos', nome: 'Pisos e azulejos', pct: 8, inicioRel: 0.72, fimRel: 0.9 },
  { id: 'pintura', nome: 'Pintura', pct: 5, inicioRel: 0.8, fimRel: 0.95 },
  { id: 'loucas', nome: 'Louças, metais, bancadas e marmoraria', pct: 5, inicioRel: 0.85, fimRel: 0.97 },
  { id: 'externa', nome: 'Área externa, calçada, muro, portão e paisagismo', pct: 4, inicioRel: 0.8, fimRel: 0.98 },
  { id: 'limpeza', nome: 'Limpeza final e entrega', pct: 1, inicioRel: 0.96, fimRel: 1.0 },
];

/**
 * Checklist de pré-obra, projetos e legalização. Os itens marcados com
 * `destaque` são os que iniciantes esquecem e que custam caro depois.
 */
export const PRE_OBRA_PADRAO: LinhaReferencia[] = [
  { id: 'arquitetonico', nome: 'Projeto arquitetônico', modo: 'pctObra', ref: 1.2, nota: 'Inclui o estudo preliminar, o projeto legal para a prefeitura e o executivo.' },
  { id: 'estrutural', nome: 'Projeto estrutural', modo: 'pctObra', ref: 0.6, nota: 'Dimensiona fundação, pilares e lajes. Economizar aqui costuma sair caro na obra.' },
  { id: 'hidrossanitario', nome: 'Projeto hidrossanitário', modo: 'pctObra', ref: 0.3 },
  { id: 'eletricoProj', nome: 'Projeto elétrico', modo: 'pctObra', ref: 0.3 },
  { id: 'spda', nome: 'SPDA (para-raios)', modo: 'pctObra', ref: 0.1, aplicavel: false, nota: 'Exigido conforme altura e localização. Confirme na prefeitura.' },
  { id: 'artRrt', nome: 'ART / RRT do responsável técnico', modo: 'fixo', ref: 350, nota: 'Anotação no CREA (engenheiro) ou RRT no CAU (arquiteto).' },
  { id: 'sondagem', nome: 'Sondagem do solo (SPT)', modo: 'fixo', ref: 2800, nota: 'Define o tipo de fundação. Sem ela você orça fundação no escuro.' },
  { id: 'taxasAlvara', nome: 'Taxas da prefeitura e alvará de construção', modo: 'pctObra', ref: 0.5 },
  { id: 'concessionarias', nome: 'Aprovação nas concessionárias', modo: 'fixo', ref: 900, nota: 'Água, esgoto e energia.' },
  { id: 'ligacoesProv', nome: 'Ligações provisórias de água e luz', modo: 'fixo', ref: 1800 },
  { id: 'ligacoesDef', nome: 'Ligações definitivas de água, luz e esgoto', modo: 'fixo', ref: 3500, destaque: true, nota: 'Sem ligação definitiva não sai o habite-se.' },
  {
    id: 'cnoInss',
    nome: 'CNO e INSS da obra (aferição indireta)',
    modo: 'pctObra',
    ref: 2.5,
    destaque: true,
    nota: 'O custo mais esquecido por quem está começando. A obra precisa de matrícula no CNO, e a Receita cobra a contribuição previdenciária calculada pela área e pelo padrão quando não há nota fiscal de mão de obra. Confirme o valor com seu contador.',
  },
  { id: 'habiteSe', nome: 'Habite-se / carta de habitação', modo: 'pctObra', ref: 0.6, destaque: true, nota: 'Sem habite-se o comprador não consegue financiar e sua casa encalha.' },
  { id: 'averbacao', nome: 'Averbação da construção na matrícula', modo: 'pctObra', ref: 0.5, destaque: true, nota: 'Enquanto não averbar, o que você vende no papel ainda é um terreno vazio.' },
  { id: 'avcb', nome: 'AVCB / vistoria do corpo de bombeiros', modo: 'fixo', ref: 2500, aplicavel: false },
  { id: 'desmembramento', nome: 'Desmembramento, unificação ou condomínio', modo: 'fixo', ref: 8000, aplicavel: false, nota: 'Só se você vai dividir o terreno ou instituir condomínio.' },
];

/** Custos indiretos — o que corre em paralelo à obra e não aparece em nenhuma etapa. */
export const INDIRETOS_PADRAO: LinhaReferencia[] = [
  { id: 'seguroObra', nome: 'Seguro de risco de engenharia', modo: 'pctObra', ref: 0.4 },
  { id: 'iptuObra', nome: 'IPTU do terreno durante a obra', modo: 'pctTerreno', ref: 0.15, destaque: true, nota: 'O terreno continua gerando IPTU todos os meses em que a obra anda.' },
  { id: 'utilidades', nome: 'Água e luz da obra', modo: 'mensal', ref: 380 },
  { id: 'entulho', nome: 'Caçambas e remoção de entulho', modo: 'pctObra', ref: 0.8 },
  { id: 'vigilancia', nome: 'Vigilância ou zelador', modo: 'mensal', ref: 0, nota: 'Depende do bairro e de quanto material fica no canteiro.' },
  { id: 'contador', nome: 'Contador', modo: 'mensal', ref: 350 },
  { id: 'taxasBancarias', nome: 'Taxas bancárias e administrativas', modo: 'mensal', ref: 90 },
  { id: 'placaTapume', nome: 'Placa, tapume e sinalização', modo: 'pctObra', ref: 0.3 },
];

/**
 * Referências de mercado. São o **fallback** embutido: em produção estes
 * valores vêm do Remote Config, para atualizar os benchmarks sem deploy.
 *
 * Tudo aqui é ponto de partida editável, não verdade absoluta. As alíquotas
 * tributárias em particular devem ser confirmadas com um contador.
 */
export const REFERENCIAS_PADRAO: Referencias = {
  versao: '1.0.0',
  dataReferencia: '12/2026',

  // Custo de obra por m² — material + mão de obra, como no R$/m² de mercado.
  custoM2Padrao: { popular: 2100, normal: 3000, alto: 4600 },
  // CUB por padrão, usado só como régua de comparação.
  cubM2Padrao: { popular: 1850, normal: 2550, alto: 3700 },
  // Preço de venda por m² — varia enormemente por bairro; é só um ponto de
  // partida. Fica em torno de 2,1x a 2,3x o custo de obra por m², que é a
  // ordem de grandeza necessária para o negócio fechar depois de terreno,
  // legalização, indiretos, contingência, corretagem e imposto.
  precoVendaM2Padrao: { popular: 4500, normal: 6500, alto: 10500 },

  pctItbi: 2,
  pctRegistro: 1.2,
  pctCorretagemCompra: 0,
  pctCorretagemVenda: 6,
  pctContingencia: 10,
  pctMaoObraImplicita: 40,
  pctEncargosFolha: 85,

  prazoObraMeses: 12,
  prazoVendaMeses: 6,

  marketing: 4000,
  cartorioVenda: 1500,
  // 20% líquido sobre o preço de venda já é um bom resultado para quem
  // constrói em pequena escala. 25% existe, mas é ambicioso como padrão.
  margemDesejada: 20,

  tributos: {
    // Ganho de capital da pessoa física, em faixas progressivas.
    pf: {
      faixas: [
        [5_000_000, 15],
        [10_000_000, 17.5],
        [30_000_000, 20],
        [Number.POSITIVE_INFINITY, 22.5],
      ],
    },
    // Lucro Presumido para atividade imobiliária (venda de imóvel construído).
    presumido: {
      irpjPresuncao: 8,
      irpjAliquota: 15,
      adicionalAliquota: 10,
      // R$ 20 mil por mês do período de apuração; trimestral = R$ 60 mil.
      limiteAdicional: 60_000,
      csllPresuncao: 12,
      csllAliquota: 9,
      pis: 0.65,
      cofins: 3,
    },
    // RET / patrimônio de afetação, alíquota única sobre a receita.
    ret: { aliquota: 4 },
  },

  metas: {
    margemVerde: 20,
    roiVerde: 25,
    margemAmarela: 12,
    desvioFisicoFinanceiro: 15,
  },

  cenarios: {
    pessimista: { dCusto: 15, dPreco: -10, dPrazoMeses: 6 },
    otimista: { dCusto: -5, dPreco: 5, dPrazoMeses: -2 },
  },

  etapas: ETAPAS_PADRAO,
  preObra: PRE_OBRA_PADRAO,
  indiretos: INDIRETOS_PADRAO,
};

/** Mescla referências parciais vindas do Remote Config sobre o padrão embutido. */
export function mesclarReferencias(
  parcial: Partial<Referencias> | null | undefined,
): Referencias {
  if (!parcial) return REFERENCIAS_PADRAO;
  return {
    ...REFERENCIAS_PADRAO,
    ...parcial,
    custoM2Padrao: { ...REFERENCIAS_PADRAO.custoM2Padrao, ...parcial.custoM2Padrao },
    cubM2Padrao: { ...REFERENCIAS_PADRAO.cubM2Padrao, ...parcial.cubM2Padrao },
    precoVendaM2Padrao: {
      ...REFERENCIAS_PADRAO.precoVendaM2Padrao,
      ...parcial.precoVendaM2Padrao,
    },
    tributos: {
      pf: { ...REFERENCIAS_PADRAO.tributos.pf, ...parcial.tributos?.pf },
      presumido: {
        ...REFERENCIAS_PADRAO.tributos.presumido,
        ...parcial.tributos?.presumido,
      },
      ret: { ...REFERENCIAS_PADRAO.tributos.ret, ...parcial.tributos?.ret },
    },
    metas: { ...REFERENCIAS_PADRAO.metas, ...parcial.metas },
    cenarios: { ...REFERENCIAS_PADRAO.cenarios, ...parcial.cenarios },
    etapas: parcial.etapas?.length ? parcial.etapas : REFERENCIAS_PADRAO.etapas,
    preObra: parcial.preObra?.length ? parcial.preObra : REFERENCIAS_PADRAO.preObra,
    indiretos: parcial.indiretos?.length
      ? parcial.indiretos
      : REFERENCIAS_PADRAO.indiretos,
  };
}
