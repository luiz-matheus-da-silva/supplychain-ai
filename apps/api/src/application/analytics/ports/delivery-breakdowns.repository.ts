import type { AnalyticsDateFilter } from '../models/analytics.types.js';
import type { DeliveryGroupRow } from '../models/delivery-breakdown.types.js';

/**
 * Porta de leitura dos recortes geográficos de entrega.
 *
 * Fica separada de `AnalyticsRepository` (Interface Segregation): o nó que a usa não
 * precisa conhecer o resumo do dashboard, e quem implementa o dashboard não precisa
 * conhecer recortes.
 */
export interface DeliveryBreakdownsRepository {
  /**
   * Devolve TODOS os grupos (UF do cliente e rota), só com contagens. Quem escolhe os piores
   * é a regra `delivery-breakdown`, em código.
   */
  getDeliveryGroups(filters: AnalyticsDateFilter): Promise<DeliveryGroupRow[]>;
}
