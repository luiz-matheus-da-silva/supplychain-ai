import type { Pool } from 'pg';

import { seedOrder } from './seed.js';

/**
 * Cenário controlado, pequeno o bastante para conferir os números de cabeça.
 *
 * | pedido | compra           | entrega          | prometido  | itens (vendedor: preço/frete) | avaliações |
 * | ------ | ---------------- | ---------------- | ---------- | ----------------------------- | ---------- |
 * | A      | 2018-01-01 10:00 | 2018-01-11 10:00 | 2018-01-20 | S1: 100/10 e S1: 50/5         | 5          |
 * | B      | 2018-01-02 10:00 | 2018-01-22 10:00 | 2018-01-15 | S2: 200/20                    | 1 e 3      |
 * | C      | 2018-01-03 10:00 | (não entregue)   | 2018-02-01 | S1: 10/1                      | -          |
 * | D      | 2018-03-01 10:00 | 2018-03-05 10:00 | 2018-03-10 | S1: 1000/100                  | 5          |
 * | E      | 2017-12-31 23:00 | 2018-01-05 23:00 | 2018-01-10 | S1: 1/1                       | -          |
 * | F      | 2018-01-31 23:00 | 2018-02-10 23:00 | 2018-02-05 | S2: 300/30                    | -          |
 *
 * Pontos de atenção que o cenário exercita:
 * - A tem 2 itens e B tem 2 avaliações: um JOIN ingênuo multiplicaria receita e notas.
 * - E e F ficam colados nas bordas do período (31/12 23:00 e 31/01 23:00): pegam erros
 *   de fuso horário e de limite inclusivo/exclusivo.
 * - C não foi entregue: não pode entrar na taxa de atraso.
 */
export async function seedMetricsScenario(pool: Pool): Promise<void> {
  await seedOrder(pool, {
    id: 'A',
    purchase: '2018-01-01 10:00:00',
    delivered: '2018-01-11 10:00:00',
    estimated: '2018-01-20 00:00:00',
    items: [
      { sellerId: 'S1', productId: 'p1', price: 100, freight: 10 },
      { sellerId: 'S1', productId: 'p1', price: 50, freight: 5 },
    ],
    reviewScores: [5],
  });

  await seedOrder(pool, {
    id: 'B',
    purchase: '2018-01-02 10:00:00',
    delivered: '2018-01-22 10:00:00',
    estimated: '2018-01-15 00:00:00',
    items: [{ sellerId: 'S2', productId: 'p2', price: 200, freight: 20 }],
    reviewScores: [1, 3],
  });

  await seedOrder(pool, {
    id: 'C',
    status: 'shipped',
    purchase: '2018-01-03 10:00:00',
    delivered: null,
    estimated: '2018-02-01 00:00:00',
    items: [{ sellerId: 'S1', productId: 'p1', price: 10, freight: 1 }],
  });

  await seedOrder(pool, {
    id: 'D',
    purchase: '2018-03-01 10:00:00',
    delivered: '2018-03-05 10:00:00',
    estimated: '2018-03-10 00:00:00',
    items: [{ sellerId: 'S1', productId: 'p1', price: 1000, freight: 100 }],
    reviewScores: [5],
  });

  await seedOrder(pool, {
    id: 'E',
    purchase: '2017-12-31 23:00:00',
    delivered: '2018-01-05 23:00:00',
    estimated: '2018-01-10 00:00:00',
    items: [{ sellerId: 'S1', productId: 'p1', price: 1, freight: 1 }],
  });

  await seedOrder(pool, {
    id: 'F',
    purchase: '2018-01-31 23:00:00',
    delivered: '2018-02-10 23:00:00',
    estimated: '2018-02-05 00:00:00',
    items: [{ sellerId: 'S2', productId: 'p2', price: 300, freight: 30 }],
  });
}

/** Janeiro de 2018 como a API o converte: início inclusivo, fim = 00:00 de 1º de fevereiro. */
export const JANUARY_2018 = {
  from: new Date('2018-01-01T00:00:00.000Z'),
  to: new Date('2018-02-01T00:00:00.000Z'),
};
