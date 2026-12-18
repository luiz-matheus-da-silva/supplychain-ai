import { describe, expect, it } from 'vitest';

import { SqlParams, toUtcTimestamp } from '#src/infrastructure/database/sql-params.js';

describe('toUtcTimestamp', () => {
  it('escreve a data em UTC, sem depender do fuso do servidor', () => {
    // Meia-noite UTC precisa continuar sendo 00:00 no texto. Com o fuso do Brasil (UTC-3),
    // a serialização padrão do driver `pg` viraria 21:00 do dia anterior.
    expect(toUtcTimestamp(new Date('2018-01-01T00:00:00.000Z'))).toBe('2018-01-01 00:00:00.000');
    expect(toUtcTimestamp(new Date('2018-02-01T00:00:00.000Z'))).toBe('2018-02-01 00:00:00.000');
  });
});

describe('SqlParams', () => {
  it('devolve marcadores $1, $2... na ordem em que os valores são adicionados', () => {
    const params = new SqlParams();

    expect(params.add('delivered')).toBe('$1');
    expect(params.add(20)).toBe('$2');
    expect(params.values).toEqual(['delivered', 20]);
  });

  it('converte datas para o texto UTC e mantém os demais valores como estão', () => {
    const params = new SqlParams();

    params.add(new Date('2018-01-31T00:00:00.000Z'));
    params.add(null);

    expect(params.values).toEqual(['2018-01-31 00:00:00.000', null]);
  });

  it('nunca coloca o valor dentro do texto do SQL', () => {
    const params = new SqlParams();
    const malicious = "'; DROP TABLE orders; --";

    const placeholder = params.add(malicious);

    expect(placeholder).toBe('$1');
    expect(placeholder).not.toContain('DROP');
    expect(params.values).toEqual([malicious]);
  });

  it('entrega uma cópia dos valores (alterar a cópia não afeta a consulta)', () => {
    const params = new SqlParams();
    params.add('a');

    params.values.push('intruso');

    expect(params.values).toEqual(['a']);
  });
});
