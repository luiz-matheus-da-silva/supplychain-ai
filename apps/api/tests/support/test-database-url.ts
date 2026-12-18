import path from 'node:path';

import dotenv from 'dotenv';

/**
 * Descobre a URL do banco de TESTE.
 *
 * Regra de segurança: testes nunca usam o banco de desenvolvimento. O nome do banco de
 * teste é sempre o nome do banco normal + `_test` (ex.: `supplychain` -> `supplychain_test`),
 * ou o valor de `TEST_DATABASE_URL` se você quiser escolher outro.
 */
export function resolveTestDatabaseUrl(): string {
  // O .env fica na raiz do monorepo. No CI ele não existe e as variáveis vêm do ambiente.
  dotenv.config({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });

  const explicit = process.env.TEST_DATABASE_URL;
  const base = explicit ?? process.env.DATABASE_URL;

  if (!base) {
    throw new Error('Defina DATABASE_URL (ou TEST_DATABASE_URL) para rodar os testes.');
  }

  const url = new URL(base);

  // Idempotente: o setup já troca DATABASE_URL pelo banco de teste, e esta função roda de novo
  // depois disso. Sem esta checagem o sufixo seria aplicado duas vezes (`x_test_test`).
  if (!explicit && !url.pathname.endsWith('_test')) {
    url.pathname = `${url.pathname}_test`;
  }

  assertIsTestDatabase(url);

  return url.toString();
}

/** Trava de segurança: recusa qualquer banco cujo nome não termine em `_test`. */
export function assertIsTestDatabase(url: URL): void {
  const databaseName = url.pathname.replace(/^\//, '');

  if (!databaseName.endsWith('_test')) {
    throw new Error(
      `O banco "${databaseName}" não parece um banco de teste (o nome deve terminar em "_test").`,
    );
  }
}
