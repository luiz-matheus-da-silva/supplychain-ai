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
    this.collected.push(value);

    return `$${this.collected.length}`;
  }

  get values(): unknown[] {
    return [...this.collected];
  }
}
