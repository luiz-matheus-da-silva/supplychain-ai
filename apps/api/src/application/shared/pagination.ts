/** Direção da ordenação aceita pela API. */
export type SortOrder = 'asc' | 'desc';

/** Metadados de paginação devolvidos em toda listagem. */
export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

/**
 * Monta os metadados de paginação. Fica num lugar só para as três listagens
 * (pedidos, produtos, vendedores) não repetirem a conta de `totalPages`.
 */
export function buildPaginationMeta(
  page: number,
  limit: number,
  totalItems: number,
): PaginationMeta {
  return {
    page,
    limit,
    totalItems,
    totalPages: Math.ceil(totalItems / limit),
  };
}
