import { buildApp } from './presentation/http/app.js';
import 'dotenv/config';

const app = buildApp();

const start = async (): Promise<void> => {
  try {
    const port = Number(process.env.API_PORT ?? 3000);
    const host = process.env.API_HOST ?? '0.0.0.0';

    await app.listen({ port, host });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
};

void start();
