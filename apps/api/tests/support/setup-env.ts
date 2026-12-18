import { resolveTestDatabaseUrl } from './test-database-url.js';

// Todo teste enxerga o banco de teste, mesmo que o código importe `env` ou `pool`.
process.env.DATABASE_URL = resolveTestDatabaseUrl();

// Valor fictício, só para passar na validação do `env.ts`. Nunca é usado de verdade.
process.env.JWT_SECRET ??= 'test-only-secret-with-enough-length';
