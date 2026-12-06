/**
 * Tipos do domínio "construir para vender".
 *
 * Convenção central do sistema: qualquer campo numérico do tipo `Informado`
 * aceita `null`, e `null` significa literalmente "não sei, use a referência de
 * mercado". Isso é o que permite o usuário abrir o app sem saber nenhum número
 * e ainda assim receber um orçamento e um veredito de viabilidade.
 */
export type Informado = number | null;

export type Padrao = 'popular' | 'normal' | 'alto';

export type RegimeTributario = 'pf' | 'presumido' | 'ret';

export type ModeloMaoObra = 'empreitada' | 'direta' | 'mista';

export type StatusProjeto =
  | 'prospeccao'
  | 'viabilidadeAprovada'
  | 'emObra'
  | 'aVenda'
  | 'vendido'
  | 'descartado';

/** Como o valor de referência de uma linha de custo é calculado. */
export type ModoReferencia =
  | 'pctObra' // percentual do custo de obra
  | 'pctTerreno' // percentual do valor do terreno
  | 'mensal' // valor por mês, multiplicado pelo prazo de obra
  | 'fixo'; // valor absoluto em reais

// ---------------------------------------------------------------------------
// Linhas de custo genéricas (pré-obra e indiretos)
// ---------------------------------------------------------------------------

export interface LinhaCusto {
  id: string;
  nome: string;
  modo: ModoReferencia;
  /** Base da referência: percentual, valor mensal ou valor fixo. */
  ref: number;
  /** `null` = usar a referência. */
  valor: Informado;
  /** Quanto já foi efetivamente pago desta linha. */
  pago: number;
  nota?: string;
  /** Marca os custos que iniciantes quase sempre esquecem. */
  destaque?: boolean;
  /** Itens condicionais (AVCB, desmembramento) começam desligados. */
  aplicavel: boolean;
}

// ---------------------------------------------------------------------------
// Orçamento de obra
// ---------------------------------------------------------------------------

export interface Etapa {
  id: string;
  nome: string;
  /** Participação típica desta etapa no custo de obra, em %. */
  pct: number;
  /** `null` = `pct` aplicado sobre o orçamento de referência. */
  orcado: Informado;
  /** Já contratado ou pedido, ainda não pago. */
  comprometido: number;
  /** Efetivamente pago. */
  realizado: number;
  /** Avanço físico de 0 a 100. */
  fisico: number;
  /** Posição da etapa no prazo de obra, de 0 a 1 — gera a curva S. */
  inicioRel: number;
  fimRel: number;
}

export interface PessoaEquipe {
  id: string;
  funcao: string;
  tipo: 'diaria' | 'mensal';
  valor: number;
  qtd: number;
  diasMes: Informado;
  meses: Informado;
}

export interface MaoObra {
  modelo: ModeloMaoObra;
  /**
   * Percentual do orçamento de obra que corresponde a mão de obra.
   * O orçamento por etapa já embute material + mão de obra (é assim que o
   * CUB e o R$/m² de mercado funcionam), então a mão de obra informada aqui
   * não é somada: ela entra como **ajuste** contra este percentual implícito.
   */
  pctImplicita: Informado;
  empreitadaValor: Informado;
  empreitadaM2: Informado;
  /** Acréscimo quando o empreiteiro repassa a retenção de INSS. */
  pctAcrescimoInss: Informado;
  equipe: PessoaEquipe[];
  /** Encargos sobre folha, em % — referência 85%. */
  pctEncargos: Informado;
  mestreMensal: Informado;
  mesesMestre: Informado;
  epiAlimentacaoTransporte: Informado;
}

// ---------------------------------------------------------------------------
// Terreno, financiamento e venda
// ---------------------------------------------------------------------------

export interface Terreno {
  preco: Informado;
  pctItbi: Informado;
  pctRegistro: Informado;
  pctCorretagemCompra: Informado;
  certidoes: Informado;
  demolicaoLimpeza: Informado;
  terraplanagem: Informado;
  sondagem: Informado;
}

export interface Financiamento {
  valor: Informado;
  /** Taxa de juros ao mês, em %. */
  taxaMensal: Informado;
  meses: Informado;
}

export interface Venda {
  /** Preço de venda por m² praticado no bairro. */
  precoMercadoM2: Informado;
  /** `null` = `precoMercadoM2` × área construída. */
  precoVenda: Informado;
  pctCorretagem: Informado;
  marketing: Informado;
  cartorio: Informado;
  regime: RegimeTributario;
  /** Margem líquida desejada, em %. */
  margemDesejada: Informado;
}

// ---------------------------------------------------------------------------
// Projeto
// ---------------------------------------------------------------------------

export interface Projeto {
  id: string;
  apelido: string;
  status: StatusProjeto;
  endereco: string;
  bairro: string;
  cidade: string;

  areaTerreno: Informado;
  areaConstruida: Informado;
  unidades: number;
  pavimentos: number;
  quartos: Informado;
  banheiros: Informado;
  padrao: Padrao;
  taxaOcupacao: Informado;
  coefAproveitamento: Informado;

  /** Custo de obra por m² usado como base do orçamento. `null` = referência do padrão. */
  custoM2Ref: Informado;
  prazoObraMeses: Informado;
  prazoVendaMeses: Informado;
  capitalProprio: Informado;
  /** Ativa o modo "ainda estou procurando terreno" → calcula o teto de compra. */
  terrenoProcurando: boolean;

