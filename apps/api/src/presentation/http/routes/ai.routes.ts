import type { FastifyPluginAsync } from 'fastify';

import {
  AiServiceNotConfiguredError,
  DemandCategoryNotFoundError,
  SellerNotFoundError,
} from '../../../application/ai/errors.js';
import type { DeliveryAnalysisRunner } from '../../../application/ai/use-cases/run-delivery-analysis.js';
import type { DemandAnalysisRunner } from '../../../application/ai/use-cases/run-demand-analysis.js';
import type { SellerAnalysisRunner } from '../../../application/ai/use-cases/run-seller-analysis.js';

import { NotFoundError, ServiceUnavailableError } from '../errors/http-errors.js';
import { toAnalyticsDateFilter } from '../mappers/analytics-filter.mapper.js';
import { toDemandPeriod } from '../mappers/demand-period.mapper.js';
import { deliveryAnalysisBodySchema } from '../schemas/delivery-analysis-body.schema.js';
import { demandAnalysisBodySchema } from '../schemas/demand-analysis-body.schema.js';
import { sellerAnalysisBodySchema } from '../schemas/seller-analysis-body.schema.js';
import { parseRequest } from '../validation/parse-request.js';

/**
 * Rotas de IA.
 *
 * Recebe uma FUNÇÃO que entrega o caso de uso (e não o caso de uso pronto) porque
 * ele é criado de forma preguiçosa: montar o workflow exige o Ollama configurado,
 * e não queremos impedir a API inteira de subir quando ele não está.
 */
export function createAiRoutes(
  getDeliveryAnalysisRunner: () => DeliveryAnalysisRunner,
  getSellerAnalysisRunner: () => SellerAnalysisRunner,
  getDemandAnalysisRunner: () => DemandAnalysisRunner,
): FastifyPluginAsync {
  return async (app) => {
    app.post('/ai/delivery-analysis', async (request) => {
      // 1. Valida o corpo. Corpo ausente equivale a "sem filtro de período".
      const body = parseRequest(deliveryAnalysisBodySchema, request.body ?? {}, {
        code: 'INVALID_BODY',
        message: 'O corpo da requisição é inválido.',
      });

      try {
        // 2. Converte o DTO HTTP (strings) para o filtro da aplicação (Date) e executa
        //    o workflow: consulta o banco e pede a análise ao modelo.
        return await getDeliveryAnalysisRunner().execute(toAnalyticsDateFilter(body));
      } catch (error) {
        // IA sem configuração é um problema de disponibilidade (503), não um bug (500). Falha do
        // modelo NÃO chega aqui: o caso de uso a devolve como resultado degradado (200).
        // Qualquer outro erro segue para o error handler central, que registra e responde 500.
        if (error instanceof AiServiceNotConfiguredError) {
          throw new ServiceUnavailableError('AI_NOT_CONFIGURED', error.message);
        }

        throw error;
      }
    });

    app.post('/ai/seller-analysis', async (request) => {
      // `sellerId` é obrigatório: cada execução analisa um vendedor.
      const body = parseRequest(sellerAnalysisBodySchema, request.body, {
        code: 'INVALID_BODY',
        message: 'O corpo da requisição é inválido.',
      });

      try {
        return await getSellerAnalysisRunner().execute({
          sellerId: body.sellerId,
          ...toAnalyticsDateFilter(body),
        });
      } catch (error) {
        if (error instanceof AiServiceNotConfiguredError) {
          throw new ServiceUnavailableError('AI_NOT_CONFIGURED', error.message);
        }

        if (error instanceof SellerNotFoundError) {
          throw new NotFoundError('SELLER_NOT_FOUND', error.message);
        }

        throw error;
      }
    });

    app.post('/ai/demand-analysis', async (request) => {
      // Os dois períodos são obrigatórios: não há "período anterior" implícito.
      const body = parseRequest(demandAnalysisBodySchema, request.body, {
        code: 'INVALID_BODY',
        message: 'O corpo da requisição é inválido.',
      });

      try {
        return await getDemandAnalysisRunner().execute({
          current: toDemandPeriod(body.current),
          comparison: toDemandPeriod(body.comparison),
          ...(body.category ? { category: body.category } : {}),
        });
      } catch (error) {
        if (error instanceof AiServiceNotConfiguredError) {
          throw new ServiceUnavailableError('AI_NOT_CONFIGURED', error.message);
        }

        if (error instanceof DemandCategoryNotFoundError) {
          throw new NotFoundError('CATEGORY_NOT_FOUND', error.message);
        }

        throw error;
      }
    });
  };
}
