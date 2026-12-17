
import { buildApp } from './presentation/http/app.js';
import { env } from './infrastructure/config/env.js';

const app = buildApp();

const start = async (): Promise<void> => {
  try {
    await app.listen({
      port: env.API_PORT,
      host: env.API_HOST,
    });
  } catch (error) {
    app.log.error({ err: error }, 'Erro ao iniciar a API');
    await app.close();
    process.exit(1);
  }
};

void start();
