import { onCall, HttpsError } from 'firebase-functions/v2/https';
import PDFDocument from 'pdfkit';
import {
  calcular,
  dinheiro,
  meses as fmtMeses,
  metrosQuadrados,
  montarCenarios,
  pct,
  type Resultado,
} from '@construcao/calculo';

import { storage } from './firebase.js';
import { carregarProjeto, carregarReferencias, papelDe } from './projeto.js';

const TINTA = '#1f2933';
const SUAVE = '#6b7280';
const LINHA = '#d6dbe1';
const CORES_SEMAFORO: Record<Resultado['semaforo'], string> = {
  verde: '#1b7f4b',
  amarelo: '#9a6b00',
  vermelho: '#b02a2a',
};
const ROTULO_SEMAFORO: Record<Resultado['semaforo'], string> = {
  verde: 'VALE CONSTRUIR',
  amarelo: 'DÁ LUCRO, MAS COM POUCA FOLGA',
  vermelho: 'NÃO VALE CONSTRUIR COMO ESTÁ',
};

/**
 * Resumo de viabilidade de uma página, em PDF.
 *
 * É o documento que se leva ao banco, ao sócio ou ao contador, então precisa
 * ser compreensível por quem nunca abriu o sistema: o veredito em uma frase, os
 * indicadores com o nome em português, e de onde vem cada número.
 */
export const gerarRelatorioViabilidade = onCall<{ projetoId: string }>(
  { cors: true },
  async (requisicao) => {
    const uid = requisicao.auth?.uid;
    if (!uid) throw new HttpsError('unauthenticated', 'Entre na sua conta para gerar o relatório.');

    const projetoId = requisicao.data?.projetoId;
    if (!projetoId) throw new HttpsError('invalid-argument', 'Informe o projeto.');

    const projeto = await carregarProjeto(projetoId);
    if (!projeto) throw new HttpsError('not-found', 'Projeto não encontrado.');
    if (!papelDe(projeto, uid)) {
      throw new HttpsError('permission-denied', 'Você não tem acesso a este projeto.');
    }

    const refs = await carregarReferencias();
    const resultado = calcular(projeto, refs);
    const cenarios = montarCenarios(projeto, refs);

    const pdf = await montarPdf(projeto.apelido, projeto, resultado, cenarios, refs.dataReferencia);

    const caminho = `relatorios/${projetoId}/viabilidade-${Date.now()}.pdf`;
    await storage.bucket().file(caminho).save(pdf, {
      contentType: 'application/pdf',
      metadata: { cacheControl: 'private, max-age=0' },
    });

    return { caminho, geradoEm: new Date().toISOString() };
  },
);

type Cenarios = ReturnType<typeof montarCenarios>;

