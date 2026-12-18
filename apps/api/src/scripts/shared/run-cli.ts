import { pool } from '../../infrastructure/database/connection.js';

/**
 * Executa o `main` de um script de linha de comando com comportamento padrão:
 *
 * 1. Captura qualquer erro, imprime com o contexto `errorLabel` e define
 *    `process.exitCode = 1`, para que o shell saiba que a execução falhou.
 * 2. Fecha o pool do PostgreSQL no fim, mesmo em caso de erro. Sem isso, o
 *    processo pode continuar vivo esperando conexões ociosas.
 *
 * Os scripts ficam só com a lógica própria; o "encanamento" fica aqui.
 */
export async function runCli(
  errorLabel: string,
  main: () => Promise<void>,
): Promise<void> {
  try {
    await main();
  } catch (error: unknown) {
    console.error(`\n${errorLabel}:`, error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
