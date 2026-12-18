/**
 * Converte um `Date` no texto de `timestamp` do PostgreSQL, lendo os componentes em UTC.
 *
 * Por que isso é necessário: as colunas de data do dataset são `timestamp` SEM fuso
 * (um "relógio de parede", como 2018-01-01 23:00). Se passássemos o `Date` direto, o
 * driver `pg` o converteria usando o fuso do SERVIDOR (no Brasil, UTC-3) e a fronteira
 * do filtro andaria 3 horas: o pedido de 31/12 às 23h entraria em janeiro.
 * A API monta os limites como "meia-noite UTC", então lemos em UTC e o texto fica
 * exatamente `2018-01-01 00:00:00.000`, independente de onde o servidor roda.
 */
export function toUtcTimestamp(date: Date): string {
  return date.toISOString().replace('T', ' ').replace('Z', '');
}

/**
 * Acumula os valores de uma consulta parametrizada e devolve o marcador `$n` de cada um.
 *
 * Por que existe: montar consultas com filtros opcionais exige contar manualmente
 * `$1`, `$2`... e é fácil errar a posição. Aqui `add` guarda o valor e já devolve o
 * marcador certo. Os valores NUNCA são concatenados no SQL (previne SQL injection).
 *
 *   const params = new SqlParams();
 *   const sql = `WHERE status = ${params.add('delivered')}`;   // WHERE status = $1
 *   pool.query(sql, params.values);
 */
export class SqlParams {
  private readonly collected: unknown[] = [];

  add(value: unknown): string {
    // Datas passam pela conversão em UTC (ver `toUtcTimestamp`).
    this.collected.push(value instanceof Date ? toUtcTimestamp(value) : value);

    return `$${this.collected.length}`;
  }

  get values(): unknown[] {
    return [...this.collected];
  }
}
