import cors from '@fastify/cors';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import Fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import type { OpenAPIV3 } from 'openapi-types';

import type { AnalysisWorkflow } from '../../application/ai/history/analysis-history.types.js';
import {
  recordAnalysis,
  type RecordableReport,
} from '../../application/ai/history/record-analysis.js';
import type { AnalysisHistoryRepository } from '../../application/ai/ports/analysis-history.repository.js';
import type { DeliveryAnalysisRunner } from '../../application/ai/use-cases/run-delivery-analysis.js';
import type { DemandAnalysisRunner } from '../../application/ai/use-cases/run-demand-analysis.js';
import type { SellerAnalysisRunner } from '../../application/ai/use-cases/run-seller-analysis.js';
import type { AnalyticsRepository } from '../../application/analytics/ports/analytics.repository.js';
import type { CategoriesRepository } from '../../application/categories/ports/categories.repository.js';
import type { OrdersRepository } from '../../application/orders/ports/orders.repository.js';
import type { ProductsRepository } from '../../application/products/ports/products.repository.js';
import type { SellersRepository } from '../../application/sellers/ports/sellers.repository.js';

import { createLazyDeliveryAnalysisRunner } from '../../composition/delivery-analysis.composition.js';
import { createLazyDemandAnalysisRunner } from '../../composition/demand-analysis.composition.js';
import { createLazySellerAnalysisRunner } from '../../composition/seller-analysis.composition.js';
import { PostgresAnalysisHistoryRepository } from '../../infrastructure/ai/repositories/postgres-analysis-history.repository.js';
import { PostgresAnalyticsRepository } from '../../infrastructure/analytics/repositories/postgres-analytics.repository.js';
import { env } from '../../infrastructure/config/env.js';
import { PostgresCategoriesRepository } from '../../infrastructure/categories/repositories/postgres-categories.repository.js';
import { PostgresOrdersRepository } from '../../infrastructure/orders/repositories/postgres-orders.repository.js';
import { PostgresProductsRepository } from '../../infrastructure/products/repositories/postgres-products.repository.js';
import { PostgresSellersRepository } from '../../infrastructure/sellers/repositories/postgres-sellers.repository.js';

import { registerErrorHandling } from './errors/error-handler.js';
import { openApiDocument } from './openapi/openapi.document.js';
import { buildLoggerOptions } from './plugins/logger.js';
import { generateRequestId, registerRequestIdHeader } from './plugins/request-id.js';
import { createAiRoutes } from './routes/ai.routes.js';
import { createAnalysesRoutes } from './routes/analyses.routes.js';
import { createAnalyticsRoutes } from './routes/analytics.routes.js';
import { createCategoriesRoutes } from './routes/categories.routes.js';
import { createOrdersRoutes } from './routes/orders.routes.js';
import { createProductsRoutes } from './routes/products.routes.js';
import { createSellersRoutes } from './routes/sellers.routes.js';

/**
 * Dependências da API. Todas são opcionais: em produção usamos as implementações
 * PostgreSQL; em testes injetamos versões falsas (inversão de dependência).
 */
interface BuildAppOptions {
  analyticsRepository?: AnalyticsRepository;
  ordersRepository?: OrdersRepository;
  productsRepository?: ProductsRepository;
  categoriesRepository?: CategoriesRepository;
  sellersRepository?: SellersRepository;
  /** Permite injetar um executor falso da análise de IA (útil em testes). */
  deliveryAnalysisRunner?: DeliveryAnalysisRunner;
  sellerAnalysisRunner?: SellerAnalysisRunner;
  demandAnalysisRunner?: DemandAnalysisRunner;
  /**
   * Histórico das análises. Os executores montados aqui (os de produção) sempre gravam nele; um
   * executor injetado só grava se o histórico também for injetado, para os testes não exigirem banco.
   */
  analysisHistoryRepository?: AnalysisHistoryRepository;
  /** Logger pronto (ex.: um pino gravando num array, para inspecionar logs num teste). */
  loggerInstance?: FastifyBaseLogger;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  // `logger` (configuração) e `loggerInstance` (objeto pronto) são opções excludentes do Fastify.
  const loggerConfig = options.loggerInstance
    ? { loggerInstance: options.loggerInstance }
    : { logger: buildLoggerOptions(env.NODE_ENV) };

