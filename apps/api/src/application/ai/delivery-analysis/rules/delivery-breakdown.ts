import type { DeliveryGroupRow } from '../../../analytics/models/delivery-breakdown.types.js';

import type { DeliveryMetrics } from '../../../analytics/models/analytics.types.js';

/**
 * Abaixo deste volume de entregas um grupo nunca é ranqueado.
 *
 * Com 100 entregas a taxa tem margem de cerca de ±10 p.p. (95% de confiança, pior caso).
 * Serve para sinalizar concentração de atrasos, não para fazer ranking fino.
 */
export const MIN_GROUP_ORDERS = 100;

/** Quantos grupos de cada recorte seguem para o modelo (contexto pequeno: o modelo local é um 7B). */
export const TOP_GROUPS = 5;

export interface DeliveryGroup {
  key: string;
  totalDeliveredOrders: number;
  lateDeliveredOrders: number;
  /** Percentual de atraso do grupo (0 a 100, duas casas). */
  lateDeliveryRate: number;
  /** Taxa do grupo menos a taxa nacional, em pontos percentuais (positivo = pior que a média). */
  differenceVsNationalPp: number;
  /**
   * Percentual dos atrasos nacionais que caem neste grupo. `null` quando não houve atraso
   * nacional: sem atrasos a participação não existe (e não é 0%).
   */
  shareOfLateOrders: number | null;
}

export interface DeliveryBreakdown {
  /** Até `TOP_GROUPS` grupos com amostra mínima, do pior para o melhor. */
  groups: DeliveryGroup[];
  /** Grupos com amostra mínima (ranqueáveis), mesmo os que ficaram fora do top. */
  eligibleGroups: number;
  /** Grupos abaixo da amostra mínima: nunca ranqueados. */
  omittedGroups: number;
}

export interface DeliveryBreakdowns {
  customerState: DeliveryBreakdown;
  route: DeliveryBreakdown;
  /** Ressalvas determinísticas dos recortes. Vão ao modelo e à tela, sem depender de IA. */
  limitations: string[];
}

type NationalCounts = Pick<DeliveryMetrics, 'totalDeliveredOrders' | 'lateDeliveredOrders'>;

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Percentual com duas casas, como o SQL faz com `lateDeliveryRate`. */
const percent = (part: number, total: number) => round2((part / total) * 100);

function toGroup(row: DeliveryGroupRow, national: NationalCounts): DeliveryGroup {
  const nationalRatio = national.lateDeliveredOrders / national.totalDeliveredOrders;
  const groupRatio = row.lateDeliveredOrders / row.totalDeliveredOrders;

  return {
    key: row.key,
    totalDeliveredOrders: row.totalDeliveredOrders,
    lateDeliveredOrders: row.lateDeliveredOrders,
    lateDeliveryRate: percent(row.lateDeliveredOrders, row.totalDeliveredOrders),
    differenceVsNationalPp: round2((groupRatio - nationalRatio) * 100),
    shareOfLateOrders:
      national.lateDeliveredOrders === 0
        ? null
        : percent(row.lateDeliveredOrders, national.lateDeliveredOrders),
  };
}

/** Pior taxa primeiro; empate: mais atrasos, depois a chave (ordem estável e testável). */
function byWorstFirst(a: DeliveryGroup, b: DeliveryGroup): number {
  return (
    b.lateDeliveryRate - a.lateDeliveryRate ||
    b.lateDeliveredOrders - a.lateDeliveredOrders ||
    a.key.localeCompare(b.key)
  );
}

/** Um recorte: aplica a amostra mínima, calcula, ordena e corta no top. Uma passada sobre as linhas. */
function buildBreakdown(rows: DeliveryGroupRow[], national: NationalCounts): DeliveryBreakdown {
  const eligible: DeliveryGroup[] = [];
  let omittedGroups = 0;

  for (const row of rows) {
    if (row.totalDeliveredOrders < MIN_GROUP_ORDERS) {
      omittedGroups++;
    } else {
      eligible.push(toGroup(row, national));
    }
  }

  eligible.sort(byWorstFirst);

  return {
    groups: eligible.slice(0, TOP_GROUPS),
    eligibleGroups: eligible.length,
    omittedGroups,
  };
}

function describeLimitations(customerState: DeliveryBreakdown, route: DeliveryBreakdown): string[] {
  const limitations = [
    'Os recortes mostram onde os atrasos se concentram, não por que acontecem: a causa não está nos dados.',
    'Um pedido com vendedores de UFs diferentes conta uma vez em cada rota; somar as rotas não dá o total de pedidos.',
    `Só entram grupos com pelo menos ${MIN_GROUP_ORDERS} entregas; pedidos sem UF do cliente ou do vendedor ficam fora dos recortes.`,
  ];

  if (customerState.eligibleGroups === 0) {
    limitations.push(
      `Nenhuma UF de cliente tem ${MIN_GROUP_ORDERS} entregas no período: não há comparação por UF.`,
    );
  }

  if (route.eligibleGroups === 0) {
    limitations.push(
      `Nenhuma rota tem ${MIN_GROUP_ORDERS} entregas no período: não há comparação por rota.`,
    );
  }

  return limitations;
}

/**
 * Transforma as linhas brutas do repositório nos recortes entregues ao modelo e à tela.
 *
 * Função pura e determinística: nada de banco nem de IA. `national` precisa ter pedidos
 * entregues (o grafo só chega aqui quando a amostra nacional não é insuficiente).
 */
export function buildDeliveryBreakdowns(
  rows: DeliveryGroupRow[],
  national: NationalCounts,
): DeliveryBreakdowns {
  if (national.totalDeliveredOrders === 0) {
    throw new Error('Recortes exigem ao menos um pedido entregue no total nacional.');
  }

  const customerState = buildBreakdown(
    rows.filter((row) => row.dimension === 'customerState'),
    national,
  );
  const route = buildBreakdown(
    rows.filter((row) => row.dimension === 'route'),
    national,
  );

  return { customerState, route, limitations: describeLimitations(customerState, route) };
}
