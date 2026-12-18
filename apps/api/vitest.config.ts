import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Executa ANTES de cada arquivo de teste: aponta o app para o banco de TESTE,
    // nunca para o banco de desenvolvimento (ver tests/support/setup-env.ts).
    setupFiles: ['./tests/support/setup-env.ts'],

    // Os testes de integração compartilham um único banco e fazem TRUNCATE entre cenários.
    // Rodar arquivos em paralelo faria um apagar os dados do outro.
    fileParallelism: false,

    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
