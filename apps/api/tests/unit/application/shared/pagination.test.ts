import { describe, expect, it } from 'vitest';

import { buildPaginationMeta } from '#src/application/shared/pagination.js';

describe('buildPaginationMeta', () => {
  it('arredonda o total de páginas para cima', () => {
    expect(buildPaginationMeta(1, 20, 41)).toEqual({
      page: 1,
      limit: 20,
      totalItems: 41,
      totalPages: 3,
    });
  });

  it('devolve zero páginas quando não há itens', () => {
    expect(buildPaginationMeta(1, 20, 0).totalPages).toBe(0);
  });

  it('não cria página extra quando o total é múltiplo do limite', () => {
    expect(buildPaginationMeta(1, 10, 30).totalPages).toBe(3);
  });
});
