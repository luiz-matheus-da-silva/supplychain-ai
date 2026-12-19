import type { DemandCategoryRow } from '../../../demand/models/demand.types.js';

import { MIN_CATEGORY_ITEMS, TOP_MOVERS } from './demand-constants.js';
import { round2 } from './demand-math.js';
import type { CategoryBreakdown, CategoryMove, CategoryStatus } from './demand-types.js';

/** Ordem estável: o critério pedido e, no empate, o nome da categoria (resultado reproduzível). */
function byDescending<T>(value: (item: T) => number, name: (item: T) => string) {
  return (a: T, b: T) => value(b) - value(a) || name(a).localeCompare(name(b));
}

function statusOf(row: DemandCategoryRow): CategoryStatus {
  if (row.comparisonItems === 0) return 'new';
  if (row.currentItems === 0) return 'gone';
  return 'regular';
}

/**
 * Ranking de categorias entre os dois períodos, em código.
 *
 * Decisões que protegem a leitura:
 * - o ranking usa a variação ABSOLUTA de itens, não o percentual: categoria que foi de 3 para 12
 *   itens "cresceu 300%" e não pesa nada;
 * - o percentual só existe com base de `MIN_CATEGORY_ITEMS` e em categoria presente nos dois
 *   períodos (`new` e `gone` são descritas como aparecimento e sumiço, sem percentual);
 * - `shareOfTotalChange` mostra quanto da variação total cada categoria explica, o que o
 *   percentual da categoria sozinho não diz;
 * - categoria só entra se tem `MIN_CATEGORY_ITEMS` em ao menos um dos períodos.
 *
 * `totalItemsChange` é a variação de itens de TODOS os itens (inclusive sem categoria), para as
 * participações somarem 100% com os itens sem categoria.
 */
export function buildCategoryBreakdown(
  rows: DemandCategoryRow[],
  totalItemsChange: number,
): CategoryBreakdown {
  const uncategorized = rows.find((row) => row.category === null);

  // Categoria com volume mínimo em algum período; as demais ficam fora do ranking.
  const analyzed = rows.filter(
    (row): row is DemandCategoryRow & { category: string } =>
      row.category !== null &&
      Math.max(row.currentItems, row.comparisonItems) >= MIN_CATEGORY_ITEMS,
  );

  // As participações são sobre os itens categorizados que entraram no ranking.
  const currentTotal = analyzed.reduce((sum, row) => sum + row.currentItems, 0);
  const comparisonTotal = analyzed.reduce((sum, row) => sum + row.comparisonItems, 0);

  const moves: CategoryMove[] = analyzed.map((row) => {
    const status = statusOf(row);
    const change = row.currentItems - row.comparisonItems;
    const currentShare = currentTotal > 0 ? (row.currentItems / currentTotal) * 100 : 0;
    const comparisonShare = comparisonTotal > 0 ? (row.comparisonItems / comparisonTotal) * 100 : 0;

    return {
      category: row.category,
      categoryEnglish: row.categoryEnglish,
      currentItems: row.currentItems,
      comparisonItems: row.comparisonItems,
      change,
      changePercent:
        status === 'regular' && row.comparisonItems >= MIN_CATEGORY_ITEMS
          ? round2((change / row.comparisonItems) * 100)
          : null,
      shareOfTotalChange: totalItemsChange === 0 ? null : round2((change / totalItemsChange) * 100),
      currentShare: round2(currentShare),
      comparisonShare: round2(comparisonShare),
      shareChangePp: round2(currentShare - comparisonShare),
      status,
    };
  });

  const topGainers = moves
    .filter((move) => move.change > 0)
    .sort(
      byDescending(
        (move) => move.change,
        (move) => move.category,
      ),
    )
    .slice(0, TOP_MOVERS);

  const topLosers = moves
    .filter((move) => move.change < 0)
    .sort(
      byDescending(
        (move) => -move.change,
        (move) => move.category,
      ),
    )
    .slice(0, TOP_MOVERS);

  const topShareShifts = moves
    .filter((move) => move.shareChangePp !== 0)
    .sort(
      byDescending(
        (move) => Math.abs(move.shareChangePp),
        (move) => move.category,
      ),
    )
    .slice(0, TOP_MOVERS);

  // Movimento bruto = soma dos módulos: mede quanto as categorias se mexeram, para cima e para baixo.
  const magnitudes = moves.map((move) => Math.abs(move.change)).sort((a, b) => b - a);
  const grossMovement = magnitudes.reduce((sum, value) => sum + value, 0);
  const top3 = magnitudes.slice(0, 3).reduce((sum, value) => sum + value, 0);

  return {
    topGainers,
    topLosers,
    topShareShifts,
    top3ShareOfMovement:
      moves.length >= 3 && grossMovement > 0 ? round2((top3 / grossMovement) * 100) : null,
    uncategorizedItems: {
      current: uncategorized?.currentItems ?? 0,
      comparison: uncategorized?.comparisonItems ?? 0,
    },
    analyzedCategories: moves.length,
  };
}
