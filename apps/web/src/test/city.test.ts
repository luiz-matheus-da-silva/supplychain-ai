import { describe, expect, it } from 'vitest';

import { formatCity, stripAccents } from '@/lib/city';

describe('nomes de cidades', () => {
  it.each([
    ['sao paulo', 'SP', 'São Paulo'],
    ['são paulo', 'SP', 'São Paulo'],
    ['sao paulo / sao paulo', 'SP', 'São Paulo'],
    ['lages - sc', 'SC', 'Lages'],
    ['angra dos reis rj', 'RJ', 'Angra dos Reis'],
    ["arraial d'ajuda (porto seguro)", 'BA', "Arraial d'Ajuda"],
    ['santa barbara d´oeste', 'SP', "Santa Barbara d'Oeste"],
  ])('%s (%s) vira %s', (raw, state, expected) => {
    expect(formatCity(raw, state)).toBe(expected);
  });

  it.each(['04482255', 'vendas@creditparts.com.br', 'sp', 'sp / sp', null])(
    'não trata %s como cidade',
    (raw) => {
      expect(formatCity(raw, 'SP')).toBeNull();
    },
  );

  it('tira os acentos do que vai para a busca', () => {
    expect(stripAccents('São José')).toBe('Sao Jose');
  });
});