  terreno: Terreno;
  preObra: LinhaCusto[];
  etapas: Etapa[];
  indiretos: LinhaCusto[];
  maoObra: MaoObra;
  pctContingencia: Informado;
  financiamento: Financiamento;
  venda: Venda;

  criadoEm?: string;
  atualizadoEm?: string;
}

// ---------------------------------------------------------------------------
// Sensibilidade e referências de mercado
// ---------------------------------------------------------------------------

export interface Sensibilidade {
  /** Variação do custo de obra, em % (+10 = obra 10% mais caro). */
  dCusto: number;
  /** Variação do preço de venda, em %. */
  dPreco: number;
  /** Meses adicionais até vender. */
  dPrazoMeses: number;
}

export interface EtapaReferencia {
  id: string;
  nome: string;
  pct: number;
  inicioRel: number;
  fimRel: number;
}

export interface LinhaReferencia {
  id: string;
  nome: string;
  modo: ModoReferencia;
  ref: number;
  nota?: string;
  destaque?: boolean;
  aplicavel?: boolean;
}

export interface Referencias {
  versao: string;
  /** Mês/ano a que estes valores se referem — sempre exibido ao usuário. */
  dataReferencia: string;

  custoM2Padrao: Record<Padrao, number>;
  cubM2Padrao: Record<Padrao, number>;
  precoVendaM2Padrao: Record<Padrao, number>;

  pctItbi: number;
  pctRegistro: number;
  pctCorretagemCompra: number;
  pctCorretagemVenda: number;
  pctContingencia: number;
  pctMaoObraImplicita: number;
  pctEncargosFolha: number;

  prazoObraMeses: number;
  prazoVendaMeses: number;

  marketing: number;
  cartorioVenda: number;
  margemDesejada: number;

  tributos: {
    pf: { faixas: Array<[limite: number, aliquota: number]> };
    presumido: {
      irpjPresuncao: number;
      irpjAliquota: number;
      adicionalAliquota: number;
      limiteAdicional: number;
      csllPresuncao: number;
      csllAliquota: number;
      pis: number;
      cofins: number;
    };
    ret: { aliquota: number };
  };

  metas: {
    margemVerde: number;
    roiVerde: number;
    margemAmarela: number;
    desvioFisicoFinanceiro: number;
  };

  cenarios: {
    pessimista: Sensibilidade;
    otimista: Sensibilidade;
  };

  etapas: EtapaReferencia[];
  preObra: LinhaReferencia[];
  indiretos: LinhaReferencia[];
}

// ---------------------------------------------------------------------------
// Resultado do cálculo
// ---------------------------------------------------------------------------

export interface EtapaCalculada extends Etapa {
  /** Valor orçado já resolvido (informado ou referência). */
  orcadoEfetivo: number;
  /** Orçado após aplicar a sensibilidade de custo. */
  orcadoSensibilizado: number;
  /** `realizado / orcadoEfetivo` em %. */
  avancoFinanceiro: number;
  estourou: boolean;
  desvio: number;
  /** Dinheiro saindo mais rápido do que a obra anda. */
  alertaRitmo: boolean;
  estimado: boolean;
}

export interface DetalheTributo {
  regime: RegimeTributario;
  total: number;
  pctSobreReceita: number;
  itens: Array<{ nome: string; valor: number }>;
  base?: number;
}

export interface FluxoMes {
  mes: number;
  saida: number;
  entrada: number;
  saldo: number;
  acumulado: number;
  /** Avanço financeiro acumulado da obra, em % — usado na curva S. */
  avancoAcumulado: number;
}

export type NivelAlerta = 'erro' | 'atencao' | 'info';

export interface Alerta {
  nivel: NivelAlerta;
  titulo: string;
  detalhe: string;
}

export type Semaforo = 'verde' | 'amarelo' | 'vermelho';

export interface Cenario {
  nome: string;
  sensibilidade: Sensibilidade;
  custoTotal: number;
  precoVenda: number;
  lucroLiquido: number;
  margemLiquida: number;
  roiAnualizado: number;
  semaforo: Semaforo;
}

export interface Resultado {
  area: number;
  custoM2Referencia: number;
  obraReferencia: number;

  etapas: EtapaCalculada[];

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
  custoPorM2: number;
  /** Comparação do custo por m² com o CUB de referência, em %. */
  desvioSobreCub: number;

  precoVenda: number;
  precoVendaPorM2: number;
  custoVendaFixo: number;
  corretagem: number;
  tributo: DetalheTributo;

  lucroBruto: number;
  lucroLiquido: number;
  margemLiquida: number;

  capitalInvestido: number;
  roi: number;
  roiAnualizado: number;
  prazoObraMeses: number;
  prazoTotalMeses: number;
  paybackMeses: number | null;

  precoEquilibrio: number | null;
  precoAlvo: number | null;
  margemDesejada: number;
  tetoDoTerreno: number | null;

  fluxo: FluxoMes[];
  picoDeCaixa: number;
  mesDoPico: number;

  rupturaCustoPct: number | null;
  rupturaPrecoPct: number | null;

  semaforo: Semaforo;
  veredito: string;
  motivos: string[];
  /** Percentual do custo total que ainda vem de estimativa, não de valor informado. */
  pctEstimado: number;
  alertas: Alerta[];
}
