import { describe, expect, it } from 'vitest';

import { buildCategoryBreakdown } from '#src/application/ai/demand-analysis/rules/demand-categories.js';

import { categoryRow } from './demand-test-helpers.js';

describe('buildCategoryBreakdown', () => {
  it('ranqueia ganhos e perdas pela variação ABSOLUTA de itens, e não pelo percentual', () => {
    const result = buildCategoryBreakdown(
      [
        categoryRow('grande', 1500, 1000), // +500 (+50%)
        categoryRow('pequena', 90, 30), // +60 (+200%): maior percentual, menor ganho
        categoryRow('queda', 400, 700), // -300
      ],
      260,
    );

    expect(result.topGainers.map((move) => move.category)).toEqual(['grande', 'pequena']);
    expect(result.topLosers.map((move) => move.category)).toEqual(['queda']);
  });

  it('limita cada ranking a 5 categorias, do maior movimento para o menor', () => {
    const rows = Array.from({ length: 8 }, (_, index) =>
      categoryRow(`cat_${index}`, 1000 + (index + 1) * 10, 1000),
    );

    const result = buildCategoryBreakdown(rows, 360);

    expect(result.topGainers).toHaveLength(5);
    expect(result.topGainers[0]?.category).toBe('cat_7');
    expect(result.topGainers[4]?.category).toBe('cat_3');
    expect(result.analyzedCategories).toBe(8);
  });

  it('desempata pelo nome da categoria, para o resultado ser reproduzível', () => {
    const result = buildCategoryBreakdown(
      [categoryRow('zebra', 150, 100), categoryRow('abelha', 150, 100)],
      100,
    );

    expect(result.topGainers.map((move) => move.category)).toEqual(['abelha', 'zebra']);
  });

  it('só dá percentual com base de 30 itens (29 não, 30 sim)', () => {
    const result = buildCategoryBreakdown(
      [categoryRow('base_29', 60, 29), categoryRow('base_30', 60, 30)],
      61,
    );
    const byName = Object.fromEntries(result.topGainers.map((move) => [move.category, move]));

    expect(byName['base_29']?.changePercent).toBeNull();
    expect(byName['base_30']?.changePercent).toBe(100);
  });

  it('categoria nova (zero na base) e que sumiu (zero agora) não têm percentual e têm status', () => {
    const result = buildCategoryBreakdown(
      [categoryRow('nova', 80, 0), categoryRow('sumiu', 0, 80), categoryRow('normal', 100, 100)],
      0,
    );
    const all = [...result.topGainers, ...result.topLosers];

    expect(all.find((move) => move.category === 'nova')).toMatchObject({
      status: 'new',
      changePercent: null,
    });
    expect(all.find((move) => move.category === 'sumiu')).toMatchObject({
      status: 'gone',
      changePercent: null,
    });
  });

  it('descarta categoria sem 30 itens em nenhum dos períodos do ranking', () => {
    const result = buildCategoryBreakdown(
      [categoryRow('minuscula', 25, 10), categoryRow('normal', 200, 100)],
      115,
    );

    expect(result.analyzedCategories).toBe(1);
    expect(result.topGainers.map((move) => move.category)).toEqual(['normal']);
  });

  it('calcula a parcela da variação total que cada categoria explica, com sinal', () => {
    const result = buildCategoryBreakdown(
      [categoryRow('sobe', 700, 100), categoryRow('desce', 100, 200)],
      500, // variação total de itens (inclui os sem categoria)
    );

    expect(result.topGainers[0]?.shareOfTotalChange).toBe(120); // +600 de +500
    expect(result.topLosers[0]?.shareOfTotalChange).toBe(-20); // -100 de +500: age contra
  });

  it('sem variação total a parcela é null, e não uma divisão por zero', () => {
    const result = buildCategoryBreakdown([categoryRow('a', 150, 100)], 0);

    expect(result.topGainers[0]?.shareOfTotalChange).toBeNull();
  });

  it('calcula participação em cada período e a mudança em pontos percentuais', () => {
    const result = buildCategoryBreakdown(
      [categoryRow('a', 600, 300), categoryRow('b', 400, 700)],
      0,
    );
    const a = result.topGainers[0];

    expect(a).toMatchObject({ currentShare: 60, comparisonShare: 30, shareChangePp: 30 });
    expect(result.topShareShifts.map((move) => [move.category, move.shareChangePp])).toEqual([
      ['a', 30],
      ['b', -30],
    ]);
  });

  it('itens sem categoria ficam fora do ranking, mas são contados à parte', () => {
    const result = buildCategoryBreakdown(
      [categoryRow('a', 100, 100), categoryRow(null, 40, 25)],
      15,
    );

    expect(result.uncategorizedItems).toEqual({ current: 40, comparison: 25 });
    expect(result.analyzedCategories).toBe(1);
  });

  it('concentração das 3 maiores só existe com ao menos 3 categorias', () => {
    expect(
      buildCategoryBreakdown([categoryRow('a', 200, 100), categoryRow('b', 100, 200)], 0)
        .top3ShareOfMovement,
    ).toBeNull();

    const result = buildCategoryBreakdown(
      [
        categoryRow('a', 400, 100), // 300
        categoryRow('b', 100, 300), // 200
        categoryRow('c', 250, 150), // 100
        categoryRow('d', 130, 100), // 30
      ],
      0,
    );

    // Movimento bruto = 300 + 200 + 100 + 30 = 630; as 3 maiores = 600.
    expect(result.top3ShareOfMovement).toBe(95.24);
  });

  it('sem categorias o resultado é vazio e coerente', () => {
    expect(buildCategoryBreakdown([], 0)).toEqual({
      topGainers: [],
      topLosers: [],
      topShareShifts: [],
      top3ShareOfMovement: null,
      uncategorizedItems: { current: 0, comparison: 0 },
      analyzedCategories: 0,
    });
  });
});
