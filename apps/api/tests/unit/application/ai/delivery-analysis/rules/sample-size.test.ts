import { describe, expect, it } from 'vitest';

import { calculateSampleSize } from '#src/application/ai/delivery-analysis/rules/sample-size.js';

describe('calculateSampleSize', () => {
  it('devolve 385 para 95% de confiança, proporção 0.5 e margem de 5%', () => {
    const size = calculateSampleSize({
      confidenceLevel: 0.95,
      expectedProportion: 0.5,
      marginOfError: 0.05,
    });

    expect(size).toBe(385);
  });

  it('exige uma amostra maior quando a margem de erro diminui', () => {
    const base = { confidenceLevel: 0.95, expectedProportion: 0.5 };

    expect(calculateSampleSize({ ...base, marginOfError: 0.03 })).toBeGreaterThan(
      calculateSampleSize({ ...base, marginOfError: 0.05 }),
    );
  });

  it('rejeita nível de confiança não suportado', () => {
    expect(() =>
      calculateSampleSize({ confidenceLevel: 0.8, expectedProportion: 0.5, marginOfError: 0.05 }),
    ).toThrow('Unsupported confidence level.');
  });

  it.each([0, 1])('rejeita proporção esperada fora do intervalo aberto (%s)', (proportion) => {
    expect(() =>
      calculateSampleSize({
        confidenceLevel: 0.95,
        expectedProportion: proportion,
        marginOfError: 0.05,
      }),
    ).toThrow('Expected proportion must be between 0 and 1.');
  });

  it.each([0, 1])('rejeita margem de erro fora do intervalo aberto (%s)', (margin) => {
    expect(() =>
      calculateSampleSize({
        confidenceLevel: 0.95,
        expectedProportion: 0.5,
        marginOfError: margin,
      }),
    ).toThrow('Margin of error must be between 0 and 1.');
  });
});