  const app = Fastify({
    ...loggerConfig,
    // Correlation ID: reaproveita o x-request-id recebido ou gera um UUID.
    // O Fastify inclui este id (`reqId`) em todos os logs da requisição.
    genReqId: generateRequestId,
  });

  registerRequestIdHeader(app);
  registerErrorHandling(app);

  const analyticsRepository = options.analyticsRepository ?? new PostgresAnalyticsRepository();
  const ordersRepository = options.ordersRepository ?? new PostgresOrdersRepository();
  const productsRepository = options.productsRepository ?? new PostgresProductsRepository();
  const categoriesRepository = options.categoriesRepository ?? new PostgresCategoriesRepository();
  const sellersRepository = options.sellersRepository ?? new PostgresSellersRepository();

  const analysisHistory =
    options.analysisHistoryRepository ?? new PostgresAnalysisHistoryRepository();
  const model = env.OLLAMA_MODEL ?? null;

  /** Grava cada execução no histórico; o detalhe de uma falha ao gravar vai só para o log. */
  const recorded =
    <Request, Report extends RecordableReport>(
      workflow: AnalysisWorkflow,
      getRunner: () => { execute(request: Request): Promise<Report> },
      enabled: boolean,
    ) =>
    () =>
      enabled
        ? recordAnalysis({
            workflow,
            runner: getRunner(),
            history: analysisHistory,
            model,
            onError: (detail) =>
              app.log.warn({ detail }, 'Não foi possível gravar a análise no histórico.'),
          })
        : getRunner();

  // Executores das análises de IA. Sem injeção, usamos a versão preguiçosa da raiz de composição
  // (só monta o Ollama quando o endpoint é chamado) e gravamos todas as execuções. Um executor
  // injetado (testes) só grava se o histórico também for injetado.
  const recordsInjected = options.analysisHistoryRepository !== undefined;

  const getDeliveryAnalysisRunner = recorded(
    'delivery',
    options.deliveryAnalysisRunner
      ? () => options.deliveryAnalysisRunner as DeliveryAnalysisRunner
      : createLazyDeliveryAnalysisRunner(analyticsRepository),
    !options.deliveryAnalysisRunner || recordsInjected,
  );

  const getSellerAnalysisRunner = recorded(
    'seller',
    options.sellerAnalysisRunner
      ? () => options.sellerAnalysisRunner as SellerAnalysisRunner
      : createLazySellerAnalysisRunner(sellersRepository),
    !options.sellerAnalysisRunner || recordsInjected,
  );

  const getDemandAnalysisRunner = recorded(
    'demand',
    options.demandAnalysisRunner
      ? () => options.demandAnalysisRunner as DemandAnalysisRunner
      : createLazyDemandAnalysisRunner(),
    !options.demandAnalysisRunner || recordsInjected,
  );

  // POST é necessário para o endpoint de IA (o navegador faz preflight CORS).
  app.register(cors, {
    origin: env.CORS_ORIGIN,
    methods: ['GET', 'POST'],
    // Deixa o frontend ler o id da requisição (útil para reportar erros).
    exposedHeaders: ['x-request-id'],
  });

  // Documentação: JSON em /docs/json e interface Swagger UI em /docs.
  app.register(swagger, {
    mode: 'static',
    specification: { document: openApiDocument as unknown as OpenAPIV3.Document },
  });
  app.register(swaggerUi, { routePrefix: '/docs' });

  app.get('/health', async () => ({
    status: 'ok',
    service: 'supplychain-api',
  }));

  app.register(createAnalyticsRoutes(analyticsRepository), { prefix: '/api' });
  app.register(createOrdersRoutes(ordersRepository), { prefix: '/api' });
  app.register(createProductsRoutes(productsRepository), { prefix: '/api' });
  app.register(createCategoriesRoutes(categoriesRepository), { prefix: '/api' });
  app.register(createSellersRoutes(sellersRepository), { prefix: '/api' });
  app.register(createAnalysesRoutes(analysisHistory), { prefix: '/api' });
  app.register(
    createAiRoutes(getDeliveryAnalysisRunner, getSellerAnalysisRunner, getDemandAnalysisRunner),
    { prefix: '/api' },
  );

  return app;
}
