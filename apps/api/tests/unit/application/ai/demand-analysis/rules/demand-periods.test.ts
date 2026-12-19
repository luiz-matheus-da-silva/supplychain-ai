import { describe, expect, it } from 'vitest';

import {
  MAX_PERIOD_DAYS,
  MIN_PERIOD_DAYS,
} from '#src/application/ai/demand-analysis/rules/demand-constants.js';
import { validateDemandPeriods } from '#src/application/ai/demand-analysis/rules/demand-periods.js';

import { period } from './demand-test-helpers.js';

describe('validateDemandPeriods', () => {
  it('aceita dois períodos válidos e separados', () => {
    expect(
      validateDemandPeriods({
        current: period('2018-01-01', '2018-06-30'),
        comparison: period('2017-01-01', '2017-06-30'),
      }),
    ).toEqual([]);
  });

  it('aceita períodos vizinhos, um logo depois do outro', () => {
    expect(
      validateDemandPeriods({
        current: period('2018-02-01', '2018-02-28'),
        comparison: period('2018-01-01', '2018-01-31'),
      }),
    ).toEqual([]);
  });

  it('recusa períodos que se sobrepõem, mesmo por um dia', () => {
    const issues = validateDemandPeriods({
      current: period('2018-02-01', '2018-02-28'),
      comparison: period('2018-01-01', '2018-02-01'),
    });

    expect(issues).toEqual(['Os períodos não podem se sobrepor.']);
  });

  it('recusa um período contido no outro', () => {
    expect(
      validateDemandPeriods({
        current: period('2018-01-01', '2018-12-31'),
        comparison: period('2018-03-01', '2018-03-31'),
      }),
    ).toEqual(['Os períodos não podem se sobrepor.']);
  });

  it('recusa período com data final anterior à inicial', () => {
    const issues = validateDemandPeriods({
      current: { from: new Date('2018-02-01T00:00:00Z'), to: new Date('2018-01-01T00:00:00Z') },
      comparison: period('2017-01-01', '2017-06-30'),
    });

    expect(issues[0]).toMatch(/Período atual: a data final/);
  });

  it(`exige ao menos ${MIN_PERIOD_DAYS} dias em cada período, com o nome do período na mensagem`, () => {
    // 6 dias, abaixo do mínimo.
    const issues = validateDemandPeriods({
      current: period('2018-01-01', '2018-01-06'),
      comparison: period('2017-01-01', '2017-06-30'),
    });

    expect(issues).toEqual([
      `Período atual: precisa ter ao menos ${MIN_PERIOD_DAYS} dias (tem 6).`,
    ]);
    // Exatamente 7 dias passa.
    expect(
      validateDemandPeriods({
        current: period('2018-01-01', '2018-01-07'),
        comparison: period('2017-01-01', '2017-06-30'),
      }),
    ).toEqual([]);
  });

  it(`limita cada período a ${MAX_PERIOD_DAYS} dias`, () => {
    const issues = validateDemandPeriods({
      current: period('2018-01-01', '2018-06-30'),
      comparison: period('2014-01-01', '2017-06-30'),
    });

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatch(/^Período de comparação: pode ter no máximo 1096 dias/);
  });

  it('reporta os dois períodos inválidos e não acusa sobreposição por cima', () => {
    const issues = validateDemandPeriods({
      current: period('2018-01-01', '2018-01-03'),
      comparison: period('2018-01-02', '2018-01-04'),
    });

    expect(issues).toHaveLength(2);
    expect(issues.join(' ')).not.toMatch(/sobrepor/);
  });
});