async function montarPdf(
  titulo: string,
  projeto: Awaited<ReturnType<typeof carregarProjeto>> & object,
  r: Resultado,
  cenarios: Cenarios,
  dataReferencia: string,
): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: 36, info: { Title: `Viabilidade — ${titulo}` } });
  const pedacos: Buffer[] = [];
  doc.on('data', (p: Buffer) => pedacos.push(p));
  const pronto = new Promise<Buffer>((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(pedacos)));
  });

  const L = doc.page.margins.left;
  const largura = doc.page.width - L - doc.page.margins.right;

  // ---- Cabeçalho ----------------------------------------------------------
  doc.fillColor(TINTA).font('Helvetica-Bold').fontSize(17).text(titulo, L, 40);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(SUAVE)
    .text(
      [
        [projeto.bairro, projeto.cidade].filter(Boolean).join(', '),
        `${metrosQuadrados(r.area)} construídos`,
        `padrão ${projeto.padrao}`,
        `${fmtMeses(r.prazoObraMeses)} de obra + ${fmtMeses(r.prazoTotalMeses - r.prazoObraMeses)} de venda`,
      ]
        .filter(Boolean)
        .join('  ·  '),
    );

  // ---- Veredito -----------------------------------------------------------
  let y = doc.y + 12;
  const cor = CORES_SEMAFORO[r.semaforo];
  doc.roundedRect(L, y, largura, 62, 5).fillColor(cor).fillOpacity(0.07).fill().fillOpacity(1);
  doc.roundedRect(L, y, 4, 62, 2).fillColor(cor).fill();
  doc
    .fillColor(cor)
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(ROTULO_SEMAFORO[r.semaforo], L + 14, y + 9, { width: largura - 28 });
  doc
    .fillColor(TINTA)
    .font('Helvetica')
    .fontSize(9.5)
    .text(r.veredito, L + 14, y + 24, { width: largura - 28, lineGap: 1.5 });

  // ---- Indicadores --------------------------------------------------------
  y += 74;
  const indicadores: Array<[string, string, string]> = [
    ['Custo total do projeto', dinheiro(r.custoTotal), 'terreno, obra, legalização, indiretos e contingência'],
    ['Custo por m² construído', dinheiro(r.custoPorM2), `${pct(Math.abs(r.desvioSobreCub))} ${r.desvioSobreCub >= 0 ? 'acima' : 'abaixo'} do CUB de referência`],
    ['Preço de venda previsto', dinheiro(r.precoVenda), `${dinheiro(r.precoVendaPorM2)} por m²`],
    ['Lucro líquido', dinheiro(r.lucroLiquido), 'depois de corretagem e imposto'],
    ['Margem líquida', pct(r.margemLiquida), 'sobre o preço de venda'],
    ['Retorno anualizado', pct(r.roiAnualizado), `sobre ${dinheiro(r.capitalInvestido)} de capital próprio`],
    ['Preço de equilíbrio', dinheiro(r.precoEquilibrio), 'abaixo disso você perde dinheiro'],
    ['Preço para a margem alvo', dinheiro(r.precoAlvo), `para ${pct(r.margemDesejada)} de margem`],
    ['Teto para o terreno', dinheiro(r.tetoDoTerreno), 'o máximo que o projeto suporta pagar'],
    ['Caixa máximo necessário', dinheiro(r.picoDeCaixa), `no mês ${r.mesDoPico} da obra`],
    ['Retorno do capital', r.paybackMeses ? fmtMeses(r.paybackMeses) : '—', 'tempo até recuperar o investido'],
    ['Imposto sobre a venda', dinheiro(r.tributo.total), `${r.tributo.regime === 'pf' ? 'pessoa física' : r.tributo.regime === 'presumido' ? 'Lucro Presumido' : 'RET'} · ${pct(r.tributo.pctSobreReceita)} da receita`],
  ];

  const colunas = 3;
  const larguraCard = (largura - 10 * (colunas - 1)) / colunas;
  indicadores.forEach(([rotulo, valor, nota], i) => {
    const cx = L + (i % colunas) * (larguraCard + 10);
    const cy = y + Math.floor(i / colunas) * 56;
    doc.roundedRect(cx, cy, larguraCard, 50, 4).strokeColor(LINHA).lineWidth(0.7).stroke();
    doc.fillColor(SUAVE).font('Helvetica').fontSize(6.8).text(rotulo.toUpperCase(), cx + 8, cy + 7, { width: larguraCard - 16 });
    doc.fillColor(TINTA).font('Helvetica-Bold').fontSize(12.5).text(valor, cx + 8, cy + 18, { width: larguraCard - 16 });
    doc.fillColor(SUAVE).font('Helvetica').fontSize(6.6).text(nota, cx + 8, cy + 35, { width: larguraCard - 16 });
  });

  y += Math.ceil(indicadores.length / colunas) * 56 + 6;

  // ---- Composição do custo ------------------------------------------------
  const composicao: Array<[string, number]> = [
    ['Terreno, ITBI e registro', r.custoTerreno],
    ['Projetos e legalização', r.custoPreObra],
    ['Obra', r.custoObraDireta + r.ajusteMaoObra],
    ['Custos indiretos', r.custoIndireto],
    ['Contingência', r.contingencia],
    ['Custo financeiro', r.custoFinanceiro],
  ];
  const custosVenda: Array<[string, number]> = [
    ['Corretagem', r.corretagem],
    ['Marketing e cartório', r.custoVendaFixo],
    ['Imposto sobre o lucro', r.tributo.total],
  ];

  y = secaoTabela(doc, L, y, largura / 2 - 6, 'Onde vai o dinheiro até a chave na mão', composicao, r.custoTotal);
  secaoTabela(doc, L + largura / 2 + 6, y - alturaTabela(composicao), largura / 2 - 6, 'Custos que só aparecem na venda', custosVenda, r.precoVenda);

  // ---- Cenários -----------------------------------------------------------
  y += 10;
  doc.fillColor(TINTA).font('Helvetica-Bold').fontSize(9).text('Se as coisas saírem diferente do planejado', L, y);
  y = doc.y + 5;
  const colCenario = largura / 4;
  ['Cenário', 'Custo total', 'Lucro líquido', 'Margem'].forEach((h, i) => {
    doc.fillColor(SUAVE).font('Helvetica-Bold').fontSize(7).text(h.toUpperCase(), L + i * colCenario, y, { width: colCenario - 6 });
  });
  y += 11;
  for (const c of cenarios) {
    doc.moveTo(L, y - 2).lineTo(L + largura, y - 2).strokeColor(LINHA).lineWidth(0.5).stroke();
    const valores = [c.nome, dinheiro(c.custoTotal), dinheiro(c.lucroLiquido), pct(c.margemLiquida)];
    valores.forEach((valor, i) => {
      doc
        .fillColor(i === 3 ? CORES_SEMAFORO[c.semaforo] : TINTA)
        .font(i === 0 || i === 3 ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8.5)
        .text(valor, L + i * colCenario, y + 1, { width: colCenario - 6 });
    });
    y += 14;
  }

  if (r.rupturaCustoPct !== null && r.rupturaPrecoPct !== null) {
    doc
      .fillColor(TINTA)
      .font('Helvetica')
      .fontSize(8.5)
      .text(
        `Ponto de ruptura: o lucro zera se a obra estourar ${pct(r.rupturaCustoPct)} ou se o preço de venda cair ${pct(r.rupturaPrecoPct)}.`,
        L,
        y + 3,
        { width: largura },
      );
    y = doc.y;
  }

  // ---- Rodapé -------------------------------------------------------------
  const rodape = doc.page.height - doc.page.margins.bottom - 26;
  doc.moveTo(L, rodape).lineTo(L + largura, rodape).strokeColor(LINHA).lineWidth(0.5).stroke();
  doc
    .fillColor(SUAVE)
    .font('Helvetica')
    .fontSize(6.8)
    .text(
      `Gerado em ${new Date().toLocaleDateString('pt-BR')}. ${pct(r.pctEstimado)} do custo total ainda vem de referência de mercado (base ${dataReferencia}), não de orçamento fechado. ` +
        'Alíquotas e índices são valores de referência editáveis: confirme com seu contador e com o engenheiro responsável antes de decidir.',
      L,
      rodape + 6,
      { width: largura, lineGap: 1 },
    );

  doc.end();
  return pronto;
}

