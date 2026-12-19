/**
 * Constantes de negócio da análise de demanda (cortes práticos, não cálculos estatísticos).
 * Aparecem nas `limitations` da resposta e estão documentadas no capítulo 14 de `docs/langgraph`.
 */

/** Menos que uma semana não captura o ciclo semanal de compras. */
export const MIN_PERIOD_DAYS = 7;

/** Três anos: o dataset todo cabe e a consulta continua barata. */
export const MAX_PERIOD_DAYS = 1096;

/** Itens vendidos que cada período precisa ter; abaixo disso a IA não é chamada. */
export const MIN_PERIOD_ITEMS = 100;

/** Pedidos que cada período precisa ter; abaixo disso a IA não é chamada. */
export const MIN_PERIOD_ORDERS = 50;

/** Abaixo desta fração de dias com pedido, o período tem lacuna de dados (entra como ressalva). */
export const MIN_ACTIVE_DAY_RATIO = 0.9;

/** Itens que a base (período de comparação) precisa ter para a variação percentual aparecer. */
export const MIN_CATEGORY_ITEMS = 30;

/** Quantas categorias entram em cada ranking (ganhos, perdas, mudança de participação). */
export const TOP_MOVERS = 5;

/** Variação total de até este percentual (em módulo) é "estável". */
export const STABLE_THRESHOLD_PERCENT = 5;

/** Diferença relativa de duração (sobre a maior) acima da qual os períodos "têm duração diferente". */
export const DURATION_MISMATCH_RATIO = 0.1;

/** Tolerância, em dias, para considerar dois períodos "a mesma época do ano". */
export const SEASON_TOLERANCE_DAYS = 7;
