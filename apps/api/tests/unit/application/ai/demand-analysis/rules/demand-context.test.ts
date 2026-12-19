import { describe, expect, it } from 'vitest';

import {
  hasDurationMismatch,
  isSameSeason,
} from '#src/application/ai/demand-analysis/rules/demand-context.js';

import { period } from './demand-test-helpers.js';

describe('isSameSeason', () => {
  it('o mesmo semestre de anos diferentes é a mesma época', () => {
    expect(
      isSameSeason({
        current: period('2018-01-01', '2018-06-30'),
        comparison: period('2017-01-01', '2017-06-30'),
      }),
    ).toBe(true);
  });

  it('vale também quando o período de comparação é o mais novo', () => {
    expect(
      isSameSeason({
        current: period('2017-01-01', '2017-06-30'),
        comparison: period('2018-01-01', '2018-06-30'),
      }),
    ).toBe(true);
  });

  it('novembro contra dezembro não é a mesma época (Black Friday)', () => {
    expect(
      isSameSeason({
        current: period('2017-12-01', '2017-12-31'),
        comparison: period('2017-11-01', '2017-11-30'),
      }),
    ).toBe(false);
  });

  it('meses seguidos do mesmo ano não são a mesma época', () => {
    expect(
      isSameSeason({
        current: period('2018-02-01', '2018-02-28'),
        comparison: period('2018-01-01', '2018-01-31'),
      }),
    ).toBe(false);
  });

  it('aceita a tolerância de 7 dias e recusa 8', () => {
    // Comparação deslocada 12 meses começa 7 dias depois do atual: dentro da tolerância.
    expect(
      isSameSeason({
        current: period('2018-01-01', '2018-06-30'),
        comparison: period('2017-01-08', '2017-07-07'),
      }),
    ).toBe(true);
    // 8 dias de diferença no início: fora.
    expect(
      isSameSeason({
        current: period('2018-01-01', '2018-06-30'),
        comparison: period('2017-01-09', '2017-07-08'),
      }),
    ).toBe(false);
  });

  it('exige que o FIM também coincida, e não só o início', () => {
    // Mesmo início, mas um período dura o dobro do outro.
    expect(
      isSameSeason({
        current: period('2018-01-01', '2018-12-31'),
        comparison: period('2017-01-01', '2017-06-30'),
      }),
    ).toBe(false);
  });

  it('reconhece dois anos de distância', () => {
    expect(
      isSameSeason({
        current: period('2018-03-01', '2018-03-31'),
        comparison: period('2016-03-01', '2016-03-31'),
      }),
    ).toBe(true);
  });
});

describe('hasDurationMismatch', () => {
  it('janeiro (31 dias) contra fevereiro (28) não conta: 9,7% é menos que 10%', () => {
    expect(
      hasDurationMismatch({
        current: period('2018-01-01', '2018-01-31'),
        comparison: period('2018-02-01', '2018-02-28'),
      }),
    ).toBe(false);
  });

  it('um mês contra dois meses conta', () => {
    expect(
      hasDurationMismatch({
        current: period('2018-01-01', '2018-01-31'),
        comparison: period('2017-11-01', '2017-12-31'),
      }),
    ).toBe(true);
  });

  it('durações iguais não contam', () => {
    expect(
      hasDurationMismatch({
        current: period('2018-01-01', '2018-06-30'),
        comparison: period('2017-01-01', '2017-06-30'),
      }),
    ).toBe(false);
  });
});