function alturaTabela(linhas: Array<[string, number]>): number {
  return 16 + linhas.length * 13 + 15;
}

function secaoTabela(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  largura: number,
  titulo: string,
  linhas: Array<[string, number]>,
  total: number,
): number {
  doc.fillColor(TINTA).font('Helvetica-Bold').fontSize(9).text(titulo, x, y, { width: largura });
  let cursor = y + 16;
  for (const [nome, valor] of linhas) {
    const share = total > 0 ? (valor / total) * 100 : 0;
    doc.fillColor(TINTA).font('Helvetica').fontSize(8).text(nome, x, cursor, { width: largura * 0.52 });
    doc.font('Helvetica-Bold').text(dinheiro(valor), x + largura * 0.52, cursor, { width: largura * 0.3, align: 'right' });
    doc.fillColor(SUAVE).font('Helvetica').fontSize(7).text(pct(share), x + largura * 0.84, cursor + 0.6, { width: largura * 0.16, align: 'right' });
    cursor += 13;
  }
  doc.moveTo(x, cursor).lineTo(x + largura, cursor).strokeColor(LINHA).lineWidth(0.5).stroke();
  doc.fillColor(TINTA).font('Helvetica-Bold').fontSize(8.5).text('Total', x, cursor + 3, { width: largura * 0.52 });
  doc.text(dinheiro(linhas.reduce((s, [, v]) => s + v, 0)), x + largura * 0.52, cursor + 3, { width: largura * 0.48, align: 'right' });
  return cursor + 15;
}
