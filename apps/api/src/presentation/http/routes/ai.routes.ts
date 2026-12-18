import type { FastifyPluginAsync } from 'fastify';

import { AiServiceNotConfiguredError } from '../../../application/ai/errors.js';
import type { DeliveryAnalysisRunner } from '../../../application/ai/use-cases/run-delivery-analysis.js';

import { toAnalyticsDateFilter } from '../mappers/analytics-filter.mapper.js';
import { deliveryAnalysisBodySchema } from '../schemas/delivery-analysis-body.schema.js';

/**
 * Rotas de IA.
 *
 * Recebe uma FUNÇÃO que entrega o caso de uso (e não o caso de uso pronto) porque
 * ele é criado de forma preguiçosa: montar o workflow exige o Ollama configurado,
 * e não queremos impedir a API inteira de subir quando ele não está.
 */
export function createAiRoutes(
  getDeliveryAnalysisRunner: () => DeliveryAnalysisRunner,
): FastifyPluginAsync {
  return async (app) => {
    app.post('/ai/delivery-analysis', async (request, reply) => {
      // 1. Valida o corpo. Corpo ausente equivale a "sem filtro de período".
      const parsed = deliveryAnalysisBodySchema.safeParse(request.body ?? {});

      if (!parsed.success) {
        return reply.status(400).send({
          error: {
            code: 'INVALID_BODY',
            message: 'O corpo da requisição é inválido.',
            details: parsed.error.issues,
          },
        });
      }

      // 2. Converte o DTO HTTP (strings) para o filtro da aplicação (Date).
      const filters = toAnalyticsDateFilter(parsed.data);

      try {
        // 3. Executa o workflow: consulta o banco e pede a análise ao modelo.
        const report = await getDeliveryAnalysisRunner().execute(filters);

        return reply.status(200).send(report);
      } catch (error) {
        // IA sem configuração é um problema de disponibilidade do serviço (503),
        // não um bug do servidor (500). Qualquer outro erro segue para o
        // tratador padrão do Fastify, que registra no log e responde 500.
        if (error instanceof AiServiceNotConfiguredError) {
          return reply.status(503).send({
            error: {
              code: 'AI_NOT_CONFIGURED',
              message: error.message,
            },
          });
        }

        throw error;
      }
    });
  };
}
