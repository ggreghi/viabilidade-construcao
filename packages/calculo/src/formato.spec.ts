import { describe, expect, it } from 'vitest';

import {
  formatarDigitavel,
  lerDigitado,
  mascararDigitacao,
  type TipoNumero,
} from './formato.js';

/** Aplica a máscara com o cursor onde está a barra `|` e devolve no mesmo formato. */
function digitar(comCursor: string, tipo: TipoNumero = 'moeda'): string {
  const cursor = comCursor.indexOf('|');
  const r = mascararDigitacao(comCursor.replace('|', ''), cursor, tipo);
  return `${r.texto.slice(0, r.cursor)}|${r.texto.slice(r.cursor)}`;
}

describe('12. máscara de digitação', () => {
  it.each([
    ['4|', '4|'],
    ['4500|', '4.500|'],
    ['450000|', '450.000|'],
    ['1234567|', '1.234.567|'],
    ['450.000|', '450.000|'],
    ['1.2345|', '12.345|'],
    ['1234,5|', '1.234,5|'],
    ['1234,567|', '1.234,56|'],
    ['1,2,3|', '1,23|'],
    [',|', '0,|'],
    ['007|', '7|'],
    ['0,5|', '0,5|'],
    ['-1234|', '-1.234|'],
    ['|', '|'],
    ['-|', '-|'],
  ])('dinheiro: "%s" vira "%s"', (entrada, esperado) => {
    expect(digitar(entrada)).toBe(esperado);
  });

  it.each([
    ['45|0.000', '45|0.000'],
    ['2|1.000', '2|1.000'],
    ['1.2|4', '12|4'],
    ['9999|', '9.999|'],
    ['1.234,|', '1.234,|'],
  ])('mantém o cursor depois do mesmo dígito: "%s" → "%s"', (entrada, esperado) => {
    expect(digitar(entrada)).toBe(esperado);
  });

  it('percentual e coeficiente tratam o ponto como vírgula', () => {
    expect(digitar('6.5|', 'percentual')).toBe('6,5|');
    expect(digitar('1.5|', 'numero')).toBe('1,5|');
  });

  it('onde o ponto é vírgula, não há ponto de milhar (regressão: 1250 virava 1,25)', () => {
    expect(digitar('1250|', 'numero')).toBe('1250|');
    expect(digitar('1250|', 'meses')).toBe('1250|');
    expect(lerDigitado('1250', 'numero').valor).toBe(1250);
  });

  it.each([
    ['12500', 'numero', '12500', 12_500],
    ['1250,5', 'numero', '1250,5', 1_250.5],
    ['6.5', 'percentual', '6,5', 6.5],
    ['12500', 'moeda', '12.500', 12_500],
    ['1234,56', 'moeda', '1.234,56', 1_234.56],
  ] as const)('tecla a tecla, "%s" em %s fica "%s" e vale %d', (teclas, tipo, texto, valor) => {
    let campo = '';
    for (const tecla of teclas) campo = mascararDigitacao(campo + tecla, campo.length + 1, tipo).texto;
    expect(campo).toBe(texto);
    expect(lerDigitado(campo, tipo).valor).toBeCloseTo(valor, 6);
  });

  it('apagar o último dígito de um número grande não muda a escala', () => {
    const numero = formatarDigitavel(1250, 'numero');
    expect(lerDigitado(mascararDigitacao(numero.slice(0, -1), numero.length - 1, 'numero').texto, 'numero').valor).toBe(125);
    const moeda = formatarDigitavel(1250, 'moeda');
    expect(lerDigitado(mascararDigitacao(moeda.slice(0, -1), moeda.length - 1, 'moeda').texto, 'moeda').valor).toBe(125);
  });

  it('meses não aceitam casa decimal: o que vem depois da vírgula é descartado', () => {
    expect(digitar('12,5|', 'meses')).toBe('12,|');
    expect(lerDigitado('12,5', 'meses').valor).toBe(12);
  });

  it('texto com letra é atalho e fica como foi digitado', () => {
    expect(digitar('450 mi|')).toBe('450 mi|');
    expect(digitar('1,2m|i')).toBe('1,2m|i');
  });
});

describe('13. leitura do que foi digitado no campo', () => {
  it.each([
    ['450.000', 'numero', 450_000],
    ['1.234,56', 'numero', 1_234.56],
    ['450 mil', 'atalho', 450_000],
    ['450k', 'atalho', 450_000],
    ['1,2mi', 'atalho', 1_200_000],
    ['2kk', 'atalho', 2_000_000],
    ['1 milhão', 'atalho', 1_000_000],
    ['R$ 1.234,56', 'atalho', 1_234.56],
  ] as const)('"%s" é %s e vale %d', (entrada, situacao, valor) => {
    const r = lerDigitado(entrada, 'moeda');
    expect(r.situacao).toBe(situacao);
    expect(r.valor).toBeCloseTo(valor, 2);
  });

  it.each(['', '   ', '-'])('"%s" é vazio — e vazio é referência, não zero', (entrada) => {
    expect(lerDigitado(entrada, 'moeda')).toEqual({ situacao: 'vazio', valor: null });
  });

  it.each(['duzentos mil', '12 mil reais', 'abc', 'R$', 'mil'])(
    '"%s" é inválido, em vez de virar outro número sem avisar',
    (entrada) => {
      expect(lerDigitado(entrada, 'moeda')).toEqual({ situacao: 'invalido', valor: null });
    },
  );

  it('aceita a unidade digitada junto, que o campo já mostra ao lado', () => {
    expect(lerDigitado('250 m²', 'area').valor).toBe(250);
    expect(lerDigitado('250m2', 'area').valor).toBe(250);
    expect(lerDigitado('6,5%', 'percentual').valor).toBe(6.5);
    expect(lerDigitado('12 meses', 'meses').valor).toBe(12);
  });

  it('zero digitado é zero, não referência', () => {
    expect(lerDigitado('0', 'moeda')).toEqual({ situacao: 'numero', valor: 0 });
  });
});

describe('14. formato dentro do campo', () => {
  it.each([
    [180_000, 'moeda', '180.000'],
    [1_234.5, 'moeda', '1.234,50'],
    [1_234.001, 'moeda', '1.234'],
    [-5_000, 'moeda', '-5.000'],
    [1_250, 'area', '1.250'],
    [6.5, 'percentual', '6,5'],
    [1.5, 'numero', '1,5'],
    [1_250, 'numero', '1250'],
    [12, 'meses', '12'],
    [1_200, 'meses', '1200'],
    [null, 'moeda', ''],
    [Number.NaN, 'moeda', ''],
  ] as const)('%d em %s aparece como "%s"', (valor, tipo, esperado) => {
    expect(formatarDigitavel(valor, tipo)).toBe(esperado);
  });

  it.each([
    [180_000, 'moeda'],
    [1_234.5, 'moeda'],
    [-5_000, 'moeda'],
    [1_250, 'area'],
    [6.25, 'percentual'],
    [1.5, 'numero'],
    [1_250, 'numero'],
    [12_500.5, 'numero'],
    [1_500, 'percentual'],
    [12, 'meses'],
    [1_200, 'meses'],
  ] as const)('%d em %s volta igual: focar o campo não muda o texto', (valor, tipo) => {
    const texto = formatarDigitavel(valor, tipo);
    expect(mascararDigitacao(texto, texto.length, tipo).texto).toBe(texto);
    expect(lerDigitado(texto, tipo).valor).toBeCloseTo(valor, 6);
  });
});
