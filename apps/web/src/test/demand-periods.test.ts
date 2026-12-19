import { describe, expect, it } from 'vitest';

import {
  daysIn,
  periodProblems,
  precedingRange,
  sameRangeLastYear,
} from '@/features/ai-insights/demand-periods';

describe('demand-periods', () => {
  it('conta os dois extremos', () => {
    expect(daysIn({ from: '2018-01-01', to: '2018-01-31' })).toBe(31);
    expect(daysIn({ from: '2018-01-01', to: '2018-01-01' })).toBe(1);
  });

  it('mesmo período do ano anterior, inclusive em 29 de fevereiro', () => {
    expect(sameRangeLastYear({ from: '2018-01-01', to: '2018-06-30' })).toEqual({
      from: '2017-01-01',
      to: '2017-06-30',
    });
    expect(sameRangeLastYear({ from: '2016-02-01', to: '2016-02-29' })).toEqual({
      from: '2015-02-01',
      to: '2015-02-28',
    });
  });

  it('período imediatamente anterior tem a mesma duração e termina na véspera', () => {
    const before = precedingRange({ from: '2018-03-01', to: '2018-03-31' });

    expect(before).toEqual({ from: '2018-01-29', to: '2018-02-28' });
    expect(daysIn(before)).toBe(31);
  });

  it('aponta datas faltando, período curto e longo, e sobreposição', () => {
    const ok = { from: '2018-01-01', to: '2018-01-31' };
    const previous = { from: '2017-01-01', to: '2017-01-31' };

    expect(periodProblems(ok, previous)).toEqual([]);
    expect(periodProblems({ from: '2018-01-01' }, previous)).toEqual([
      'Período atual: escolha as datas inicial e final.',
    ]);
    expect(periodProblems({ from: '2018-01-01', to: '2018-01-03' }, previous)).toEqual([
      'Período atual: precisa ter ao menos 7 dias (tem 3).',
    ]);
    expect(periodProblems({ from: '2014-01-01', to: '2018-01-01' }, previous)[0]).toMatch(
      /no máximo 1096 dias/,
    );
    expect(periodProblems(ok, { from: '2018-01-31', to: '2018-02-28' })).toEqual([
      'Os períodos não podem se sobrepor.',
    ]);
  });
});
